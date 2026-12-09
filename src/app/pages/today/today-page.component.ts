import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { formatLong, relativeDay, todayIso } from '../../core/dates';
import { formatCompact, formatLoad, formatNumber, formatSet } from '../../core/format';
import { errorMessage } from '../../core/http';
import { DotHeatmapComponent } from '../../shared/charts/dot-heatmap.component';
import type { StatsSummary, Today, TodayExercise } from '../../shared/validation/api.types';
import { IconComponent } from '../../shared/ui/icon.component';
import { StatTileComponent } from '../../shared/ui/stat-tile.component';

@Component({
  selector: 'app-today-page',
  imports: [RouterLink, IconComponent, StatTileComponent, DotHeatmapComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './today-page.component.html',
  styleUrl: './today-page.component.scss',
})
export class TodayPageComponent {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  protected readonly auth = inject(AuthService);

  protected readonly date = todayIso();
  protected readonly dateLabel = formatLong(this.date);
  protected readonly today = httpResource<Today>(() => `/api/today?date=${this.date}`);
  protected readonly stats = httpResource<StatsSummary>(() => `/api/stats/summary?date=${this.date}`);
  protected readonly starting = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly training = computed(() => {
    const t = this.today.value();
    return t?.kind === 'training' ? t : null;
  });

  protected readonly totalSets = computed(
    () => this.training()?.exercises.reduce((n, e) => (e.optional ? n : n + e.targetSets), 0) ?? 0,
  );
  protected readonly counts = computed(() => {
    const list = this.training()?.exercises ?? [];
    const optional = list.filter((e) => e.optional).length;
    return { required: list.length - optional, optional };
  });

  protected readonly greeting = computed(() => {
    const h = new Date().getHours();
    const part = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
    const name = this.auth.firstName();
    return name ? `${part}, ${name}` : part;
  });

  protected readonly fmt = { compact: formatCompact, number: formatNumber, load: formatLoad, relative: relativeDay };

  protected lastSummary(e: TodayExercise): string {
    return e.last?.sets.map((s) => formatSet(s.reps, s.weight, e.bodyweight)).join(' · ') ?? '';
  }

  protected async start(): Promise<void> {
    const t = this.training();
    if (!t) return;
    if (t.workout) {
      await this.router.navigate(['/workout', t.workout.id]);
      return;
    }
    this.starting.set(true);
    this.error.set(null);
    try {
      const workout = await this.api.startWorkout({ planDayId: t.day.id, date: this.date });
      await this.router.navigate(['/workout', workout.id]);
    } catch (err) {
      this.error.set(errorMessage(err));
      this.starting.set(false);
    }
  }
}
