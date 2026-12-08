import { sql } from 'drizzle-orm';

/**
 * Load lifted in one set, in kg: the logged weight, plus the workout's body weight for bodyweight exercises.
 * `s` and `w` name the workout_sets and workouts tables (or their aliases) in the surrounding query.
 */
export const setLoad = (s = 's', w = 'w') =>
  sql.raw(`(${s}.weight + case when exists (
    select 1 from exercises e join exercise_catalog ec on ec.id = e.catalog_id
    where e.id = ${s}.exercise_id and ec.equipment = 'bodyweight'
  ) then coalesce(${w}.body_weight, 0) else 0 end)`);
