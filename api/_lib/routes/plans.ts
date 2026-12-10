import { and, asc, desc, eq, inArray, ne } from 'drizzle-orm';
import { Hono } from 'hono';
import type { BatchItem } from 'drizzle-orm/batch';
import type { Plan, PlanSummary } from '../../../src/app/shared/validation/api.types.js';
import { planInput, type PlanInput } from '../../../src/app/shared/validation/gym.schema.js';
import { db, schema } from '../db/index.js';
import { ensureUserExercises, isBodyweight, isPair } from '../catalog.js';
import { body, notFound, type AppEnv } from '../http.js';

const { plans, planDays, planExercises, exercises, exerciseCatalog } = schema;

type Batch = [BatchItem<'pg'>, ...BatchItem<'pg'>[]];

export async function loadPlan(userId: string, where: { id?: string; active?: true }): Promise<Plan | null> {
  const [plan] = await db
    .select()
    .from(plans)
    .where(
      and(
        eq(plans.userId, userId),
        where.id ? eq(plans.id, where.id) : undefined,
        where.active ? eq(plans.isActive, true) : undefined,
      ),
    )
    .limit(1);
  if (!plan) return null;
  const days = await db.select().from(planDays).where(eq(planDays.planId, plan.id)).orderBy(asc(planDays.position));
  const items = days.length
    ? await db
        .select({
          id: planExercises.id,
          planDayId: planExercises.planDayId,
          exerciseId: planExercises.exerciseId,
          catalogId: exercises.catalogId,
          name: exercises.name,
          note: planExercises.note,
          targetSets: planExercises.targetSets,
          targetReps: planExercises.targetReps,
          targetWeight: planExercises.targetWeight,
          optional: planExercises.optional,
          drops: planExercises.drops,
          linkedToNext: planExercises.linkedToNext,
          primaryMuscle: exerciseCatalog.primaryMuscle,
          secondaryMuscles: exerciseCatalog.secondaryMuscles,
          bodyweight: isBodyweight,
          pair: isPair,
        })
        .from(planExercises)
        .innerJoin(exercises, eq(exercises.id, planExercises.exerciseId))
        .leftJoin(exerciseCatalog, eq(exerciseCatalog.id, exercises.catalogId))
        .where(
          inArray(
            planExercises.planDayId,
            days.map((d) => d.id),
          ),
        )
        .orderBy(asc(planExercises.position))
    : [];
  return {
    id: plan.id,
    name: plan.name,
    daysPerWeek: plan.daysPerWeek,
    isActive: plan.isActive,
    createdAt: plan.createdAt.toISOString(),
    days: days.map((d) => ({
      id: d.id,
      weekday: d.weekday,
      name: d.name,
      exercises: items
        .filter((e) => e.planDayId === d.id)
        .map((e) => ({
          id: e.id,
          exerciseId: e.exerciseId,
          catalogId: e.catalogId,
          name: e.name,
          note: e.note,
          targetSets: e.targetSets,
          targetReps: e.targetReps,
          targetWeight: e.targetWeight,
          optional: e.optional,
          drops: e.drops,
          linkedToNext: e.linkedToNext,
          primaryMuscle: e.primaryMuscle,
          secondaryMuscles: e.secondaryMuscles ?? [],
          bodyweight: e.bodyweight,
          pair: e.pair,
        })),
    })),
  };
}

function sortDays(input: PlanInput) {
  return [...input.days].sort((a, b) => ((a.weekday + 6) % 7) - ((b.weekday + 6) % 7));
}

function exerciseRows(input: PlanInput, dayIds: string[], ids: Map<string, string>) {
  return sortDays(input).flatMap((day, i) =>
    day.exercises.map((e, position, list) => ({
      planDayId: dayIds[i] ?? '',
      exerciseId: ids.get(e.catalogId) ?? '',
      note: e.note || null,
      targetSets: e.targetSets,
      targetReps: e.targetReps,
      targetWeight: e.targetWeight,
      optional: e.optional ?? false,
      drops: e.drops ?? 0,
      linkedToNext: (e.linkedToNext ?? false) && position < list.length - 1,
      position,
    })),
  );
}

export const planRoutes = new Hono<AppEnv>()
  .get('/', async (c) => {
    const userId = c.get('userId');
    const rows = await db
      .select({
        id: plans.id,
        name: plans.name,
        daysPerWeek: plans.daysPerWeek,
        isActive: plans.isActive,
        dayName: planDays.name,
      })
      .from(plans)
      .leftJoin(planDays, eq(planDays.planId, plans.id))
      .where(eq(plans.userId, userId))
      .orderBy(desc(plans.isActive), desc(plans.createdAt), asc(planDays.position));
    const byId = new Map<string, PlanSummary>();
    for (const r of rows) {
      const entry = byId.get(r.id) ?? { id: r.id, name: r.name, daysPerWeek: r.daysPerWeek, isActive: r.isActive, dayNames: [] };
      if (r.dayName) entry.dayNames.push(r.dayName);
      byId.set(r.id, entry);
    }
    return c.json([...byId.values()]);
  })
  .get('/:id', async (c) => {
    const plan = await loadPlan(c.get('userId'), { id: c.req.param('id') });
    return plan ? c.json(plan) : notFound('Plan not found.');
  })
  .post('/', async (c) => {
    const userId = c.get('userId');
    const input = await body(c, planInput);
    const ids = await ensureUserExercises(userId, input.days.flatMap((d) => d.exercises.map((e) => e.catalogId)));
    const [existing] = await db.select({ id: plans.id }).from(plans).where(and(eq(plans.userId, userId), eq(plans.isActive, true))).limit(1);
    const planId = crypto.randomUUID();
    const days = sortDays(input);
    const dayIds = days.map(() => crypto.randomUUID());
    const batch: Batch = [
      db.insert(plans).values({ id: planId, userId, name: input.name, daysPerWeek: days.length, isActive: !existing }),
      db.insert(planDays).values(days.map((d, i) => ({ id: dayIds[i], planId, weekday: d.weekday, name: d.name, position: i }))),
      db.insert(planExercises).values(exerciseRows(input, dayIds, ids)),
    ];
    await db.batch(batch);
    return c.json(await loadPlan(userId, { id: planId }), 201);
  })
  .put('/:id', async (c) => {
    const userId = c.get('userId');
    const planId = c.req.param('id');
    const current = await loadPlan(userId, { id: planId });
    if (!current) notFound('Plan not found.');
    const input = await body(c, planInput);
    const ids = await ensureUserExercises(userId, input.days.flatMap((d) => d.exercises.map((e) => e.catalogId)));
    const days = sortDays(input);
    // Reuse day ids by weekday so workouts stay linked to their plan day.
    const byWeekday = new Map(current.days.map((d) => [d.weekday, d.id]));
    const dayIds = days.map((d) => byWeekday.get(d.weekday) ?? crypto.randomUUID());
    const kept = new Set(dayIds);
    const removed = current.days.filter((d) => !kept.has(d.id)).map((d) => d.id);
    const existingDayIds = current.days.map((d) => d.id);

    const batch: Batch = [
      db.update(plans).set({ name: input.name, daysPerWeek: days.length }).where(eq(plans.id, planId)),
    ];
    if (existingDayIds.length) batch.push(db.delete(planExercises).where(inArray(planExercises.planDayId, existingDayIds)));
    if (removed.length) batch.push(db.delete(planDays).where(inArray(planDays.id, removed)));
    days.forEach((d, i) => {
      const id = dayIds[i] ?? '';
      batch.push(
        byWeekday.has(d.weekday)
          ? db.update(planDays).set({ name: d.name, position: i }).where(eq(planDays.id, id))
          : db.insert(planDays).values({ id, planId, weekday: d.weekday, name: d.name, position: i }),
      );
    });
    batch.push(db.insert(planExercises).values(exerciseRows(input, dayIds, ids)));
    await db.batch(batch);
    return c.json(await loadPlan(userId, { id: planId }));
  })
  .post('/:id/activate', async (c) => {
    const userId = c.get('userId');
    const planId = c.req.param('id');
    const [plan] = await db.select({ id: plans.id }).from(plans).where(and(eq(plans.id, planId), eq(plans.userId, userId)));
    if (!plan) notFound('Plan not found.');
    await db.batch([
      db.update(plans).set({ isActive: false }).where(and(eq(plans.userId, userId), ne(plans.id, planId))),
      db.update(plans).set({ isActive: true }).where(eq(plans.id, planId)),
    ]);
    return c.json({ ok: true });
  })
  .delete('/:id', async (c) => {
    const userId = c.get('userId');
    const planId = c.req.param('id');
    const [deleted] = await db
      .delete(plans)
      .where(and(eq(plans.id, planId), eq(plans.userId, userId)))
      .returning({ isActive: plans.isActive });
    if (!deleted) notFound('Plan not found.');
    if (deleted.isActive) {
      const [next] = await db.select({ id: plans.id }).from(plans).where(eq(plans.userId, userId)).orderBy(desc(plans.createdAt)).limit(1);
      if (next) await db.update(plans).set({ isActive: true }).where(eq(plans.id, next.id));
    }
    return c.json({ ok: true });
  });
