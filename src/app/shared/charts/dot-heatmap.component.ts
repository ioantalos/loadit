import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { formatShort, parseIso } from '../../core/dates';

interface Cell {
  date: string;
  trained: boolean;
  today: boolean;
}

const month = new Intl.DateTimeFormat('en', { month: 'short' });

@Component({
  selector: 'app-dot-heatmap',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="months" aria-hidden="true" [style.grid-template-columns]="'repeat(' + weeks().length + ', 1fr)'">
      @for (m of months(); track m.col) {
        <span [style.grid-column]="m.col + 1">{{ m.label }}</span>
      }
    </div>
    <div class="grid" role="img" [attr.aria-label]="summary()"
      [style.grid-template-columns]="'repeat(' + weeks().length + ', 1fr)'">
      @for (week of weeks(); track $index) {
        <div class="week">
          @for (cell of week; track $index) {
            @if (cell) {
              <span class="dot" [class.on]="cell.trained" [class.today]="cell.today" [title]="title(cell)"></span>
            } @else {
              <span class="dot blank"></span>
            }
          }
        </div>
      }
    </div>
  `,
  styles: `
    :host {
      display: block;
    }
    .months {
      display: grid;
      margin-bottom: 8px;
      font-size: 0.6875rem;
      color: var(--text-3);
    }
    .grid {
      display: grid;
      gap: 4px;
    }
    .week {
      display: grid;
      grid-template-rows: repeat(7, 1fr);
      gap: 4px;
      justify-items: center;
    }
    .dot {
      width: 100%;
      max-width: 14px;
      aspect-ratio: 1;
      border-radius: 50%;
      background: var(--dot);
    }
    .dot.on {
      background: var(--dot-on);
    }
    :host-context([data-theme='dark']) .dot.on {
      box-shadow: 0 0 8px rgba(255, 255, 255, 0.45);
    }
    .dot.today {
      outline: 1.5px solid var(--text);
      outline-offset: 1.5px;
    }
    .dot.blank {
      visibility: hidden;
    }
  `,
})
export class DotHeatmapComponent {
  readonly days = input.required<{ date: string; trained: boolean }[]>();
  readonly today = input.required<string>();

  protected readonly weeks = computed(() => {
    const days = this.days();
    if (days.length === 0) return [];
    const first = parseIso(days[0]!.date);
    const lead = (first.getDay() + 6) % 7;
    const cells: (Cell | null)[] = [
      ...Array.from({ length: lead }, () => null),
      ...days.map((d) => ({ ...d, today: d.date === this.today() })),
    ];
    const weeks: (Cell | null)[][] = [];
    for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
    return weeks;
  });

  protected readonly months = computed(() => {
    const out: { col: number; label: string }[] = [];
    let last = -1;
    this.weeks().forEach((week, col) => {
      const cell = week.find((c) => c !== null);
      if (!cell) return;
      const m = parseIso(cell.date).getMonth();
      if (m !== last) {
        if (out.length === 0 || col - out[out.length - 1]!.col >= 3) out.push({ col, label: month.format(parseIso(cell.date)) });
        last = m;
      }
    });
    return out;
  });

  protected readonly summary = computed(() => {
    const trained = this.days().filter((d) => d.trained).length;
    return `${trained} training days in the last ${this.days().length} days`;
  });

  protected title(cell: Cell): string {
    return `${formatShort(cell.date)}${cell.trained ? ' · trained' : ''}`;
  }
}
