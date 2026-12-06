import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { ChartPoint } from './line-chart.component';

@Component({
  selector: 'app-bar-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ul class="bars" [style.height.px]="height()" [attr.aria-label]="ariaLabel()">
      @for (b of bars(); track $index; let last = $last) {
        <li [class.current]="last" [attr.aria-label]="b.label + ': ' + b.text">
          <span class="bar" [style.height.%]="b.pct" [class.zero]="b.value === 0"></span>
          <span class="label" aria-hidden="true">{{ b.label }}</span>
        </li>
      }
    </ul>
  `,
  styles: `
    :host {
      display: block;
    }
    .bars {
      display: flex;
      align-items: stretch;
      gap: 6px;
      margin: 0;
      padding: 0 0 20px;
      list-style: none;
    }
    li {
      position: relative;
      flex: 1;
      display: flex;
      flex-direction: column;
      justify-content: flex-end;
    }
    .bar {
      display: block;
      min-height: 4px;
      border-radius: 6px;
      background: var(--surface-3);
      transition: height 0.4s ease;
    }
    .bar.zero {
      background: var(--surface-2);
    }
    .current .bar {
      background: var(--chart);
    }
    .label {
      position: absolute;
      left: 50%;
      bottom: -20px;
      transform: translateX(-50%);
      font-size: 0.625rem;
      color: var(--text-3);
      white-space: nowrap;
    }
  `,
})
export class BarChartComponent {
  readonly points = input.required<ChartPoint[]>();
  readonly height = input(140);
  readonly format = input<(v: number) => string>((v) => String(Math.round(v)));
  readonly ariaLabel = input('Bar chart');

  protected readonly bars = computed(() => {
    const data = this.points();
    const max = Math.max(1, ...data.map((d) => d.value));
    const fmt = this.format();
    return data.map((d) => ({ ...d, pct: (d.value / max) * 100, text: fmt(d.value) }));
  });
}
