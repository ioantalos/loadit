import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { formatMonthDay, formatShort, parseIso, relativeDay, todayIso } from '../../core/dates';
import { formatCompact, formatDuration } from '../../core/format';
import { errorMessage } from '../../core/http';
import type { Page, WorkoutSummary } from '../../shared/validation/api.types';
import { IconComponent } from '../../shared/ui/icon.component';

interface Group {
  label: string;
  items: WorkoutSummary[];
  volume: number;
}

function weekStart(iso: string): Date {
  const d = parseIso(iso);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
}

@Component({
  selector: 'app-history-page',
  imports: [RouterLink, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './history-page.component.html',
  styleUrl: './history-page.component.scss',
})
export class HistoryPageComponent {
  private readonly http = inject(HttpClient);

  protected readonly items = signal<WorkoutSummary[]>([]);
  protected readonly cursor = signal<string | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly fmt = { compact: formatCompact, relative: relativeDay, short: formatShort, duration: formatDuration };

  protected readonly groups = computed<Group[]>(() => {
    const thisWeek = weekStart(todayIso()).getTime();
    const map = new Map<number, Group>();
    for (const w of this.items()) {
      const start = weekStart(w.date);
      const key = start.getTime();
      const weeksAgo = Math.round((thisWeek - key) / (7 * 86_400_000));
      const end = new Date(start);
      end.setDate(end.getDate() + 6);
      const label =
        weeksAgo === 0
          ? 'This week'
          : weeksAgo === 1
            ? 'Last week'
            : `${formatMonthDay(todayIso(start))} – ${formatMonthDay(todayIso(end))}`;
      const group = map.get(key) ?? { label, items: [], volume: 0 };
      group.items.push(w);
      group.volume += w.volume;
      map.set(key, group);
    }
    return [...map.values()];
  });

  constructor() {
    void this.load();
  }

  protected async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      const cursor = this.cursor();
      const page = await firstValueFrom(
        this.http.get<Page<WorkoutSummary>>('/api/workouts', { params: cursor ? { cursor } : {} }),
      );
      this.items.update((list) => [...list, ...page.items]);
      this.cursor.set(page.nextCursor);
    } catch (err) {
      this.error.set(errorMessage(err));
    } finally {
      this.loading.set(false);
    }
  }

  protected weekday(iso: string): string {
    return parseIso(iso).toLocaleDateString('en', { weekday: 'short' });
  }

  protected dayOfMonth(iso: string): number {
    return parseIso(iso).getDate();
  }
}
