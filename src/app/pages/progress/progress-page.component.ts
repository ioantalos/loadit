import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, linkedSignal, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { formatMonthDay, todayIso } from '../../core/dates';
import { formatCompact, formatNumber } from '../../core/format';
import { BarChartComponent } from '../../shared/charts/bar-chart.component';
import { LineChartComponent } from '../../shared/charts/line-chart.component';
import type { Exercise, ExerciseStats, StatsSummary } from '../../shared/validation/api.types';
import { SegmentedComponent, type SegmentOption } from '../../shared/ui/segmented.component';
import { StatTileComponent } from '../../shared/ui/stat-tile.component';

type Metric = 'topWeight' | 'e1rm' | 'volume';

@Component({
  selector: 'app-progress-page',
  imports: [RouterLink, LineChartComponent, BarChartComponent, SegmentedComponent, StatTileComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './progress-page.component.html',
  styleUrl: './progress-page.component.scss',
})
export class ProgressPageComponent {
  private readonly date = todayIso();
  protected readonly summary = httpResource<StatsSummary>(() => `/api/stats/summary?date=${this.date}`);
  protected readonly exercises = httpResource<Exercise[]>(() => '/api/stats/exercises');

  protected readonly selected = linkedSignal(() => this.exercises.value()?.[0]?.id ?? null);
  protected readonly detail = httpResource<ExerciseStats>(() => {
    const id = this.selected();
    return id ? `/api/stats/exercises/${id}` : undefined;
  });

  protected readonly metric = signal<Metric>('topWeight');
  protected readonly metrics: SegmentOption<Metric>[] = [
    { value: 'topWeight', label: 'Top set' },
    { value: 'e1rm', label: 'Est. 1RM' },
    { value: 'volume', label: 'Volume' },
  ];

  protected readonly fmt = { compact: formatCompact, number: formatNumber };
  protected readonly kg = (v: number) => `${formatNumber(Math.round(v * 10) / 10)} kg`;
  protected readonly kgCompact = (v: number) => `${formatCompact(v)} kg`;

  protected readonly weeklyPoints = computed(
    () =>
      this.summary.value()?.weekly.map((w) => ({ label: formatMonthDay(w.weekStart), value: w.volume })) ?? [],
  );

  protected readonly weeklyBars = computed(() => {
    const weeks = this.summary.value()?.weekly ?? [];
    return weeks.map((w, i) => ({
      label: i === weeks.length - 1 ? 'This wk' : i % 3 === 0 ? formatMonthDay(w.weekStart) : '',
      value: w.workouts,
    }));
  });

  protected readonly exercisePoints = computed(() => {
    const m = this.metric();
    return this.detail.value()?.points.map((p) => ({ label: formatMonthDay(p.date), value: p[m] })) ?? [];
  });

  protected readonly exerciseChange = computed(() => {
    const pts = this.exercisePoints();
    if (pts.length < 2) return null;
    return { first: pts[0]!.value, last: pts[pts.length - 1]!.value };
  });

  protected select(id: string): void {
    this.selected.set(id);
  }
}
