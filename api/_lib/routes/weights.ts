import { and, asc, desc, eq, gt, gte, lt, lte } from 'drizzle-orm';
import { Hono } from 'hono';
import type { WeighIn, WeightLog } from '../../../src/app/shared/validation/api.types.js';
import { weighInInput } from '../../../src/app/shared/validation/gym.schema.js';
import { db, schema } from '../db/index.js';
import { body, queryDate, type AppEnv } from '../http.js';

const { user, weighIns, workouts } = schema;

function daysBefore(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10);
}

export const weightRoutes = new Hono<AppEnv>()
  .get('/', async (c) => {
    const userId = c.get('userId');
    const date = queryDate(c);
    const days = Math.min(Math.max(Number(c.req.query('days')) || 90, 7), 730);
    const fields = { date: weighIns.date, weight: weighIns.weight };
    const [points, [previous]] = await Promise.all([
      db
        .select(fields)
        .from(weighIns)
        .where(and(eq(weighIns.userId, userId), gte(weighIns.date, daysBefore(date, days - 1)), lte(weighIns.date, date)))
        .orderBy(asc(weighIns.date)),
      db
        .select(fields)
        .from(weighIns)
        .where(and(eq(weighIns.userId, userId), lt(weighIns.date, date)))
        .orderBy(desc(weighIns.date))
        .limit(1),
    ]);
    return c.json<WeightLog>({
      today: points.find((p) => p.date === date)?.weight ?? null,
      previous: previous ?? null,
      points,
    });
  })
  .put('/', async (c) => {
    const userId = c.get('userId');
    const { date, weight } = await body(c, weighInInput);
    const [later] = await db
      .select({ id: weighIns.id })
      .from(weighIns)
      .where(and(eq(weighIns.userId, userId), gt(weighIns.date, date)))
      .limit(1);
    const upsert = db
      .insert(weighIns)
      .values({ userId, date, weight })
      .onConflictDoUpdate({ target: [weighIns.userId, weighIns.date], set: { weight } });
    // The newest reading is the body weight used for bodyweight exercises, including the workout in progress.
    if (later) await upsert;
    else
      await db.batch([
        upsert,
        db.update(user).set({ bodyWeight: weight }).where(eq(user.id, userId)),
        db
          .update(workouts)
          .set({ bodyWeight: weight })
          .where(and(eq(workouts.userId, userId), eq(workouts.status, 'in_progress'))),
      ]);
    return c.json<WeighIn>({ date, weight });
  });
