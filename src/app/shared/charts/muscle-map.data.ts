import type { Muscle } from '../validation/gym.schema';

// Two 120×250 figures, front and back. Shapes are drawn for the figure's left half
// (x ≤ 60) and mirrored, so both sides always match.
export type View = 'front' | 'back';

export interface MuscleShape {
  muscle: Muscle;
  view: View;
  d: string;
}

export const FIGURE_WIDTH = 120;
export const FIGURE_HEIGHT = 250;

/** Non-muscle parts (head, hands, knees, feet, joints) drawn underneath in a neutral tone. */
export const BODY: Record<View, string[]> = {
  front: [
    'M60,4 C51,4 47,11 47,19 C47,27 52,32 60,32 Z',
    'M54,29 L60,30 L60,40 L52,38 Z',
    'M24,92 Q21,96 22,100 L30,99 Q31,95 30,92 Z',
    'M21,131 Q16,138 18,146 Q21,150 25,147 Q27,140 26,132 Z',
    'M45,110 Q52,113 60,116 L60,122 Q52,118 44,116 Z',
    'M45,170 Q44,177 47,182 L56,182 Q58,176 57,170 Z',
    'M47,234 Q44,240 46,244 L58,244 Q59,239 56,234 Z',
    'M50,182 L57,182 Q58,200 56,218 Q55,228 55,234 L51,234 Q52,210 50,182 Z',
  ],
  back: [
    'M60,4 C51,4 47,11 47,19 C47,27 52,32 60,32 Z',
    'M54,29 L60,30 L60,36 L53,35 Z',
    'M24,92 Q21,96 22,100 L30,99 Q31,95 30,92 Z',
    'M21,131 Q16,138 18,146 Q21,150 25,147 Q27,140 26,132 Z',
    'M45,170 Q44,177 47,182 L56,182 Q58,176 57,170 Z',
    'M47,234 Q44,240 46,244 L58,244 Q59,239 56,234 Z',
    'M49,218 L55,218 L55,234 L50,234 Z',
  ],
};

export const MUSCLE_SHAPES: MuscleShape[] = [
  // Front
  { muscle: 'upper_back', view: 'front', d: 'M54,33 Q48,36 41,39 L54,40 Q57,37 54,33 Z' },
  { muscle: 'side_delts', view: 'front', d: 'M38,39 Q28,40 26,52 L27,61 Q29,52 32,47 Q34,42 38,39 Z' },
  { muscle: 'front_delts', view: 'front', d: 'M39,39 Q34,43 32,48 Q29,54 28,62 Q37,58 42,51 Q45,45 43,40 Z' },
  { muscle: 'chest', view: 'front', d: 'M59,41 L45,41 Q42,47 43,55 Q46,64 54,66 Q57,66 59,64 Z' },
  { muscle: 'biceps', view: 'front', d: 'M33,59 Q38,67 36,80 Q34,89 30,92 Q25,90 24,81 Q24,69 28,62 Z' },
  { muscle: 'forearms', view: 'front', d: 'M30,100 Q34,106 32,116 Q29,126 25,131 L20,130 Q19,119 21,108 Q22,102 23,100 Z' },
  { muscle: 'abs', view: 'front', d: 'M59,67 L52,67 Q51,82 52,98 Q55,108 59,111 Z' },
  { muscle: 'obliques', view: 'front', d: 'M51,67 Q46,66 44,71 Q42,86 45,99 Q48,106 51,108 Q50,90 51,67 Z' },
  { muscle: 'quads', view: 'front', d: 'M44,117 Q40,130 41,147 Q42,162 46,170 L56,170 Q57,158 55,146 Q53,132 55,121 Q50,118 44,117 Z' },
  { muscle: 'adductors', view: 'front', d: 'M56,122 Q60,123 59,132 Q58,144 56,152 Q54,138 54,128 Z' },
  { muscle: 'calves', view: 'front', d: 'M47,182 Q43,196 44,212 Q46,226 49,234 L51,234 Q50,212 50,196 Q50,188 49,182 Z' },

  // Back
  { muscle: 'upper_back', view: 'back', d: 'M59,30 L53,33 Q45,36 40,40 Q48,44 53,55 L59,72 Z' },
  { muscle: 'side_delts', view: 'back', d: 'M38,39 Q28,40 26,52 L27,61 Q29,52 32,47 Q34,42 38,39 Z' },
  { muscle: 'rear_delts', view: 'back', d: 'M39,40 Q34,43 32,48 Q29,54 28,62 Q37,57 42,50 Q43,45 41,41 Z' },
  { muscle: 'triceps', view: 'back', d: 'M33,59 Q37,67 36,79 Q34,89 30,92 Q25,90 24,81 Q24,69 28,62 Z' },
  { muscle: 'forearms', view: 'back', d: 'M30,100 Q34,106 32,116 Q29,126 25,131 L20,130 Q19,119 21,108 Q22,102 23,100 Z' },
  { muscle: 'lats', view: 'back', d: 'M52,57 Q47,50 43,51 Q41,61 43,73 Q46,86 52,95 Q55,84 57,76 L58,72 Z' },
  { muscle: 'lower_back', view: 'back', d: 'M59,75 Q56,85 54,96 Q53,104 55,110 L59,110 Z' },
  { muscle: 'glutes', view: 'back', d: 'M59,111 L53,110 Q45,111 43,121 Q43,132 50,137 Q56,138 59,135 Z' },
  { muscle: 'hamstrings', view: 'back', d: 'M44,137 Q41,150 43,163 Q45,169 48,170 L55,170 Q56,156 55,141 Q49,141 44,137 Z' },
  { muscle: 'adductors', view: 'back', d: 'M56,139 Q59,141 59,149 Q58,157 56,161 Z' },
  { muscle: 'calves', view: 'back', d: 'M46,182 Q41,193 42,206 Q45,216 50,219 Q56,215 56,201 Q56,188 53,182 Z' },
];

/** Thin separations drawn over muscles, e.g. the rows of the abs. */
export const DETAIL_LINES: Record<View, string[]> = {
  front: ['M52,77 L60,77', 'M52,87 L60,87', 'M52.5,97 L60,97'],
  back: [],
};

/** Which figure shows a muscle best, for compact single-view maps. */
export const PRIMARY_VIEW: Record<Muscle, View> = {
  chest: 'front',
  lats: 'back',
  upper_back: 'back',
  front_delts: 'front',
  side_delts: 'front',
  rear_delts: 'back',
  biceps: 'front',
  triceps: 'back',
  forearms: 'front',
  abs: 'front',
  obliques: 'front',
  lower_back: 'back',
  glutes: 'back',
  quads: 'front',
  hamstrings: 'back',
  adductors: 'front',
  calves: 'back',
};
