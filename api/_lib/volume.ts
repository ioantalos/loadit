import { sql } from 'drizzle-orm';

/**
 * Load lifted in one set, in kg: the logged weight, doubled for exercises done with a pair of dumbbells,
 * plus the workout's body weight for bodyweight exercises.
 * `s` and `w` name the workout_sets and workouts tables (or their aliases) in the surrounding query.
 */
export const setLoad = (s = 's', w = 'w') =>
  sql.raw(`coalesce((
    select case
      when ec.equipment = 'bodyweight' then ${s}.weight + coalesce(${w}.body_weight, 0)
      when ec.pair then ${s}.weight * 2
      else ${s}.weight
    end
    from exercises e join exercise_catalog ec on ec.id = e.catalog_id
    where e.id = ${s}.exercise_id
  ), ${s}.weight)`);
