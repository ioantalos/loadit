import { relations, sql } from 'drizzle-orm';
import { EQUIPMENT, MUSCLES } from '../../../src/app/shared/validation/gym.schema.js';
import {
  boolean,
  date,
  doublePrecision,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

const id = () =>
  text()
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID());
const createdAt = () => timestamp({ withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
  timestamp({ withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

// Better Auth core tables
export const user = pgTable('user', {
  id: text().primaryKey(),
  name: text().notNull(),
  email: text().notNull().unique(),
  emailVerified: boolean().notNull().default(false),
  image: text(),
  role: text({ enum: ['user', 'admin'] }).notNull().default('user'),
  bodyWeight: doublePrecision(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const session = pgTable(
  'session',
  {
    id: text().primaryKey(),
    expiresAt: timestamp({ withTimezone: true }).notNull(),
    token: text().notNull().unique(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    ipAddress: text(),
    userAgent: text(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
  },
  (t) => [index().on(t.userId)],
);

export const account = pgTable(
  'account',
  {
    id: text().primaryKey(),
    accountId: text().notNull(),
    providerId: text().notNull(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    accessToken: text(),
    refreshToken: text(),
    idToken: text(),
    accessTokenExpiresAt: timestamp({ withTimezone: true }),
    refreshTokenExpiresAt: timestamp({ withTimezone: true }),
    scope: text(),
    password: text(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index().on(t.userId)],
);

export const verification = pgTable(
  'verification',
  {
    id: text().primaryKey(),
    identifier: text().notNull(),
    value: text().notNull(),
    expiresAt: timestamp({ withTimezone: true }).notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index().on(t.identifier)],
);

// App tables
export const muscle = pgEnum('muscle', MUSCLES);
export const equipment = pgEnum('equipment', EQUIPMENT);

// Shared exercise library: users pick from it, admins maintain it.
export const exerciseCatalog = pgTable(
  'exercise_catalog',
  {
    id: id(),
    slug: text().notNull().unique(),
    name: text().notNull(),
    aliases: text().array().notNull().default(sql`'{}'::text[]`),
    primaryMuscle: muscle().notNull(),
    secondaryMuscles: muscle().array().notNull().default(sql`'{}'::muscle[]`),
    equipment: equipment().notNull(),
    /** Done with a pair (two dumbbells): the logged weight is per side and volume counts both. */
    pair: boolean().notNull().default(false),
    createdBy: text().references(() => user.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex('exercise_catalog_name_unique').on(sql`lower(${t.name})`)],
);

// A user's own copy of a library exercise; its id keys their history and progress.
export const exercises = pgTable(
  'exercises',
  {
    id: id(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    catalogId: text().references(() => exerciseCatalog.id, { onDelete: 'restrict' }),
    name: text().notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('exercises_user_name_unique').on(t.userId, sql`lower(${t.name})`),
    uniqueIndex('exercises_user_catalog_unique').on(t.userId, t.catalogId),
  ],
);

export const plans = pgTable(
  'plans',
  {
    id: id(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    name: text().notNull(),
    daysPerWeek: integer().notNull(),
    isActive: boolean().notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index().on(t.userId),
    uniqueIndex('plans_one_active_per_user').on(t.userId).where(sql`${t.isActive}`),
  ],
);

export const planDays = pgTable(
  'plan_days',
  {
    id: id(),
    planId: text()
      .notNull()
      .references(() => plans.id, { onDelete: 'cascade' }),
    weekday: integer().notNull(),
    name: text().notNull(),
    position: integer().notNull(),
  },
  (t) => [index().on(t.planId)],
);

export const planExercises = pgTable(
  'plan_exercises',
  {
    id: id(),
    planDayId: text()
      .notNull()
      .references(() => planDays.id, { onDelete: 'cascade' }),
    exerciseId: text()
      .notNull()
      .references(() => exercises.id, { onDelete: 'cascade' }),
    targetSets: integer().notNull(),
    targetReps: integer().notNull(),
    targetWeight: doublePrecision(),
    note: text(),
    /** Done only when there is time and energy left; skipping it doesn't count as missing sets. */
    optional: boolean().notNull().default(false),
    /** Drop sets after every working set. */
    drops: integer().notNull().default(0),
    /** Done back to back with the next exercise: two make a superset, three or more a circuit. */
    linkedToNext: boolean().notNull().default(false),
    position: integer().notNull(),
  },
  (t) => [index().on(t.planDayId)],
);

export const workoutStatus = pgEnum('workout_status', ['in_progress', 'done', 'skipped']);

export const workouts = pgTable(
  'workouts',
  {
    id: id(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    planDayId: text().references(() => planDays.id, { onDelete: 'set null' }),
    dayName: text(),
    date: date({ mode: 'string' }).notNull(),
    status: workoutStatus().notNull().default('in_progress'),
    startedAt: createdAt(),
    completedAt: timestamp({ withTimezone: true }),
    timerStartedAt: timestamp({ withTimezone: true }),
    durationSec: integer(),
    /** The user's body weight when the workout was logged; counts toward bodyweight sets' volume. */
    bodyWeight: doublePrecision(),
    notes: text(),
  },
  (t) => [index().on(t.userId, t.date)],
);

export const workoutSets = pgTable(
  'workout_sets',
  {
    id: id(),
    workoutId: text()
      .notNull()
      .references(() => workouts.id, { onDelete: 'cascade' }),
    exerciseId: text()
      .notNull()
      .references(() => exercises.id, { onDelete: 'cascade' }),
    setNumber: integer().notNull(),
    /** 0 for the working set, then 1, 2… for its drop sets. */
    drop: integer('drop_index').notNull().default(0),
    reps: integer().notNull(),
    weight: doublePrecision().notNull(),
  },
  (t) => [index().on(t.workoutId), index().on(t.exerciseId)],
);

/** A planned exercise done as another one in a single workout, e.g. when the machine is taken. */
export const workoutSwaps = pgTable(
  'workout_swaps',
  {
    workoutId: text()
      .notNull()
      .references(() => workouts.id, { onDelete: 'cascade' }),
    fromExerciseId: text()
      .notNull()
      .references(() => exercises.id, { onDelete: 'cascade' }),
    toExerciseId: text()
      .notNull()
      .references(() => exercises.id, { onDelete: 'cascade' }),
  },
  (t) => [primaryKey({ columns: [t.workoutId, t.fromExerciseId] })],
);

// One-off reschedules: a plan day trained on another date than its weekday.
/** One body-weight reading per user per day. Days without one are fine. */
export const weighIns = pgTable(
  'weigh_ins',
  {
    id: id(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    date: date({ mode: 'string' }).notNull(),
    weight: doublePrecision().notNull(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex().on(t.userId, t.date)],
);

export const scheduleMoves = pgTable(
  'schedule_moves',
  {
    id: id(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    planDayId: text()
      .notNull()
      .references(() => planDays.id, { onDelete: 'cascade' }),
    fromDate: date({ mode: 'string' }).notNull(),
    toDate: date({ mode: 'string' }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [index().on(t.userId, t.toDate), index().on(t.userId, t.fromDate)],
);

export const plansRelations = relations(plans, ({ many }) => ({ days: many(planDays) }));
export const planDaysRelations = relations(planDays, ({ one, many }) => ({
  plan: one(plans, { fields: [planDays.planId], references: [plans.id] }),
  exercises: many(planExercises),
}));
export const planExercisesRelations = relations(planExercises, ({ one }) => ({
  day: one(planDays, { fields: [planExercises.planDayId], references: [planDays.id] }),
  exercise: one(exercises, { fields: [planExercises.exerciseId], references: [exercises.id] }),
}));
export const workoutsRelations = relations(workouts, ({ many }) => ({ sets: many(workoutSets) }));
export const workoutSetsRelations = relations(workoutSets, ({ one }) => ({
  workout: one(workouts, { fields: [workoutSets.workoutId], references: [workouts.id] }),
  exercise: one(exercises, { fields: [workoutSets.exerciseId], references: [exercises.id] }),
}));
