import { httpResource } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { formatLong, relativeDay } from '../../core/dates';
import { formatCompact, formatNumber } from '../../core/format';
import { errorMessage } from '../../core/http';
import type { WorkoutDetail, WorkoutExercise } from '../../shared/validation/api.types';
import type { WorkoutSaveInput } from '../../shared/validation/gym.schema';
import { IconComponent } from '../../shared/ui/icon.component';

interface SetRow {
  reps: number | null;
  weight: number | null;
  done: boolean;
}

interface ExerciseState {
  exerciseId: string;
  name: string;
  target: string | null;
  last: WorkoutExercise['last'];
  sets: SetRow[];
}

const MAX_SETS = 20;

function initialSets(e: WorkoutExercise): SetRow[] {
  const rows: SetRow[] = e.sets.map((s) => ({ reps: s.reps, weight: s.weight, done: true }));
  const total = Math.max(e.targetSets ?? 0, rows.length, 1);
  for (let i = rows.length; i < total; i++) {
    const prev = e.last?.sets[i] ?? e.last?.sets[e.last.sets.length - 1];
    rows.push({
      reps: prev?.reps ?? e.targetReps ?? null,
      weight: prev?.weight ?? e.targetWeight ?? null,
      done: false,
    });
  }
  return rows;
}

@Component({
  selector: 'app-workout-page',
  imports: [RouterLink, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './workout-page.component.html',
  styleUrl: './workout-page.component.scss',
})
export class WorkoutPageComponent {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);

  readonly id = input.required<string>();
  protected readonly workout = httpResource<WorkoutDetail>(() => `/api/workouts/${this.id()}`);

  protected readonly exercises = signal<ExerciseState[]>([]);
  protected readonly editing = signal(false);
  protected readonly saveState = signal<'idle' | 'saving' | 'saved' | 'error'>('idle');
  protected readonly busy = signal<'finish' | 'discard' | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly confirmDiscard = signal(false);

  private timer: ReturnType<typeof setTimeout> | undefined;
  private dirty = false;

  protected readonly fmt = { number: formatNumber, compact: formatCompact, relative: relativeDay, long: formatLong };

  protected readonly done = computed(() => this.workout.value()?.status === 'done');
  protected readonly editable = computed(() => !this.done() || this.editing());

  protected readonly progress = computed(() => {
    const all = this.exercises().flatMap((e) => e.sets);
    const done = all.filter((s) => s.done);
    return {
      done: done.length,
      total: all.length,
      volume: done.reduce((v, s) => v + (s.reps ?? 0) * (s.weight ?? 0), 0),
    };
  });

  protected readonly duration = computed(() => {
    const w = this.workout.value();
    if (!w?.completedAt) return null;
    return Math.max(1, Math.round((Date.parse(w.completedAt) - Date.parse(w.startedAt)) / 60000));
  });

  constructor() {
    effect(() => {
      const w = this.workout.value();
      if (!w) return;
      untracked(() =>
        this.exercises.set(
          w.exercises.map((e) => ({
            exerciseId: e.exerciseId,
            name: e.name,
            target:
              e.targetSets !== null
                ? `${e.targetSets} × ${e.targetReps}${e.targetWeight !== null ? ` · ${formatNumber(e.targetWeight)} kg` : ''}`
                : null,
            last: e.last,
            sets: initialSets(e),
          })),
        ),
      );
    });
    inject(DestroyRef).onDestroy(() => {
      if (this.timer) {
        clearTimeout(this.timer);
        if (this.dirty && !this.done()) void this.persist();
      }
    });
  }

  protected lastSet(e: ExerciseState, index: number): string | null {
    const s = e.last?.sets[index];
    return s ? `${s.reps} × ${formatNumber(s.weight)}` : null;
  }

  protected setValue(ei: number, si: number, field: 'reps' | 'weight', raw: string): void {
    const value = raw.trim() === '' ? null : Number(raw.replace(',', '.'));
    this.updateSet(ei, si, { [field]: value !== null && Number.isFinite(value) ? value : null });
  }

  protected toggle(ei: number, si: number): void {
    const set = this.exercises()[ei]?.sets[si];
    if (!set) return;
    if (!set.done && (set.reps === null || set.weight === null)) {
      this.updateSet(ei, si, { reps: set.reps ?? 0, weight: set.weight ?? 0, done: true });
      return;
    }
    this.updateSet(ei, si, { done: !set.done });
  }

  protected addSet(ei: number): void {
    this.exercises.update((list) =>
      list.map((e, i) => {
        if (i !== ei || e.sets.length >= MAX_SETS) return e;
        const prev = e.sets[e.sets.length - 1];
        return { ...e, sets: [...e.sets, { reps: prev?.reps ?? null, weight: prev?.weight ?? null, done: false }] };
      }),
    );
  }

  protected removeSet(ei: number): void {
    this.exercises.update((list) =>
      list.map((e, i) => (i === ei && e.sets.length > 1 ? { ...e, sets: e.sets.slice(0, -1) } : e)),
    );
    this.scheduleSave();
  }

  private updateSet(ei: number, si: number, patch: Partial<SetRow>): void {
    this.exercises.update((list) =>
      list.map((e, i) =>
        i === ei ? { ...e, sets: e.sets.map((s, j) => (j === si ? { ...s, ...patch } : s)) } : e,
      ),
    );
    this.scheduleSave();
  }

  private payload(): WorkoutSaveInput {
    return {
      sets: this.exercises().flatMap((e) => {
        let n = 0;
        return e.sets
          .filter((s) => s.done)
          .map((s) => ({
            exerciseId: e.exerciseId,
            setNumber: ++n,
            reps: Math.max(0, Math.round(s.reps ?? 0)),
            weight: Math.max(0, s.weight ?? 0),
          }));
      }),
    };
  }

  private scheduleSave(): void {
    if (this.done()) return;
    this.dirty = true;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.persist(), 800);
  }

  private async persist(): Promise<void> {
    this.dirty = false;
    this.saveState.set('saving');
    try {
      await this.api.saveWorkout(this.id(), this.payload());
      this.saveState.set('saved');
    } catch {
      this.saveState.set('error');
    }
  }

  protected async finish(): Promise<void> {
    clearTimeout(this.timer);
    this.dirty = false;
    this.busy.set('finish');
    this.error.set(null);
    try {
      const updated = await this.api.completeWorkout(this.id(), this.payload());
      this.workout.set(updated);
      this.editing.set(false);
      window.scrollTo({ top: 0 });
    } catch (err) {
      this.error.set(errorMessage(err));
    } finally {
      this.busy.set(null);
    }
  }

  protected async saveEdits(): Promise<void> {
    this.busy.set('finish');
    this.error.set(null);
    try {
      await this.api.saveWorkout(this.id(), this.payload());
      this.editing.set(false);
      this.workout.reload();
    } catch (err) {
      this.error.set(errorMessage(err));
    } finally {
      this.busy.set(null);
    }
  }

  protected async discard(): Promise<void> {
    clearTimeout(this.timer);
    this.dirty = false;
    this.busy.set('discard');
    try {
      await this.api.deleteWorkout(this.id());
      await this.router.navigateByUrl('/');
    } catch (err) {
      this.error.set(errorMessage(err));
      this.busy.set(null);
    }
  }
}
