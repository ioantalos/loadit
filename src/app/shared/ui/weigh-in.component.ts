import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import * as z from 'zod/mini';
import { ApiService } from '../../core/api.service';
import { daysBetween, formatMonthDay, todayIso } from '../../core/dates';
import { formatNumber } from '../../core/format';
import { errorMessage } from '../../core/http';
import { LineChartComponent } from '../charts/line-chart.component';
import type { WeightLog } from '../validation/api.types';
import { weighInInput } from '../validation/gym.schema';
import { SegmentedComponent, type SegmentOption } from './segmented.component';

type Range = '30' | '90' | '365';

const skipKey = (date: string) => `loadit.weigh-in.skip.${date}`;

/**
 * Today's weigh-in. As a prompt (Today page) it asks once per day and can be put off until tomorrow;
 * with `chart` (Progress page) it also shows the trend.
 */
@Component({
  selector: 'app-weigh-in',
  imports: [RouterLink, LineChartComponent, SegmentedComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (visible()) {
      <section class="card weigh" [class.prompt]="!chart()" aria-labelledby="weigh-title">
        @if (log.value(); as l) {
          <div class="head">
            <div>
              <p class="eyebrow" id="weigh-title">Body weight</p>
              @if (l.today !== null && !editing()) {
                <p class="value">{{ kg(l.today) }}</p>
                @if (change(); as c) {
                  <p class="muted delta">{{ c }}</p>
                }
              } @else {
                <h2>{{ chart() ? 'Log today’s weight' : 'Weighed yourself this morning?' }}</h2>
              }
            </div>
            @if (l.today !== null && !editing()) {
              <div class="actions">
                <button type="button" class="btn ghost small" (click)="edit()">Edit</button>
                @if (!chart()) {
                  <a class="btn ghost small" routerLink="/progress" fragment="weight">Trend</a>
                }
              </div>
            }
          </div>

          @if (l.today === null || editing()) {
            <form class="log" (submit)="$event.preventDefault(); save(field.value)">
              <label class="visually-hidden" for="weigh-input">Body weight in kg</label>
              <input #field id="weigh-input" class="input" type="number" inputmode="decimal" min="20" max="400" step="0.1"
                [value]="l.today ?? ''" [placeholder]="l.previous ? formatNumber(l.previous.weight) : 'kg'"
                [attr.aria-invalid]="error() ? true : null" aria-describedby="weigh-status" />
              <span class="unit" aria-hidden="true">kg</span>
              <button type="submit" class="btn primary" [disabled]="saving()">{{ saving() ? 'Saving…' : 'Log' }}</button>
              @if (editing()) {
                <button type="button" class="btn ghost" (click)="editing.set(false)">Cancel</button>
              } @else if (!chart()) {
                <button type="button" class="btn ghost" (click)="skip()">Not today</button>
              }
            </form>
            <p id="weigh-status" class="status" aria-live="polite">
              @if (error(); as message) {
                <span class="form-error">{{ message }}</span>
              } @else if (l.previous && !editing()) {
                <span class="muted">Last: {{ kg(l.previous.weight) }} on {{ monthDay(l.previous.date) }}</span>
              }
            </p>
          }

          @if (chart()) {
            <app-segmented [options]="ranges" [(value)]="range" label="Range" />
            @if (points().length > 1) {
              <app-line-chart [points]="points()" [height]="160" [format]="kg"
                [ariaLabel]="'Body weight over the last ' + range() + ' days'" />
              <p class="muted summary">{{ summary() }}</p>
            } @else {
              <p class="muted">Log your weight on a few mornings and the trend shows up here. Skipped days are fine.</p>
            }
          }
        } @else if (log.isLoading()) {
          <div class="skeleton" [style.height.px]="chart() ? 260 : 96"></div>
        }
      </section>
    }
  `,
  styles: `
    .weigh {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .weigh.prompt {
      padding-block: 20px;
    }
    .head {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 12px;
    }
    h2 {
      margin-top: 4px;
      font-size: 1.25rem;
      letter-spacing: -0.02em;
    }
    .value {
      margin-top: 4px;
      font-size: 2rem;
      font-weight: 700;
      letter-spacing: -0.04em;
      font-variant-numeric: tabular-nums;
      line-height: 1.1;
    }
    .delta,
    .summary,
    .status {
      font-size: 0.875rem;
    }
    .actions {
      display: flex;
      gap: 4px;
    }
    .log {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
    }
    .log .input {
      flex: 1 1 96px;
      max-width: 140px;
      font-variant-numeric: tabular-nums;
    }
    .unit {
      margin-left: -2px;
      color: var(--text-3);
    }
    .status:empty {
      display: none;
    }
  `,
})
export class WeighInComponent {
  private readonly api = inject(ApiService);

  /** Show the trend chart and range picker (Progress page). */
  readonly chart = input(false);

  protected readonly date = todayIso();
  protected readonly ranges: SegmentOption<Range>[] = [
    { value: '30', label: '30 days' },
    { value: '90', label: '90 days' },
    { value: '365', label: '1 year' },
  ];
  protected readonly range = signal<Range>('90');
  protected readonly log = httpResource<WeightLog>(
    () => `/api/weights?date=${this.date}&days=${this.chart() ? this.range() : 7}`,
  );
  protected readonly editing = signal(false);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);
  private readonly skipped = signal(localStorage.getItem(skipKey(this.date)) === '1');

  protected readonly formatNumber = formatNumber;
  protected readonly monthDay = formatMonthDay;
  protected readonly kg = (v: number) => `${formatNumber(Math.round(v * 10) / 10)} kg`;

  protected readonly visible = computed(() => this.chart() || !this.skipped() || this.log.value()?.today != null);

  /** "−0.6 kg since Mon 7 Dec". */
  protected readonly change = computed(() => {
    const l = this.log.value();
    if (!l || l.today === null || !l.previous) return null;
    const diff = Math.round((l.today - l.previous.weight) * 10) / 10;
    const when = daysBetween(l.previous.date, this.date) === 1 ? 'yesterday' : `since ${formatMonthDay(l.previous.date)}`;
    if (diff === 0) return `Same as ${when === 'yesterday' ? 'yesterday' : formatMonthDay(l.previous.date)}`;
    return `${diff > 0 ? '+' : '−'}${formatNumber(Math.abs(diff))} kg ${when}`;
  });

  protected readonly points = computed(
    () => this.log.value()?.points.map((p) => ({ label: formatMonthDay(p.date), value: p.weight })) ?? [],
  );

  /** "−1.8 kg over 90 days · low 79.6 · high 82.4". */
  protected readonly summary = computed(() => {
    const pts = this.log.value()?.points ?? [];
    if (pts.length < 2) return '';
    const values = pts.map((p) => p.weight);
    const diff = Math.round((values[values.length - 1]! - values[0]!) * 10) / 10;
    const trend = diff === 0 ? 'No change' : `${diff > 0 ? '+' : '−'}${formatNumber(Math.abs(diff))} kg`;
    const days = daysBetween(pts[0]!.date, pts[pts.length - 1]!.date);
    return `${trend} over ${days} ${days === 1 ? 'day' : 'days'} · low ${this.kg(Math.min(...values))} · high ${this.kg(Math.max(...values))}`;
  });

  protected edit(): void {
    this.error.set(null);
    this.editing.set(true);
  }

  protected skip(): void {
    localStorage.setItem(skipKey(this.date), '1');
    this.skipped.set(true);
  }

  protected async save(raw: string): Promise<void> {
    const result = z.safeParse(weighInInput, { date: this.date, weight: raw.trim() === '' ? NaN : Number(raw) });
    if (!result.success) {
      this.error.set(result.error.issues[0]?.message ?? 'Enter your body weight in kg.');
      return;
    }
    this.saving.set(true);
    this.error.set(null);
    try {
      await this.api.logWeight(result.data);
      this.editing.set(false);
      this.log.reload();
    } catch (err) {
      this.error.set(errorMessage(err));
    } finally {
      this.saving.set(false);
    }
  }
}
