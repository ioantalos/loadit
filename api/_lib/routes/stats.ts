import { and, asc, eq, sql } from 'drizzle-orm';
import { Hono } from 'hono';
import type { Exercise, ExerciseStats, StatsSummary } from '../../../src/app/shared/validation/api.types.js';
import { addDays, startOfWeek } from '../dates.js';
import { isBodyweight, isPair } from '../catalog.js';
import { db, schema } from '../db/index.js';
import { notFound, queryDate, type AppEnv } from '../http.js';
import { setLoad } from '../volume.js';

const HEATMAP_DAYS = 84;
const WEEKS = 12;

interface DayRow extends Record<string, unknown> {
  date: string;
  workouts: number;
  sets: number;
  volume: number;
}

interface PointRow extends Record<string, unknown> {
  date: string;
  top_weight: number;
  top_reps: number;
  max_reps: number;
  total_reps: number;
  e1rm: number;
  volume: number;
}

export const statsRoutes = new Hono<AppEnv>()
  .get('/summary', async (c) => {
    const userId = c.get('userId');
    const today = queryDate(c);
    const from = addDays(today, -Math.max(HEATMAP_DAYS, WEEKS * 7, 60) + 1);
    const { rows } = await db.execute<DayRow>(sql`
      select w.date::text as date,
             count(distinct w.id)::int as workouts,
             (count(s.id) filter (where s.drop_index = 0))::int as sets,
             coalesce(sum(s.reps * ${setLoad()}), 0)::float8 as volume
      from workouts w
      left join workout_sets s on s.workout_id = w.id
      where w.user_id = ${userId} and w.status = 'done' and w.date between ${from} and ${today}
      group by w.date
    `);
    const byDate = new Map(rows.map((r) => [r.date, r]));

    const window = (start: number, end: number) => {
      const total = { workouts: 0, sets: 0, volume: 0 };
      for (let i = start; i < end; i++) {
        const r = byDate.get(addDays(today, -i));
        if (!r) continue;
        total.workouts += r.workouts;
        total.sets += r.sets;
        total.volume += Number(r.volume);
      }
      return total;
    };
    const current = window(0, 30);
    const previous = window(30, 60);

    const days = Array.from({ length: HEATMAP_DAYS }, (_, i) => {
      const date = addDays(today, i - HEATMAP_DAYS + 1);
      return { date, trained: byDate.has(date) };
    });

    const firstWeek = addDays(startOfWeek(today), -(WEEKS - 1) * 7);
    const weekly = Array.from({ length: WEEKS }, (_, i) => {
      const weekStart = addDays(firstWeek, i * 7);
      let volume = 0;
      let workouts = 0;
      for (let d = 0; d < 7; d++) {
        const r = byDate.get(addDays(weekStart, d));
        if (r) {
          volume += Number(r.volume);
          workouts += r.workouts;
        }
      }
      return { weekStart, volume, workouts };
    });

    return c.json<StatsSummary>({
      workouts: { value: current.workouts, previous: previous.workouts },
      sets: { value: current.sets, previous: previous.sets },
      volume: { value: current.volume, previous: previous.volume },
      days,
      weekly,
    });
  })
  .get('/exercises', async (c) => {
    const rows = await db
      .select({ id: schema.exercises.id, name: schema.exercises.name, bodyweight: isBodyweight, pair: isPair })
      .from(schema.exercises)
      .leftJoin(schema.exerciseCatalog, eq(schema.exerciseCatalog.id, schema.exercises.catalogId))
      .where(
        and(
          eq(schema.exercises.userId, c.get('userId')),
          sql`exists (select 1 from workout_sets s join workouts w on w.id = s.workout_id
                      where s.exercise_id = ${schema.exercises.id} and w.status = 'done')`,
        ),
      )
      .orderBy(asc(schema.exercises.name));
    return c.json<Exercise[]>(rows);
  })
  .get('/exercises/:id', async (c) => {
    const userId = c.get('userId');
    const [exercise] = await db
      .select({ id: schema.exercises.id, name: schema.exercises.name, bodyweight: isBodyweight, pair: isPair })
      .from(schema.exercises)
      .leftJoin(schema.exerciseCatalog, eq(schema.exerciseCatalog.id, schema.exercises.catalogId))
      .where(and(eq(schema.exercises.id, c.req.param('id')), eq(schema.exercises.userId, userId)));
    if (!exercise) notFound('Exercise not found.');
    const { rows } = await db.execute<PointRow>(sql`
      select w.date::text as date,
             max(s.weight)::float8 as top_weight,
             (array_agg(s.reps order by s.weight desc, s.reps desc))[1]::int as top_reps,
             max(s.reps)::int as max_reps,
             sum(s.reps)::int as total_reps,
             max(s.weight * (1 + s.reps / 30.0))::float8 as e1rm,
             sum(s.reps * ${setLoad()})::float8 as volume
      from workout_sets s
      join workouts w on w.id = s.workout_id
      where s.exercise_id = ${exercise.id} and w.user_id = ${userId} and w.status = 'done' and s.reps > 0
      group by w.date
      order by w.date
    `);
    const points = rows.map((r) => ({
      date: r.date,
      topWeight: Number(r.top_weight),
      topReps: r.top_reps,
      maxReps: r.max_reps,
      totalReps: r.total_reps,
      e1rm: Math.round(Number(r.e1rm) * 10) / 10,
      volume: Number(r.volume),
    }));
    const best = points.length
      ? { weight: Math.max(...points.map((p) => p.topWeight)), e1rm: Math.max(...points.map((p) => p.e1rm)) }
      : null;
    return c.json<ExerciseStats>({ exercise, points, best });
  });
