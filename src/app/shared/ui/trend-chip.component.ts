import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { percentChange } from '../../core/format';

@Component({
  selector: 'app-trend-chip',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (pct(); as p) {
      <span class="chip" [class.up]="p > 0" [class.down]="p < 0">
        {{ p > 0 ? '+' : '' }}{{ p }}%
        <span class="visually-hidden">vs previous 30 days</span>
      </span>
    }
  `,
  styles: `
    .chip {
      display: inline-block;
      padding: 2px 7px;
      border-radius: 999px;
      font-size: 0.6875rem;
      font-weight: 600;
      font-variant-numeric: tabular-nums;
      background: var(--surface-2);
      color: var(--text-3);
    }
    .up {
      background: var(--up-bg);
      color: var(--up);
    }
    .down {
      background: var(--down-bg);
      color: var(--down);
    }
  `,
})
export class TrendChipComponent {
  readonly value = input.required<number>();
  readonly previous = input.required<number>();
  protected readonly pct = computed(() => {
    const p = percentChange(this.value(), this.previous());
    return p === null || p === 0 ? null : p;
  });
}
