import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { formatLong, formatWeekday, relativeDay, todayIso } from '../../core/dates';
import { formatCompact, formatLoad, formatNumber, formatSet } from '../../core/format';
import { errorMessage } from '../../core/http';
import { DotHeatmapComponent } from '../../shared/charts/dot-heatmap.component';
import type { StatsSummary, Today, TodayExercise } from '../../shared/validation/api.types';
import { IconComponent } from '../../shared/ui/icon.component';
import { StatTileComponent } from '../../shared/ui/stat-tile.component';
import { WeighInComponent } from '../../shared/ui/weigh-in.component';

@Component({
  selector: 'app-today-page',
  imports: [RouterLink, IconComponent, StatTileComponent, DotHeatmapComponent, WeighInComponent],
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
  protected readonly missedBusy = signal<'move' | 'skip' | 'log' | null>(null);
  protected readonly error = signal<string | null>(null);

  protected readonly missed = computed(() => {
    const t = this.today.value();
    return t && t.kind !== 'no-plan' ? t.missed : null;
  });

  protected readonly missedWhen = computed(() => {
    const m = this.missed();
    if (!m) return '';
    return relativeDay(m.date, this.date) === 'Yesterday' ? 'yesterday' : `on ${formatWeekday(m.date)}`;
  });

  /** "Legs moves to tomorrow, Pull to Thursday." */
  protected readonly shiftText = computed(() => {
    const shift = this.missed()?.shift ?? [];
    if (!shift.length) return '';
    const when = (iso: string) => {
      const label = relativeDay(iso, this.date);
      return label === 'Tomorrow' ? 'tomorrow' : formatWeekday(iso);
    };
    const parts = shift.map((s, i) => (i === 0 ? `${s.dayName} moves to ${when(s.date)}` : `${s.dayName} to ${when(s.date)}`));
    return `${parts.join(', ')}.`;
  });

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

  /** "Superset" / "Circuit" on the first exercise of each group, keyed by index. */
  protected readonly groups = computed(() => {
    const list = this.training()?.exercises ?? [];
    const labels = new Map<number, string>();
    for (let i = 0; i < list.length; i++) {
      if (!list[i]?.linkedToNext || list[i - 1]?.linkedToNext) continue;
      let size = 1;
      while (list[i + size - 1]?.linkedToNext && i + size < list.length) size++;
      labels.set(i, size === 2 ? 'Superset' : 'Circuit');
    }
    return labels;
  });

  protected lastSummary(e: TodayExercise): string {
    const sets = e.last?.sets ?? [];
    return sets
      .filter((s) => s.drop === 0)
      .map((s) => {
        const drops = sets.filter((d) => d.setNumber === s.setNumber && d.drop > 0);
        return formatSet(s.reps, s.weight, e.bodyweight) + drops.map((d) => ` ↳ ${formatSet(d.reps, d.weight, e.bodyweight)}`).join('');
      })
      .join(' · ');
  }

  protected async moveMissed(): Promise<void> {
    const m = this.missed();
    if (!m) return;
    this.missedBusy.set('move');
    this.error.set(null);
    try {
      const workout = await this.api.moveMissedWorkout({ planDayId: m.planDayId, missedDate: m.date, date: this.date });
      await this.router.navigate(['/workout', workout.id]);
    } catch (err) {
      this.error.set(errorMessage(err));
      this.missedBusy.set(null);
    }
  }

  protected async logMissed(): Promise<void> {
    const m = this.missed();
    if (!m) return;
    this.missedBusy.set('log');
    this.error.set(null);
    try {
      const id = m.workout?.id ?? (await this.api.startWorkout({ planDayId: m.planDayId, date: m.date })).id;
      await this.router.navigate(['/workout', id]);
    } catch (err) {
      this.error.set(errorMessage(err));
      this.missedBusy.set(null);
    }
  }

  protected async skipMissed(): Promise<void> {
    const m = this.missed();
    if (!m) return;
    this.missedBusy.set('skip');
    this.error.set(null);
    try {
      await this.api.skipMissedWorkout({ planDayId: m.planDayId, missedDate: m.date, date: this.date });
      this.today.reload();
    } catch (err) {
      this.error.set(errorMessage(err));
    } finally {
      this.missedBusy.set(null);
    }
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
