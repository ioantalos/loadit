import type { Equipment, Muscle } from './gym.schema.js';

export interface Exercise {
  id: string;
  name: string;
  bodyweight: boolean;
  pair: boolean;
}

export interface CatalogExercise {
  id: string;
  name: string;
  aliases: string[];
  primaryMuscle: Muscle;
  secondaryMuscles: Muscle[];
  equipment: Equipment;
  pair: boolean;
}

export interface ExerciseMuscles {
  primaryMuscle: Muscle | null;
  secondaryMuscles: Muscle[];
  /** Bodyweight exercise: `weight` is the load added on top of the body. */
  bodyweight: boolean;
  /** Done with two dumbbells: `weight` is per dumbbell, volume counts both. */
  pair: boolean;
}

export interface PlanExercise extends ExerciseMuscles {
  id: string;
  exerciseId: string;
  catalogId: string | null;
  name: string;
  note: string | null;
  targetSets: number;
  targetReps: number;
  targetWeight: number | null;
  optional: boolean;
  drops: number;
  linkedToNext: boolean;
}

export interface PlanDay {
  id: string;
  weekday: number;
  name: string;
  exercises: PlanExercise[];
}

export interface Plan {
  id: string;
  name: string;
  daysPerWeek: number;
  isActive: boolean;
  createdAt: string;
  days: PlanDay[];
}

export interface PlanSummary {
  id: string;
  name: string;
  daysPerWeek: number;
  isActive: boolean;
  dayNames: string[];
}

export interface LoggedSet {
  exerciseId: string;
  setNumber: number;
  /** 0 for the working set, then 1, 2… for its drop sets. */
  drop: number;
  reps: number;
  weight: number;
}

export interface LastPerformance {
  date: string;
  /** The plan day the sets were logged under, e.g. "Push 1". */
  dayName: string | null;
  sets: LoggedSet[];
}

export interface TodayExercise extends PlanExercise {
  last: LastPerformance | null;
}

export type WorkoutStatus = 'in_progress' | 'done' | 'skipped';

export interface WorkoutRef {
  id: string;
  status: WorkoutStatus;
}

export interface NextTraining {
  date: string;
  dayName: string;
  exerciseCount: number;
}

/** The latest planned day before today that was neither done nor skipped. */
export interface MissedTraining {
  date: string;
  planDayId: string;
  dayName: string;
  exerciseCount: number;
  /** A workout for it that was started but not finished. */
  workout: WorkoutRef | null;
  /** When today has its own training: where it (and any training after it) moves if the missed one is done today. */
  shift: { dayName: string; date: string }[];
}

export type Today =
  | { kind: 'no-plan' }
  | {
      kind: 'training';
      date: string;
      planName: string;
      day: { id: string; name: string; weekday: number };
      exercises: TodayExercise[];
      workout: WorkoutRef | null;
      next: NextTraining | null;
      missed: MissedTraining | null;
    }
  | { kind: 'rest'; date: string; planName: string; next: NextTraining | null; missed: MissedTraining | null };

export interface WorkoutSummary {
  id: string;
  date: string;
  dayName: string | null;
  status: WorkoutStatus;
  exerciseCount: number;
  setCount: number;
  volume: number;
  durationSec: number | null;
}

export interface WorkoutExercise extends ExerciseMuscles {
  exerciseId: string;
  name: string;
  note: string | null;
  targetSets: number | null;
  targetReps: number | null;
  targetWeight: number | null;
  optional: boolean;
  drops: number;
  linkedToNext: boolean;
  /** The planned exercise this one replaces in this workout. */
  swappedFrom: { exerciseId: string; name: string } | null;
  sets: LoggedSet[];
  last: LastPerformance | null;
}

export interface WorkoutDetail {
  id: string;
  date: string;
  dayName: string | null;
  planDayId: string | null;
  status: WorkoutStatus;
  startedAt: string;
  completedAt: string | null;
  timerStartedAt: string | null;
  durationSec: number | null;
  bodyWeight: number | null;
  notes: string | null;
  exercises: WorkoutExercise[];
}

export interface Page<T> {
  items: T[];
  nextCursor: string | null;
}

export interface StatDelta {
  value: number;
  previous: number;
}

export interface StatsSummary {
  workouts: StatDelta;
  sets: StatDelta;
  volume: StatDelta;
  days: { date: string; trained: boolean }[];
  weekly: { weekStart: string; volume: number; workouts: number }[];
}

export interface ExercisePoint {
  date: string;
  topWeight: number;
  topReps: number;
  maxReps: number;
  totalReps: number;
  e1rm: number;
  volume: number;
}

export interface ExerciseStats {
  exercise: Exercise;
  points: ExercisePoint[];
  best: { weight: number; e1rm: number } | null;
}

export interface Profile {
  bodyWeight: number | null;
}

export interface WeighIn {
  date: string;
  weight: number;
}

export interface WeightLog {
  /** The reading for the requested date, if logged. */
  today: number | null;
  /** The most recent reading before the requested date. */
  previous: WeighIn | null;
  /** Readings in the requested range, oldest first. */
  points: WeighIn[];
}

export type UserRole = 'user' | 'admin';

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  role: UserRole;
  createdAt: string;
  workoutCount: number;
  lastWorkoutDate: string | null;
  planCount: number;
  activePlanName: string | null;
}
