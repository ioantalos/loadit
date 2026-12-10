import { sql } from 'drizzle-orm';
import type { LastPerformance } from '../../src/app/shared/validation/api.types.js';
import { db } from './db/index.js';

interface Row extends Record<string, unknown> {
  exercise_id: string;
  date: string;
  day_name: string | null;
  set_number: number;
  drop: number;
  reps: number;
  weight: number;
}

/**
 * Sets from the most recent finished workout (before or on `onOrBefore`) per exercise.
 * Workouts of the same plan day (by id, or by name across plans) win over more recent ones of other days.
 */
export async function lastPerformance(
  userId: string,
  exerciseIds: string[],
  onOrBefore: string,
  excludeWorkoutId: string | null,
  day: { id: string | null; name: string | null } | null = null,
): Promise<Map<string, LastPerformance>> {
  const result = new Map<string, LastPerformance>();
  if (exerciseIds.length === 0) return result;
  const { rows } = await db.execute<Row>(sql`
    with latest as (
      select distinct on (ws.exercise_id) ws.exercise_id, w.id as workout_id, w.date, w.day_name
      from workout_sets ws
      join workouts w on w.id = ws.workout_id
      where w.user_id = ${userId}
        and w.status = 'done'
        and w.date <= ${onOrBefore}
        and w.id <> ${excludeWorkoutId ?? ''}
        and ws.exercise_id in (${sql.join(
          exerciseIds.map((id) => sql`${id}`),
          sql`, `,
        )})
      order by ws.exercise_id,
        coalesce(w.plan_day_id = ${day?.id ?? ''} or lower(w.day_name) = lower(${day?.name ?? ''}), false) desc,
        w.date desc, w.completed_at desc nulls last
    )
    select l.exercise_id, l.date::text as date, l.day_name, s.set_number, s.drop_index as drop, s.reps, s.weight
    from latest l
    join workout_sets s on s.workout_id = l.workout_id and s.exercise_id = l.exercise_id
    order by l.exercise_id, s.set_number, s.drop_index
  `);
  for (const r of rows) {
    const entry = result.get(r.exercise_id) ?? { date: r.date, dayName: r.day_name, sets: [] };
    entry.sets.push({ exerciseId: r.exercise_id, setNumber: r.set_number, drop: r.drop, reps: r.reps, weight: Number(r.weight) });
    result.set(r.exercise_id, entry);
  }
  return result;
}
