import * as z from 'zod/mini';

export const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export const MUSCLES = [
  'chest',
  'lats',
  'upper_back',
  'front_delts',
  'side_delts',
  'rear_delts',
  'biceps',
  'triceps',
  'forearms',
  'abs',
  'obliques',
  'lower_back',
  'glutes',
  'quads',
  'hamstrings',
  'adductors',
  'calves',
] as const;
export type Muscle = (typeof MUSCLES)[number];

export const MUSCLE_LABELS: Record<Muscle, string> = {
  chest: 'Chest',
  lats: 'Lats',
  upper_back: 'Upper back & traps',
  front_delts: 'Front delts',
  side_delts: 'Side delts',
  rear_delts: 'Rear delts',
  biceps: 'Biceps',
  triceps: 'Triceps',
  forearms: 'Forearms',
  abs: 'Abs',
  obliques: 'Obliques',
  lower_back: 'Lower back',
  glutes: 'Glutes',
  quads: 'Quads',
  hamstrings: 'Hamstrings',
  adductors: 'Adductors',
  calves: 'Calves',
};

export const EQUIPMENT = ['barbell', 'dumbbell', 'machine', 'cable', 'bodyweight', 'kettlebell', 'band', 'other'] as const;
export type Equipment = (typeof EQUIPMENT)[number];

export const EQUIPMENT_LABELS: Record<Equipment, string> = {
  barbell: 'Barbell',
  dumbbell: 'Dumbbell',
  machine: 'Machine',
  cable: 'Cable',
  bodyweight: 'Bodyweight',
  kettlebell: 'Kettlebell',
  band: 'Band',
  other: 'Other',
};

export const isoDate = z.string().check(z.regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date.'));

const name = (max: number, label: string) =>
  z
    .string(`Please enter a ${label}.`)
    .check(z.trim(), z.minLength(1, `Please enter a ${label}.`), z.maxLength(max, `The ${label} is too long.`));

export const planExerciseInput = z.object({
  catalogId: z.string('Choose an exercise from the list.').check(z.minLength(1, 'Choose an exercise from the list.')),
  note: z.nullable(z.string().check(z.trim(), z.maxLength(120, 'The note is too long (120 characters max).'))),
  targetSets: z.int().check(z.minimum(1, 'At least 1 set.'), z.maximum(10, 'At most 10 sets.')),
  targetReps: z.int().check(z.minimum(1, 'At least 1 rep.'), z.maximum(100, 'At most 100 reps.')),
  targetWeight: z.nullable(z.number().check(z.gte(0, 'Weight cannot be negative.'), z.lte(1000, 'Weight is too high.'))),
  optional: z.optional(z.boolean()),
  drops: z.optional(z.int().check(z.minimum(0), z.maximum(3, 'At most 3 drop sets.'))),
  linkedToNext: z.optional(z.boolean()),
});

export const planDayInput = z.object({
  weekday: z.int().check(z.minimum(0), z.maximum(6)),
  name: name(40, 'day name'),
  exercises: z
    .array(planExerciseInput)
    .check(z.minLength(1, 'Add at least one exercise.'), z.maxLength(20, 'At most 20 exercises per day.')),
});

export const planInput = z.object({
  name: name(60, 'plan name'),
  days: z
    .array(planDayInput)
    .check(
      z.minLength(1, 'Pick at least one training day.'),
      z.maxLength(7, 'A week has 7 days.'),
      z.refine((days) => new Set(days.map((d) => d.weekday)).size === days.length, 'Each weekday can be used once.'),
    ),
});

export const workoutStartInput = z.object({
  planDayId: z.nullable(z.string()),
  date: isoDate,
});

export const missedWorkoutInput = z
  .object({
    planDayId: z.string().check(z.minLength(1)),
    missedDate: isoDate,
    date: isoDate,
  })
  .check(z.refine((m) => m.missedDate < m.date, 'The missed day must be before today.'));

export const workoutSetInput = z.object({
  exerciseId: z.string(),
  setNumber: z.int().check(z.minimum(1), z.maximum(20)),
  drop: z.optional(z.int().check(z.minimum(0), z.maximum(3))),
  reps: z.int().check(z.minimum(0, 'Reps cannot be negative.'), z.maximum(500, 'Too many reps.')),
  weight: z.number().check(z.gte(0, 'Weight cannot be negative.'), z.lte(1000, 'Weight is too high.')),
});

export const workoutSaveInput = z.object({
  sets: z.array(workoutSetInput).check(z.maxLength(300)),
  notes: z.optional(z.nullable(z.string().check(z.maxLength(1000)))),
});

/** Swap a planned exercise for a library one in this workout; `catalogId: null` goes back to the plan. */
export const workoutSwapInput = z.object({
  exerciseId: z.string().check(z.minLength(1)),
  catalogId: z.nullable(z.string().check(z.minLength(1))),
});

export const workoutDurationInput = z.object({
  durationSec: z.int().check(z.minimum(60), z.maximum(24 * 3600)),
});

const bodyWeight = z.number('Enter your body weight in kg.').check(z.gte(20, 'Body weight looks too low.'), z.lte(400, 'Body weight looks too high.'));

export const profileInput = z.object({
  bodyWeight: z.nullable(bodyWeight),
});

export const weighInInput = z.object({
  date: isoDate,
  weight: bodyWeight,
});

export const catalogExerciseInput = z
  .object({
    name: name(60, 'exercise name'),
    aliases: z.array(z.string().check(z.trim(), z.minLength(1), z.maxLength(60))).check(z.maxLength(10, 'At most 10 alternative names.')),
    primaryMuscle: z.enum(MUSCLES, 'Choose the primary muscle.'),
    secondaryMuscles: z.array(z.enum(MUSCLES)).check(z.maxLength(3, 'Choose at most 3 secondary muscles.')),
    equipment: z.enum(EQUIPMENT, 'Choose the equipment.'),
    /** Dumbbell exercise done with two dumbbells. */
    pair: z.optional(z.boolean()),
  })
  .check(
    z.refine((e) => !e.secondaryMuscles.includes(e.primaryMuscle), 'The primary muscle can’t also be secondary.'),
    z.refine((e) => new Set(e.secondaryMuscles).size === e.secondaryMuscles.length, 'Each secondary muscle can be picked once.'),
  );

export type PlanInput = z.infer<typeof planInput>;
export type PlanDayInput = z.infer<typeof planDayInput>;
export type PlanExerciseInput = z.infer<typeof planExerciseInput>;
export type WorkoutStartInput = z.infer<typeof workoutStartInput>;
export type MissedWorkoutInput = z.infer<typeof missedWorkoutInput>;
export type WorkoutSetInput = z.infer<typeof workoutSetInput>;
export type WorkoutSaveInput = z.infer<typeof workoutSaveInput>;
export type WorkoutSwapInput = z.infer<typeof workoutSwapInput>;
export type WorkoutDurationInput = z.infer<typeof workoutDurationInput>;
export type ProfileInput = z.infer<typeof profileInput>;
export type WeighInInput = z.infer<typeof weighInInput>;
export type CatalogExerciseInput = z.infer<typeof catalogExerciseInput>;
