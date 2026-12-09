import { httpResource } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  signal,
  untracked,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { PreferencesService } from '../../core/preferences.service';
import { formatLong, relativeDay, todayIso } from '../../core/dates';
import { formatClock, formatCompact, formatDuration, formatLoad, formatMuscles, formatNumber, formatSet } from '../../core/format';
import { errorMessage } from '../../core/http';
import type { WorkoutDetail, WorkoutExercise } from '../../shared/validation/api.types';
import type { WorkoutSaveInput } from '../../shared/validation/gym.schema';
import { MuscleMapComponent } from '../../shared/charts/muscle-map.component';
import { IconComponent } from '../../shared/ui/icon.component';

interface SetRow {
  reps: number | null;
  weight: number | null;
  done: boolean;
}

interface ExerciseState {
  exerciseId: string;
  name: string;
  note: string | null;
  muscles: string;
  primaryMuscle: WorkoutExercise['primaryMuscle'];
  secondaryMuscles: WorkoutExercise['secondaryMuscles'];
  bodyweight: boolean;
  optional: boolean;
  target: string | null;
  /** Every target rep was hit last time: time to add load. */
  progress: string | null;
  last: WorkoutExercise['last'];
  sets: SetRow[];
}

interface RestState {
  start: number | null;
  last: number | null;
}

const MAX_SETS = 20;
const restKey = (id: string) => `loadit:rest:${id}`;

function progression(e: WorkoutExercise): string | null {
  const { targetSets, targetReps, last } = e;
  if (!targetSets || !targetReps || !last || last.sets.length < targetSets) return null;
  if (!last.sets.slice(0, targetSets).every((s) => s.reps >= targetReps)) return null;
  const top = Math.max(...last.sets.map((s) => s.weight));
  return `You hit ${targetSets} × ${targetReps} at ${formatLoad(top, e.bodyweight)} last time. Add weight.`;
}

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
  imports: [RouterLink, IconComponent, MuscleMapComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './workout-page.component.html',
  styleUrl: './workout-page.component.scss',
})
export class WorkoutPageComponent {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  protected readonly prefs = inject(PreferencesService);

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

  protected readonly fmt = {
    number: formatNumber,
    load: formatLoad,
    compact: formatCompact,
    relative: relativeDay,
    long: formatLong,
    clock: formatClock,
    duration: formatDuration,
  };

  private readonly now = signal(Date.now());
  protected readonly timerStartedAt = linkedSignal(() => this.workout.value()?.timerStartedAt ?? null);
  protected readonly rest = linkedSignal<RestState>(() => this.readRest(this.id()));
  protected readonly elapsed = computed(() => {
    const start = this.timerStartedAt();
    return start ? Math.max(0, (this.now() - Date.parse(start)) / 1000) : null;
  });
  protected readonly restElapsed = computed(() => {
    const start = this.rest().start;
    return start === null ? null : Math.max(0, (this.now() - start) / 1000);
  });

  protected readonly done = computed(() => this.workout.value()?.status === 'done');
  /** Dated before today: being logged after the fact, so no timers. */
  protected readonly backfill = computed(() => {
    const w = this.workout.value();
    return !!w && w.date < todayIso();
  });
  protected readonly editable = computed(() => !this.done() || this.editing());

  protected readonly progress = computed(() => {
    const body = this.workout.value()?.bodyWeight ?? 0;
    const list = this.exercises();
    const all = list.filter((e) => !e.optional || e.sets.some((s) => s.done)).flatMap((e) => e.sets);
    const volume = list.reduce(
      (v, e) => e.sets.reduce((sum, s) => (s.done ? sum + (s.reps ?? 0) * ((s.weight ?? 0) + (e.bodyweight ? body : 0)) : sum), v),
      0,
    );
    return { done: all.filter((s) => s.done).length, total: all.length, volume };
  });

  protected readonly needsBodyWeight = computed(
    () => this.workout.value()?.bodyWeight === null && this.exercises().some((e) => e.bodyweight),
  );

  protected readonly duration = computed(() => (this.done() ? (this.workout.value()?.durationSec ?? null) : null));
  protected readonly editingTime = signal(false);
  protected readonly timeDraft = signal({ hours: 0, minutes: 0 });
  protected readonly timeValid = computed(() => {
    const { hours, minutes } = this.timeDraft();
    const total = hours * 60 + minutes;
    return Number.isInteger(hours) && Number.isInteger(minutes) && hours >= 0 && minutes >= 0 && minutes < 60 && total >= 1 && total <= 24 * 60;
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
            note: e.note,
            muscles: formatMuscles(e.primaryMuscle, e.secondaryMuscles),
            primaryMuscle: e.primaryMuscle,
            secondaryMuscles: e.secondaryMuscles,
            bodyweight: e.bodyweight,
            optional: e.optional,
            target:
              e.targetSets !== null
                ? `${e.targetSets} × ${e.targetReps}${e.targetWeight !== null ? ` · ${formatLoad(e.targetWeight, e.bodyweight)}` : e.bodyweight ? ' · BW' : ''}`
                : null,
            progress: progression(e),
            last: e.last,
            sets: initialSets(e),
          })),
        ),
      );
    });
    effect((onCleanup) => {
      const running = (!this.done() && this.timerStartedAt() !== null) || this.rest().start !== null;
      if (!running) return;
      this.now.set(Date.now());
      const tick = setInterval(() => this.now.set(Date.now()), 1000);
      onCleanup(() => clearInterval(tick));
    });
    inject(DestroyRef).onDestroy(() => {
      if (this.timer) {
        clearTimeout(this.timer);
        if (this.dirty && !this.done()) void this.persist();
      }
    });
  }

  protected async startTimer(): Promise<void> {
    if (this.timerStartedAt() || this.done()) return;
    this.timerStartedAt.set(new Date().toISOString());
    try {
      const { timerStartedAt } = await this.api.startWorkoutTimer(this.id());
      this.timerStartedAt.set(timerStartedAt);
    } catch (err) {
      this.timerStartedAt.set(null);
      this.error.set(errorMessage(err));
    }
  }

  protected editTime(): void {
    const minutes = Math.max(1, Math.round((this.duration() ?? 0) / 60));
    this.timeDraft.set({ hours: Math.floor(minutes / 60), minutes: minutes % 60 });
    this.error.set(null);
    this.editingTime.set(true);
  }

  protected setTimePart(part: 'hours' | 'minutes', raw: string): void {
    const value = raw.trim() === '' ? 0 : Number(raw);
    this.timeDraft.update((d) => ({ ...d, [part]: Number.isFinite(value) ? value : -1 }));
  }

  protected async saveTime(): Promise<void> {
    if (!this.timeValid()) return;
    const { hours, minutes } = this.timeDraft();
    this.busy.set('finish');
    this.error.set(null);
    try {
      const { durationSec } = await this.api.setWorkoutDuration(this.id(), (hours * 60 + minutes) * 60);
      this.workout.update((w) => (w ? { ...w, durationSec } : w));
      this.editingTime.set(false);
    } catch (err) {
      this.error.set(errorMessage(err));
    } finally {
      this.busy.set(null);
    }
  }

  protected startRest(): void {
    const running = this.restElapsed();
    this.setRest({ start: Date.now(), last: running === null ? this.rest().last : Math.round(running) });
  }

  protected stopRest(): void {
    const elapsed = this.restElapsed();
    this.setRest({ start: null, last: elapsed === null ? this.rest().last : Math.round(elapsed) });
  }

  private readRest(id: string): RestState {
    try {
      const parsed = JSON.parse(localStorage.getItem(restKey(id)) ?? 'null') as RestState | null;
      return { start: parsed?.start ?? null, last: parsed?.last ?? null };
    } catch {
      return { start: null, last: null };
    }
  }

  private setRest(state: RestState): void {
    this.rest.set(state);
    if (state.start === null && state.last === null) localStorage.removeItem(restKey(this.id()));
    else localStorage.setItem(restKey(this.id()), JSON.stringify(state));
  }

  protected lastSet(e: ExerciseState, index: number): string | null {
    const s = e.last?.sets[index];
    return s ? formatSet(s.reps, s.weight, e.bodyweight) : null;
  }

  protected setValue(ei: number, si: number, field: 'reps' | 'weight', raw: string): void {
    const value = raw.trim() === '' ? null : Number(raw.replace(',', '.'));
    this.updateSet(ei, si, { [field]: value !== null && Number.isFinite(value) ? value : null });
  }

  protected toggle(ei: number, si: number): void {
    const set = this.exercises()[ei]?.sets[si];
    if (!set) return;
    if (!set.done && !this.backfill()) {
      void this.startTimer();
      if (this.prefs.autoRest()) this.startRest();
    }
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
      this.setRest({ start: null, last: null });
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
      this.setRest({ start: null, last: null });
      await this.router.navigateByUrl('/');
    } catch (err) {
      this.error.set(errorMessage(err));
      this.busy.set(null);
    }
  }
}
