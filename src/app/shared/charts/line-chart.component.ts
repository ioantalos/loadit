import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';

export interface ChartPoint {
  label: string;
  value: number;
}

const W = 600;
const PAD_Y = 0.12;

function monotonePath(pts: [number, number][]): string {
  if (pts.length < 2) return '';
  const n = pts.length;
  const dx: number[] = [];
  const slope: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    const [x0, y0] = pts[i]!;
    const [x1, y1] = pts[i + 1]!;
    dx.push(x1 - x0);
    slope.push((y1 - y0) / (x1 - x0 || 1));
  }
  const tangent = pts.map((_, i) => {
    if (i === 0) return slope[0]!;
    if (i === n - 1) return slope[n - 2]!;
    const a = slope[i - 1]!;
    const b = slope[i]!;
    return a * b <= 0 ? 0 : (a + b) / 2;
  });
  let d = `M${pts[0]![0]},${pts[0]![1]}`;
  for (let i = 0; i < n - 1; i++) {
    const [x0, y0] = pts[i]!;
    const [x1, y1] = pts[i + 1]!;
    const h = dx[i]! / 3;
    d += ` C${x0 + h},${y0 + tangent[i]! * h} ${x1 - h},${y1 - tangent[i + 1]! * h} ${x1},${y1}`;
  }
  return d;
}

@Component({
  selector: 'app-line-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="plot" [style.height.px]="height()" (pointerleave)="hover.set(null)">
      <svg [attr.viewBox]="'0 0 ' + W + ' ' + height()" preserveAspectRatio="none" role="img"
        [attr.aria-label]="ariaLabel()">
        @for (y of grid(); track $index) {
          <line x1="0" [attr.x2]="W" [attr.y1]="y" [attr.y2]="y" class="grid" vector-effect="non-scaling-stroke" />
        }
        @if (geometry(); as g) {
          <path [attr.d]="g.area" class="area" />
          <path [attr.d]="g.line" class="line" vector-effect="non-scaling-stroke" />
        }
      </svg>
      @if (geometry(); as g) {
        @for (p of g.points; track $index) {
          <button type="button" class="hit" [style.left.%]="p.xPct" [style.width.%]="g.hitWidth"
            [attr.aria-label]="p.label + ': ' + p.text" (pointerenter)="hover.set($index)" (focus)="hover.set($index)"
            (blur)="hover.set(null)"></button>
        }
        @if (active(); as a) {
          <span class="dot" [style.left.%]="a.xPct" [style.top.%]="a.yPct"></span>
          <span class="tip" [style.left.%]="a.xPct" [class.flip]="a.xPct > 70">
            <strong>{{ a.text }}</strong>
            <span>{{ a.label }}</span>
          </span>
        } @else {
          <span class="dot" [style.left.%]="g.last.xPct" [style.top.%]="g.last.yPct"></span>
        }
        <span class="max">{{ g.maxText }}</span>
        <span class="min">{{ g.minText }}</span>
      }
    </div>
    @if (geometry(); as g) {
      <div class="axis">
        <span>{{ g.points[0]?.label }}</span>
        <span>{{ g.last.label }}</span>
      </div>
    }
  `,
  styleUrl: './line-chart.component.scss',
})
export class LineChartComponent {
  protected readonly W = W;
  readonly points = input.required<ChartPoint[]>();
  readonly height = input(180);
  readonly format = input<(v: number) => string>((v) => String(Math.round(v)));
  readonly ariaLabel = input('Line chart');

  protected readonly hover = signal<number | null>(null);

  protected readonly grid = computed(() => {
    const h = this.height();
    return [0.25, 0.5, 0.75].map((f) => h * f);
  });

  protected readonly geometry = computed(() => {
    const data = this.points();
    if (data.length === 0) return null;
    const h = this.height();
    const values = data.map((d) => d.value);
    let min = Math.min(...values);
    let max = Math.max(...values);
    if (min === max) {
      min -= 1;
      max += 1;
    }
    const span = max - min;
    const lo = min - span * PAD_Y;
    const hi = max + span * PAD_Y;
    const xAt = (i: number) => (data.length === 1 ? W / 2 : (i / (data.length - 1)) * W);
    const yAt = (v: number) => h - ((v - lo) / (hi - lo)) * h;
    const pts: [number, number][] = data.map((d, i) => [xAt(i), yAt(d.value)]);
    const line = data.length === 1 ? `M0,${pts[0]![1]} L${W},${pts[0]![1]}` : monotonePath(pts);
    const fmt = this.format();
    const points = data.map((d, i) => ({
      label: d.label,
      text: fmt(d.value),
      xPct: (pts[i]![0] / W) * 100,
      yPct: (pts[i]![1] / h) * 100,
    }));
    return {
      line,
      area: `${line} L${W},${h} L0,${h} Z`,
      points,
      last: points[points.length - 1]!,
      hitWidth: 100 / Math.max(1, data.length),
      maxText: fmt(max),
      minText: fmt(min),
    };
  });

  protected readonly active = computed(() => {
    const i = this.hover();
    return i === null ? null : (this.geometry()?.points[i] ?? null);
  });
}
