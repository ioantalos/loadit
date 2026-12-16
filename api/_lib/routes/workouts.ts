import { and, asc, countDistinct, desc, eq, sql, sum } from 'drizzle-orm';
import { Hono } from 'hono';
import type { BatchItem } from 'drizzle-orm/batch';
import { HTTPException } from 'hono/http-exception';
import type { Page, WorkoutDetail, WorkoutExercise, WorkoutSummary } from '../../../src/app/shared/validation/api.types.js';
import { missedWorkoutInput, workoutDurationInput, workoutSaveInput, workoutStartInput, workoutSwapInput, type MissedWorkoutInput, type WorkoutSaveInput } from '../../../src/app/shared/validation/gym.schema.js';
import { db, schema } from '../db/index.js';
import { ensureUserExercises, isBodyweight, isPair } from '../catalog.js';
import { ownedExerciseIds } from '../exercises.js';
import { body, notFound, type AppEnv } from '../http.js';
import { lastPerformance } from '../last-performance.js';
import { addDays } from '../dates.js';
import { loadMoves, shiftFrom } from '../schedule.js';
import { loadPlan } from './plans.js';
import { setLoad } from '../volume.js';

const { workouts, workoutSets, workoutSwaps, planDays, planExercises, plans, exercises, exerciseCatalog, scheduleMoves } = schema;

type Batch = [BatchItem<'pg'>, ...BatchItem<'pg'>[]];
const PAGE = 20;

type WorkoutTimes = Pick<typeof workouts.$inferSelect, 'date' | 'durationSec' | 'startedAt' | 'completedAt' | 'timerStartedAt'>;

function durationOf(w: WorkoutTimes): number | null {
  if (w.durationSec !== null) return w.durationSec;
  if (!w.completedAt || w.timerStartedAt) return null;
  // Logged after the day it happened: start-to-finish is only the time spent typing it in.
  if (w.date < w.startedAt.toISOString().slice(0, 10)) return null;
  return Math.round((w.completedAt.getTime() - w.startedAt.getTime()) / 1000);
}

async function ownedWorkout(userId: string, id: string) {
  const [w] = await db.select().from(workouts).where(and(eq(workouts.id, id), eq(workouts.userId, userId)));
  return w ?? notFound('Workout not found.');
}

async function loadDetail(userId: string, id: string): Promise<WorkoutDetail> {
  const w = await ownedWorkout(userId, id);
  const sets = await db
    .select({
      exerciseId: workoutSets.exerciseId,
      name: exercises.name,
      setNumber: workoutSets.setNumber,
      drop: workoutSets.drop,
      reps: workoutSets.reps,
      weight: workoutSets.weight,
      primaryMuscle: exerciseCatalog.primaryMuscle,
      secondaryMuscles: exerciseCatalog.secondaryMuscles,
      bodyweight: isBodyweight,
      pair: isPair,
    })
    .from(workoutSets)
    .innerJoin(exercises, eq(exercises.id, workoutSets.exerciseId))
    .leftJoin(exerciseCatalog, eq(exerciseCatalog.id, exercises.catalogId))
    .where(eq(workoutSets.workoutId, id))
    .orderBy(asc(workoutSets.setNumber), asc(workoutSets.drop));
  const targets = w.planDayId
    ? await db
        .select({
          exerciseId: planExercises.exerciseId,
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
        .where(eq(planExercises.planDayId, w.planDayId))
        .orderBy(asc(planExercises.position))
    : [];

  const swaps = new Map((await loadSwaps(id)).map(({ fromExerciseId, ...to }) => [fromExerciseId, to]));

  const list: WorkoutExercise[] = targets.map((t) => {
    const planned: WorkoutExercise = { ...t, secondaryMuscles: t.secondaryMuscles ?? [], swappedFrom: null, sets: [], last: null };
    const to = swaps.get(t.exerciseId);
    // The plan's note and weight belong to the planned exercise; sets, reps and grouping still apply.
    return to
      ? { ...planned, ...to, secondaryMuscles: to.secondaryMuscles ?? [], note: null, targetWeight: null, swappedFrom: { exerciseId: t.exerciseId, name: t.name } }
      : planned;
  });
  for (const s of sets) {
    let entry = list.find((e) => e.exerciseId === s.exerciseId);
    if (!entry) {
      entry = {
        exerciseId: s.exerciseId,
        name: s.name,
        note: null,
        targetSets: null,
        targetReps: null,
        targetWeight: null,
        optional: false,
        drops: 0,
        linkedToNext: false,
        swappedFrom: null,
        primaryMuscle: s.primaryMuscle,
        secondaryMuscles: s.secondaryMuscles ?? [],
        bodyweight: s.bodyweight,
        pair: s.pair,
        sets: [],
        last: null,
      };
      list.push(entry);
    }
    entry.sets.push({ exerciseId: s.exerciseId, setNumber: s.setNumber, drop: s.drop, reps: s.reps, weight: s.weight });
  }
  const last = await lastPerformance(userId, list.map((e) => e.exerciseId), w.date, w.id, {
    id: w.planDayId,
    name: w.dayName,
  });
  for (const e of list) e.last = last.get(e.exerciseId) ?? null;

  return {
    id: w.id,
    date: w.date,
    dayName: w.dayName,
    planDayId: w.planDayId,
    status: w.status,
    startedAt: w.startedAt.toISOString(),
    completedAt: w.completedAt?.toISOString() ?? null,
    timerStartedAt: w.timerStartedAt?.toISOString() ?? null,
    durationSec: durationOf(w),
    bodyWeight: w.bodyWeight,
    notes: w.notes,
    exercises: list,
  };
}

async function loadSwaps(workoutId: string) {
  return db
    .select({
      fromExerciseId: workoutSwaps.fromExerciseId,
      exerciseId: workoutSwaps.toExerciseId,
      name: exercises.name,
      primaryMuscle: exerciseCatalog.primaryMuscle,
      secondaryMuscles: exerciseCatalog.secondaryMuscles,
      bodyweight: isBodyweight,
      pair: isPair,
    })
    .from(workoutSwaps)
    .innerJoin(exercises, eq(exercises.id, workoutSwaps.toExerciseId))
    .leftJoin(exerciseCatalog, eq(exerciseCatalog.id, exercises.catalogId))
    .where(eq(workoutSwaps.workoutId, workoutId));
}

async function saveSets(userId: string, id: string, input: WorkoutSaveInput, complete: boolean) {
  const w = await ownedWorkout(userId, id);
  const owned = await ownedExerciseIds(userId, input.sets.map((s) => s.exerciseId));
  if (input.sets.some((s) => !owned.has(s.exerciseId))) throw new HTTPException(400, { message: 'Unknown exercise.' });
  const update: Partial<typeof workouts.$inferInsert> = {};
  if (input.notes !== undefined) update.notes = input.notes;
  if (complete && w.status !== 'done') {
    const now = new Date();
    const durationSec = w.timerStartedAt ? Math.round((now.getTime() - w.timerStartedAt.getTime()) / 1000) : null;
    Object.assign(update, { status: 'done', completedAt: now, durationSec });
  }
  await db.batch([
    db.delete(workoutSets).where(eq(workoutSets.workoutId, id)),
    ...(input.sets.length ? [db.insert(workoutSets).values(input.sets.map((s) => ({ ...s, drop: s.drop ?? 0, workoutId: id })))] : []),
    ...(Object.keys(update).length ? [db.update(workouts).set(update).where(eq(workouts.id, id))] : []),
  ]);
}

async function ownedPlanDay(userId: string, planDayId: string) {
  const [day] = await db
    .select({ name: planDays.name })
    .from(planDays)
    .innerJoin(plans, eq(plans.id, planDays.planId))
    .where(and(eq(planDays.id, planDayId), eq(plans.userId, userId)));
  return day ?? notFound('Plan day not found.');
}

/** An unfinished workout of the missed plan day, from the missed date up to today. */
async function openMissed(userId: string, input: MissedWorkoutInput) {
  const [open] = await db
    .select({ id: workouts.id })
    .from(workouts)
    .where(
      and(
        eq(workouts.userId, userId),
        eq(workouts.planDayId, input.planDayId),
        eq(workouts.status, 'in_progress'),
        sql`${workouts.date} between ${input.missedDate} and ${input.date}`,
      ),
    )
    .orderBy(desc(workouts.startedAt))
    .limit(1);
  return open ?? null;
}

export const workoutRoutes = new Hono<AppEnv>()
  .get('/', async (c) => {
    const userId = c.get('userId');
    const offset = Math.max(0, Number(c.req.query('cursor') ?? 0) || 0);
    const rows = await db
      .select({
        id: workouts.id,
        date: workouts.date,
        dayName: workouts.dayName,
        status: workouts.status,
        startedAt: workouts.startedAt,
        completedAt: workouts.completedAt,
        timerStartedAt: workouts.timerStartedAt,
        durationSec: workouts.durationSec,
        exerciseCount: countDistinct(workoutSets.exerciseId),
        setCount: sql<number>`count(${workoutSets.id}) filter (where ${workoutSets.drop} = 0)`.mapWith(Number),
        volume: sum(sql`${workoutSets.reps} * ${setLoad('workout_sets', 'workouts')}`).mapWith(Number),
      })
      .from(workouts)
      .leftJoin(workoutSets, eq(workoutSets.workoutId, workouts.id))
      .where(and(eq(workouts.userId, userId), eq(workouts.status, 'done')))
      .groupBy(workouts.id)
      .orderBy(desc(workouts.date), desc(workouts.startedAt))
      .limit(PAGE + 1)
      .offset(offset);
    const items: WorkoutSummary[] = rows.slice(0, PAGE).map((r) => ({
      id: r.id,
      date: r.date,
      dayName: r.dayName,
      status: r.status,
      exerciseCount: r.exerciseCount,
      setCount: r.setCount,
      volume: r.volume ?? 0,
      durationSec: durationOf(r),
    }));
    return c.json<Page<WorkoutSummary>>({ items, nextCursor: rows.length > PAGE ? String(offset + PAGE) : null });
  })
  .post('/', async (c) => {
    const userId = c.get('userId');
    const input = await body(c, workoutStartInput);
    let dayName: string | null = null;
    if (input.planDayId) {
      const [day] = await db
        .select({ name: planDays.name })
        .from(planDays)
        .innerJoin(plans, eq(plans.id, planDays.planId))
        .where(and(eq(planDays.id, input.planDayId), eq(plans.userId, userId)));
      if (!day) notFound('Plan day not found.');
      dayName = day.name;
      const [existing] = await db
        .select({ id: workouts.id })
        .from(workouts)
        .where(and(eq(workouts.userId, userId), eq(workouts.date, input.date), eq(workouts.planDayId, input.planDayId)))
        .limit(1);
      if (existing) return c.json(await loadDetail(userId, existing.id));
    }
    const [me] = await db.select({ bodyWeight: schema.user.bodyWeight }).from(schema.user).where(eq(schema.user.id, userId));
    const [created] = await db
      .insert(workouts)
      .values({ userId, planDayId: input.planDayId, dayName, date: input.date, bodyWeight: me?.bodyWeight ?? null })
      .returning({ id: workouts.id });
    return c.json(await loadDetail(userId, created?.id ?? ''), 201);
  })
  .post('/missed/move', async (c) => {
    const userId = c.get('userId');
    const input = await body(c, missedWorkoutInput);
    const day = await ownedPlanDay(userId, input.planDayId);
    const plan = await loadPlan(userId, { active: true });
    if (!plan?.days.some((d) => d.id === input.planDayId)) notFound('Plan day not found.');
    // Today's own training (and any it bumps into) moves a day later to make room.
    const moves = await loadMoves(userId, input.date, addDays(input.date, 8));
    const shifted = shiftFrom(plan, moves, input.date);
    const batch: Batch = [
      db.insert(scheduleMoves).values([
        { userId, planDayId: input.planDayId, fromDate: input.missedDate, toDate: input.date },
        ...shifted.map((m) => ({ ...m, userId })),
      ]),
    ];
    const open = await openMissed(userId, input);
    const id = open?.id ?? crypto.randomUUID();
    if (open) {
      batch.push(db.update(workouts).set({ date: input.date }).where(eq(workouts.id, id)));
    } else {
      const [me] = await db.select({ bodyWeight: schema.user.bodyWeight }).from(schema.user).where(eq(schema.user.id, userId));
      batch.push(
        db.insert(workouts).values({ id, userId, planDayId: input.planDayId, dayName: day.name, date: input.date, bodyWeight: me?.bodyWeight ?? null }),
      );
    }
    await db.batch(batch);
    return c.json(await loadDetail(userId, id), open ? 200 : 201);
  })
  .post('/missed/skip', async (c) => {
    const userId = c.get('userId');
    const input = await body(c, missedWorkoutInput);
    const day = await ownedPlanDay(userId, input.planDayId);
    const open = await openMissed(userId, input);
    if (open) {
      await db.update(workouts).set({ status: 'skipped', date: input.missedDate }).where(eq(workouts.id, open.id));
    } else {
      await db
        .insert(workouts)
        .values({ userId, planDayId: input.planDayId, dayName: day.name, date: input.missedDate, status: 'skipped' });
    }
    return c.json({ ok: true });
  })
  .get('/:id', async (c) => c.json(await loadDetail(c.get('userId'), c.req.param('id'))))
  .put('/:id', async (c) => {
    const userId = c.get('userId');
    await saveSets(userId, c.req.param('id'), await body(c, workoutSaveInput), false);
    return c.json({ ok: true });
  })
  .post('/:id/start', async (c) => {
    const userId = c.get('userId');
    const id = c.req.param('id');
    const w = await ownedWorkout(userId, id);
    if (w.status === 'done') throw new HTTPException(409, { message: 'This workout is already finished.' });
    const [row] = await db
      .update(workouts)
      .set({ timerStartedAt: sql`coalesce(${workouts.timerStartedAt}, now())` })
      .where(eq(workouts.id, id))
      .returning({ timerStartedAt: workouts.timerStartedAt });
    return c.json({ timerStartedAt: row?.timerStartedAt?.toISOString() ?? null });
  })
  .post('/:id/swap', async (c) => {
    const userId = c.get('userId');
    const id = c.req.param('id');
    const input = await body(c, workoutSwapInput);
    const w = await ownedWorkout(userId, id);
    if (w.status === 'done') throw new HTTPException(409, { message: 'This workout is already finished.' });
    const planned = w.planDayId
      ? (await db.select({ id: planExercises.exerciseId }).from(planExercises).where(eq(planExercises.planDayId, w.planDayId))).map((p) => p.id)
      : [];
    if (!planned.includes(input.exerciseId)) throw new HTTPException(400, { message: 'This exercise is not part of the plan.' });

    const swaps = new Map((await loadSwaps(id)).map((s) => [s.fromExerciseId, s.exerciseId]));
    const current = swaps.get(input.exerciseId) ?? input.exerciseId;
    const next = input.catalogId ? (await ensureUserExercises(userId, [input.catalogId])).get(input.catalogId)! : input.exerciseId;
    if (next === current) return c.json(await loadDetail(userId, id));

    const others = planned.filter((p) => p !== input.exerciseId).map((p) => swaps.get(p) ?? p);
    if (others.includes(next)) throw new HTTPException(409, { message: 'That exercise is already in this workout.' });
    const [logged] = await db
      .select({ id: workoutSets.id })
      .from(workoutSets)
      .where(and(eq(workoutSets.workoutId, id), eq(workoutSets.exerciseId, current)))
      .limit(1);
    if (logged) throw new HTTPException(409, { message: 'Untick the logged sets before swapping this exercise.' });

    const remove = db.delete(workoutSwaps).where(and(eq(workoutSwaps.workoutId, id), eq(workoutSwaps.fromExerciseId, input.exerciseId)));
    await db.batch(
      next === input.exerciseId
        ? [remove]
        : [remove, db.insert(workoutSwaps).values({ workoutId: id, fromExerciseId: input.exerciseId, toExerciseId: next })],
    );
    return c.json(await loadDetail(userId, id));
  })
  .put('/:id/duration', async (c) => {
    const userId = c.get('userId');
    const id = c.req.param('id');
    const { durationSec } = await body(c, workoutDurationInput);
    const w = await ownedWorkout(userId, id);
    if (w.status !== 'done') throw new HTTPException(409, { message: 'Finish the workout before editing its time.' });
    await db.update(workouts).set({ durationSec }).where(eq(workouts.id, id));
    return c.json({ durationSec });
  })
  .post('/:id/complete', async (c) => {
    const userId = c.get('userId');
    const id = c.req.param('id');
    await saveSets(userId, id, await body(c, workoutSaveInput), true);
    return c.json(await loadDetail(userId, id));
  })
  .delete('/:id', async (c) => {
    const userId = c.get('userId');
    const id = c.req.param('id');
    await ownedWorkout(userId, id);
    await db.delete(workouts).where(eq(workouts.id, id));
    return c.json({ ok: true });
  });
