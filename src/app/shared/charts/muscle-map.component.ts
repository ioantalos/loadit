import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { MUSCLE_LABELS, type Muscle } from '../validation/gym.schema';
import {
  BODY,
  DETAIL_LINES,
  FIGURE_HEIGHT,
  FIGURE_WIDTH,
  MUSCLE_SHAPES,
  PRIMARY_VIEW,
  type MuscleShape,
  type View,
} from './muscle-map.data';

const GAP = 16;

@Component({
  selector: 'app-muscle-map',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { role: 'img', '[attr.aria-label]': 'label()' },
  template: `
    <svg [attr.viewBox]="viewBox()" aria-hidden="true" focusable="false">
      @for (figure of figures(); track figure.view) {
        <g [attr.transform]="'translate(' + figure.x + ',0)'">
          @for (d of body[figure.view]; track $index) {
            <path class="body" [attr.d]="d" />
            <path class="body" [attr.d]="d" [attr.transform]="mirror" />
          }
          @for (shape of figure.shapes; track $index) {
            <path [class]="tone(shape)" [attr.d]="shape.d" />
            <path [class]="tone(shape)" [attr.d]="shape.d" [attr.transform]="mirror" />
          }
          @for (d of lines[figure.view]; track $index) {
            <path class="line" [attr.d]="d" />
            <path class="line" [attr.d]="d" [attr.transform]="mirror" />
          }
        </g>
      }
    </svg>
  `,
  styles: `
    :host {
      display: block;
    }
    svg {
      display: block;
      width: 100%;
      height: 100%;
    }
    .body {
      fill: var(--muscle-body);
    }
    .muscle {
      fill: var(--muscle-idle);
      stroke: var(--muscle-gap);
      stroke-width: 0.8;
      stroke-linejoin: round;
      transition: fill 0.2s ease;
    }
    .muscle.secondary {
      fill: var(--muscle-secondary);
    }
    .muscle.primary {
      fill: var(--muscle-primary);
    }
    .line {
      fill: none;
      stroke: var(--muscle-gap);
      stroke-width: 0.8;
    }
  `,
})
export class MuscleMapComponent {
  readonly primary = input<Muscle | null>(null);
  readonly secondary = input<readonly Muscle[]>([]);
  /** `auto` shows only the figure where the primary muscle is visible. */
  readonly view = input<View | 'both' | 'auto'>('both');

  protected readonly body = BODY;
  protected readonly lines = DETAIL_LINES;
  protected readonly mirror = `matrix(-1 0 0 1 ${FIGURE_WIDTH} 0)`;

  private readonly views = computed<View[]>(() => {
    const view = this.view();
    if (view === 'both') return ['front', 'back'];
    if (view === 'auto') return [PRIMARY_VIEW[this.primary() ?? 'chest']];
    return [view];
  });

  protected readonly figures = computed(() =>
    this.views().map((view, i) => ({
      view,
      x: i * (FIGURE_WIDTH + GAP),
      shapes: MUSCLE_SHAPES.filter((s) => s.view === view),
    })),
  );

  protected readonly viewBox = computed(() => {
    const n = this.views().length;
    return `0 0 ${n * FIGURE_WIDTH + (n - 1) * GAP} ${FIGURE_HEIGHT}`;
  });

  protected readonly label = computed(() => {
    const primary = this.primary();
    if (!primary) return 'Muscle map';
    const secondary = this.secondary().map((m) => MUSCLE_LABELS[m]);
    return `Primary muscle: ${MUSCLE_LABELS[primary]}.${secondary.length ? ` Secondary: ${secondary.join(', ')}.` : ''}`;
  });

  protected tone(shape: MuscleShape): string {
    if (shape.muscle === this.primary()) return 'muscle primary';
    return this.secondary().includes(shape.muscle) ? 'muscle secondary' : 'muscle';
  }
}
