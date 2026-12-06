import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { IconComponent, type IconName } from './icon.component';
import { TrendChipComponent } from './trend-chip.component';

@Component({
  selector: 'app-stat-tile',
  imports: [IconComponent, TrendChipComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="top">
      <app-icon [name]="icon()" [size]="16" />
      @if (previous() !== null) {
        <app-trend-chip [value]="rawValue()" [previous]="previous()!" />
      }
    </div>
    <p class="value">{{ value() }}</p>
    <p class="label">{{ label() }}</p>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: 2px;
      min-width: 0;
      padding: 14px;
      border: 1px solid var(--border);
      border-radius: 20px;
      background: var(--surface);
      box-shadow: var(--shadow);
    }
    .top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 4px;
      margin-bottom: 10px;
      color: var(--text-3);
    }
    .value {
      font-size: clamp(1.25rem, 5.5vw, 1.625rem);
      font-weight: 700;
      letter-spacing: -0.03em;
      font-variant-numeric: tabular-nums;
      line-height: 1.1;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .label {
      font-size: 0.75rem;
      color: var(--text-3);
    }
  `,
})
export class StatTileComponent {
  readonly icon = input.required<IconName>();
  readonly value = input.required<string>();
  readonly rawValue = input(0);
  readonly previous = input<number | null>(null);
  readonly label = input.required<string>();
}
