import { and, desc, eq, gte, lte } from 'drizzle-orm';
import { Hono } from 'hono';
import type { MissedTraining, NextTraining, Plan, Today } from '../../../src/app/shared/validation/api.types.js';
import { addDays } from '../dates.js';
import { db, schema } from '../db/index.js';
import { queryDate, type AppEnv } from '../http.js';
import { lastPerformance } from '../last-performance.js';
import { anyMovedAway, loadMoves, scheduledDay, shiftFrom, type Move } from '../schedule.js';
import { loadPlan } from './plans.js';

function nextTraining(plan: Plan, moves: Move[], date: string): NextTraining | null {
  for (let i = 1; i <= 7; i++) {
    const d = addDays(date, i);
    const day = scheduledDay(plan, moves, d);
    if (day) return { date: d, dayName: day.name, exerciseCount: day.exercises.length };
  }
  return null;
}

const LOOKBACK = 6;

async function missedTraining(userId: string, plan: Plan, moves: Move[], today: string): Promise<MissedTraining | null> {
  const created = plan.createdAt.slice(0, 10);
  for (let i = 1; i <= LOOKBACK; i++) {
    const date = addDays(today, -i);
    if (date < created) return null;
    const day = scheduledDay(plan, moves, date);
    if (!day) {
      if (anyMovedAway(moves, date)) return null;
      continue;
    }
    // Only the latest planned day is offered; older misses have been overtaken by it.
    const rows = await db
      .select({ id: schema.workouts.id, status: schema.workouts.status })
      .from(schema.workouts)
      .where(
        and(
          eq(schema.workouts.userId, userId),
          eq(schema.workouts.planDayId, day.id),
          gte(schema.workouts.date, date),
          lte(schema.workouts.date, today),
        ),
      )
      .orderBy(desc(schema.workouts.startedAt));
    if (rows.some((r) => r.status !== 'in_progress')) return null;
    const open = rows[0];
    return {
      date,
      planDayId: day.id,
      dayName: day.name,
      exerciseCount: day.exercises.length,
      workout: open ? { id: open.id, status: open.status } : null,
      shift: shiftFrom(plan, moves, today).map((m) => ({
        dayName: plan.days.find((d) => d.id === m.planDayId)?.name ?? '',
        date: m.toDate,
      })),
    };
  }
  return null;
}

export const todayRoutes = new Hono<AppEnv>().get('/', async (c) => {
  const userId = c.get('userId');
  const date = queryDate(c);
  const plan = await loadPlan(userId, { active: true });
  if (!plan) return c.json<Today>({ kind: 'no-plan' });

  const moves = await loadMoves(userId, addDays(date, -LOOKBACK - 1), addDays(date, 8 + 7));
  const next = nextTraining(plan, moves, date);
  const missed = await missedTraining(userId, plan, moves, date);
  const day = scheduledDay(plan, moves, date);
  if (!day) return c.json<Today>({ kind: 'rest', date, planName: plan.name, next, missed });

  const [workout] = await db
    .select({ id: schema.workouts.id, status: schema.workouts.status })
    .from(schema.workouts)
    .where(
      and(
        eq(schema.workouts.userId, userId),
        eq(schema.workouts.date, date),
        eq(schema.workouts.planDayId, day.id),
      ),
    )
    .orderBy(desc(schema.workouts.startedAt))
    .limit(1);

  const last = await lastPerformance(
    userId,
    day.exercises.map((e) => e.exerciseId),
    date,
    workout?.id ?? null,
    { id: day.id, name: day.name },
  );

  return c.json<Today>({
    kind: 'training',
    date,
    planName: plan.name,
    day: { id: day.id, name: day.name, weekday: day.weekday },
    exercises: day.exercises.map((e) => ({ ...e, last: last.get(e.exerciseId) ?? null })),
    workout: workout ?? null,
    next,
    missed,
  });
});
