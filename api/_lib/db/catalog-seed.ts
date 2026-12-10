import type { Equipment, Muscle } from '../../../src/app/shared/validation/gym.schema.js';

export interface SeedExercise {
  name: string;
  primary: Muscle;
  secondary: Muscle[];
  equipment: Equipment;
  aliases?: string[];
  pair: boolean;
}

/** Dumbbell exercises done with a single dumbbell; every other dumbbell exercise uses a pair. */
const SINGLE_DUMBBELL = new Set(['Goblet Squat', 'Dumbbell Overhead Triceps Extension']);

const e = (name: string, primary: Muscle, secondary: Muscle[], equipment: Equipment, aliases: string[] = []): SeedExercise => ({
  name,
  primary,
  secondary,
  equipment,
  aliases,
  pair: equipment === 'dumbbell' && !SINGLE_DUMBBELL.has(name),
});

export const CATALOG_SEED: SeedExercise[] = [
  // Chest
  e('Barbell Bench Press', 'chest', ['triceps', 'front_delts'], 'barbell', ['Bench press', 'Flat bench press']),
  e('Incline Barbell Bench Press', 'chest', ['front_delts', 'triceps'], 'barbell', ['Incline bench press']),
  e('Decline Barbell Bench Press', 'chest', ['triceps', 'front_delts'], 'barbell', ['Decline bench press']),
  e('Dumbbell Bench Press', 'chest', ['triceps', 'front_delts'], 'dumbbell', ['Flat dumbbell press', 'DB bench press']),
  e('Incline Dumbbell Press', 'chest', ['front_delts', 'triceps'], 'dumbbell', ['Incline DB press']),
  e('Machine Chest Press', 'chest', ['triceps', 'front_delts'], 'machine', ['Chest press']),
  e('Smith Machine Bench Press', 'chest', ['triceps', 'front_delts'], 'machine', ['Smith bench press']),
  e('Dumbbell Fly', 'chest', ['front_delts'], 'dumbbell', ['Chest fly', 'DB fly']),
  e('Cable Fly', 'chest', ['front_delts'], 'cable', ['Cable crossover']),
  e('Pec Deck Fly', 'chest', ['front_delts'], 'machine', ['Pec deck', 'Butterfly']),
  e('Push-Up', 'chest', ['triceps', 'front_delts', 'abs'], 'bodyweight', ['Pushup', 'Press-up']),
  e('Chest Dip', 'chest', ['triceps', 'front_delts'], 'bodyweight', ['Dips', 'Dip']),
  e('Landmine Press', 'front_delts', ['chest', 'triceps'], 'barbell'),

  // Back
  e('Pull-Up', 'lats', ['biceps', 'upper_back', 'forearms'], 'bodyweight', ['Pullup', 'Pull-ups']),
  e('Chin-Up', 'lats', ['biceps', 'upper_back'], 'bodyweight', ['Chinup']),
  e('Assisted Pull-Up', 'lats', ['biceps', 'upper_back'], 'machine', ['Assisted pullup']),
  e('Lat Pulldown', 'lats', ['biceps', 'upper_back'], 'cable', ['Pulldown', 'Lat pull down']),
  e('Close-Grip Lat Pulldown', 'lats', ['biceps', 'upper_back'], 'cable', ['V-bar pulldown']),
  e('Straight-Arm Pulldown', 'lats', ['rear_delts'], 'cable', ['Straight-arm lat pushdown']),
  e('Barbell Row', 'upper_back', ['lats', 'biceps', 'lower_back'], 'barbell', ['Bent-over row', 'BB row']),
  e('Pendlay Row', 'upper_back', ['lats', 'biceps', 'lower_back'], 'barbell'),
  e('Dumbbell Row', 'lats', ['upper_back', 'biceps', 'rear_delts'], 'dumbbell', ['One-arm dumbbell row', 'DB row']),
  e('Seated Cable Row', 'upper_back', ['lats', 'biceps', 'rear_delts'], 'cable', ['Cable row']),
  e('Chest-Supported Machine Row', 'upper_back', ['lats', 'biceps', 'rear_delts'], 'machine', ['Chest supported row', 'Machine row']),
  e('T-Bar Row', 'upper_back', ['lats', 'biceps', 'lower_back'], 'barbell'),
  e('Inverted Row', 'upper_back', ['lats', 'biceps', 'rear_delts'], 'bodyweight', ['Australian pull-up']),
  e('Deadlift', 'glutes', ['hamstrings', 'lower_back', 'upper_back'], 'barbell', ['Conventional deadlift']),
  e('Rack Pull', 'lower_back', ['glutes', 'upper_back', 'forearms'], 'barbell'),
  e('Back Extension', 'lower_back', ['glutes', 'hamstrings'], 'bodyweight', ['Hyperextension']),
  e('Good Morning', 'hamstrings', ['lower_back', 'glutes'], 'barbell'),

  // Shoulders
  e('Barbell Overhead Press', 'front_delts', ['side_delts', 'triceps', 'upper_back'], 'barbell', ['Overhead press', 'OHP', 'Military press']),
  e('Dumbbell Shoulder Press', 'front_delts', ['side_delts', 'triceps'], 'dumbbell', ['Seated dumbbell press', 'DB shoulder press']),
  e('Machine Shoulder Press', 'front_delts', ['side_delts', 'triceps'], 'machine'),
  e('Arnold Press', 'front_delts', ['side_delts', 'triceps'], 'dumbbell'),
  e('Pike Push-Up', 'front_delts', ['triceps', 'upper_back'], 'bodyweight'),
  e('Dumbbell Lateral Raise', 'side_delts', ['upper_back', 'front_delts'], 'dumbbell', ['Lateral raise', 'Side raise']),
  e('Cable Lateral Raise', 'side_delts', ['upper_back'], 'cable'),
  e('Machine Lateral Raise', 'side_delts', ['upper_back'], 'machine'),
  e('Front Raise', 'front_delts', ['side_delts', 'chest'], 'dumbbell'),
  e('Rear Delt Fly', 'rear_delts', ['upper_back'], 'dumbbell', ['Reverse fly', 'Bent-over reverse fly']),
  e('Reverse Pec Deck', 'rear_delts', ['upper_back'], 'machine', ['Reverse machine fly']),
  e('Face Pull', 'rear_delts', ['upper_back', 'side_delts'], 'cable', ['Face pulls']),
  e('Upright Row', 'side_delts', ['upper_back', 'biceps'], 'barbell'),
  e('Barbell Shrug', 'upper_back', ['forearms'], 'barbell', ['Shrug']),
  e('Dumbbell Shrug', 'upper_back', ['forearms'], 'dumbbell'),

  // Biceps
  e('Barbell Curl', 'biceps', ['forearms'], 'barbell', ['Bicep curl']),
  e('EZ-Bar Curl', 'biceps', ['forearms'], 'barbell', ['EZ curl']),
  e('Dumbbell Curl', 'biceps', ['forearms'], 'dumbbell', ['DB curl']),
  e('Hammer Curl', 'biceps', ['forearms'], 'dumbbell'),
  e('Incline Dumbbell Curl', 'biceps', ['forearms'], 'dumbbell'),
  e('Preacher Curl', 'biceps', ['forearms'], 'machine', ['Scott curl']),
  e('Cable Curl', 'biceps', ['forearms'], 'cable'),
  e('Concentration Curl', 'biceps', ['forearms'], 'dumbbell'),

  // Triceps
  e('Triceps Pushdown', 'triceps', [], 'cable', ['Pushdown', 'Push down', 'Cable pushdown']),
  e('Rope Triceps Pushdown', 'triceps', [], 'cable', ['Rope pushdown']),
  e('Cable Overhead Triceps Extension', 'triceps', [], 'cable', ['Overhead triceps extension']),
  e('Dumbbell Overhead Triceps Extension', 'triceps', [], 'dumbbell'),
  e('Skull Crusher', 'triceps', [], 'barbell', ['Lying triceps extension']),
  e('Close-Grip Bench Press', 'triceps', ['chest', 'front_delts'], 'barbell'),
  e('Diamond Push-Up', 'triceps', ['chest', 'front_delts'], 'bodyweight'),
  e('Bench Dip', 'triceps', ['front_delts', 'chest'], 'bodyweight'),
  e('Triceps Kickback', 'triceps', [], 'dumbbell'),

  // Forearms & grip
  e('Wrist Curl', 'forearms', [], 'dumbbell'),
  e('Reverse Curl', 'forearms', ['biceps'], 'barbell'),
  e("Farmer's Carry", 'forearms', ['upper_back', 'abs'], 'dumbbell', ["Farmer's walk"]),

  // Quads
  e('Back Squat', 'quads', ['glutes', 'adductors', 'lower_back'], 'barbell', ['Squat', 'Barbell squat']),
  e('Front Squat', 'quads', ['glutes', 'abs', 'upper_back'], 'barbell'),
  e('Goblet Squat', 'quads', ['glutes', 'adductors'], 'dumbbell'),
  e('Hack Squat', 'quads', ['glutes'], 'machine'),
  e('Smith Machine Squat', 'quads', ['glutes'], 'machine'),
  e('Bodyweight Squat', 'quads', ['glutes'], 'bodyweight', ['Air squat']),
  e('Leg Press', 'quads', ['glutes', 'adductors'], 'machine'),
  e('Leg Extension', 'quads', [], 'machine'),
  e('Bulgarian Split Squat', 'quads', ['glutes', 'adductors'], 'dumbbell', ['Rear-foot-elevated split squat']),
  e('Split Squat', 'quads', ['glutes'], 'dumbbell', ['Front-foot-elevated split squat']),
  e('Walking Lunge', 'quads', ['glutes', 'hamstrings'], 'dumbbell', ['Lunge']),
  e('Reverse Lunge', 'glutes', ['quads', 'hamstrings'], 'dumbbell'),
  e('Step-Up', 'quads', ['glutes'], 'dumbbell'),

  // Hamstrings & glutes
  e('Romanian Deadlift', 'hamstrings', ['glutes', 'lower_back'], 'barbell', ['RDL']),
  e('Dumbbell Romanian Deadlift', 'hamstrings', ['glutes', 'lower_back'], 'dumbbell', ['DB RDL']),
  e('Stiff-Leg Deadlift', 'hamstrings', ['glutes', 'lower_back'], 'barbell'),
  e('Lying Leg Curl', 'hamstrings', ['calves'], 'machine', ['Leg curl']),
  e('Seated Leg Curl', 'hamstrings', ['calves'], 'machine'),
  e('Nordic Curl', 'hamstrings', [], 'bodyweight', ['Nordic hamstring curl']),
  e('Hip Thrust', 'glutes', ['hamstrings', 'quads'], 'barbell', ['Barbell hip thrust']),
  e('Glute Bridge', 'glutes', ['hamstrings'], 'bodyweight'),
  e('Cable Glute Kickback', 'glutes', ['hamstrings'], 'cable', ['Glute kickback']),
  e('Hip Abduction Machine', 'glutes', [], 'machine', ['Abductor machine']),
  e('Hip Adduction Machine', 'adductors', [], 'machine', ['Adductor machine']),
  e('Sumo Deadlift', 'glutes', ['adductors', 'quads', 'hamstrings'], 'barbell'),
  e('Kettlebell Swing', 'glutes', ['hamstrings', 'lower_back'], 'kettlebell'),

  // Calves
  e('Standing Calf Raise', 'calves', [], 'machine', ['Calf raise']),
  e('Seated Calf Raise', 'calves', [], 'machine'),
  e('Leg Press Calf Raise', 'calves', [], 'machine'),

  // Core
  e('Plank', 'abs', ['obliques'], 'bodyweight'),
  e('Side Plank', 'obliques', ['abs'], 'bodyweight'),
  e('Crunch', 'abs', [], 'bodyweight'),
  e('Cable Crunch', 'abs', ['obliques'], 'cable'),
  e('Hanging Leg Raise', 'abs', ['obliques', 'forearms'], 'bodyweight'),
  e('Lying Leg Raise', 'abs', [], 'bodyweight'),
  e('Ab Wheel Rollout', 'abs', ['lats', 'obliques'], 'other', ['Ab rollout']),
  e('Russian Twist', 'obliques', ['abs'], 'bodyweight'),
  e('Pallof Press', 'obliques', ['abs'], 'cable'),
  e('Dead Bug', 'abs', [], 'bodyweight'),
  e('Mountain Climber', 'abs', ['quads', 'front_delts'], 'bodyweight'),

  // General & full body
  e('Burpee', 'quads', ['chest', 'front_delts', 'abs'], 'bodyweight'),
  e('Thruster', 'quads', ['front_delts', 'glutes', 'triceps'], 'barbell'),
  e('Power Clean', 'glutes', ['hamstrings', 'upper_back', 'quads'], 'barbell'),
  e('Box Jump', 'quads', ['glutes', 'calves'], 'bodyweight'),
  e('Sled Push', 'quads', ['glutes', 'calves'], 'other'),
  e('Resistance Band Pull-Apart', 'rear_delts', ['upper_back'], 'band', ['Band pull-apart']),
];
