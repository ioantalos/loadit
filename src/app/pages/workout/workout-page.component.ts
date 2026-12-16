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
import { NgTemplateOutlet } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { PreferencesService } from '../../core/preferences.service';
import { formatLong, relativeDay, todayIso } from '../../core/dates';
import { formatClock, formatCompact, formatDuration, formatLoad, formatMuscles, formatNumber, formatSet } from '../../core/format';
import { errorMessage } from '../../core/http';
import type { LoggedSet, WorkoutDetail, WorkoutExercise } from '../../shared/validation/api.types';
import type { WorkoutSaveInput } from '../../shared/validation/gym.schema';
import { MuscleMapComponent } from '../../shared/charts/muscle-map.component';
import { ExercisePickerComponent } from '../../shared/ui/exercise-picker.component';
import { IconComponent } from '../../shared/ui/icon.component';

interface DropRow {
  reps: number | null;
  weight: number | null;
  done: boolean;
}

interface SetRow extends DropRow {
  drops: DropRow[];
}

/** One exercise on its own, or a superset / circuit done in rounds. */
interface Block {
  key: string;
  eis: number[];
  label: string;
  rounds: number;
}

interface ExerciseState {
  exerciseId: string;
  name: string;
  note: string | null;
  muscles: string;
  primaryMuscle: WorkoutExercise['primaryMuscle'];
  secondaryMuscles: WorkoutExercise['secondaryMuscles'];
  bodyweight: boolean;
  pair: boolean;
  optional: boolean;
  linkedToNext: boolean;
  swappedFrom: WorkoutExercise['swappedFrom'];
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
const LETTERS = 'ABCDEFGHIJ';

const mains = (sets: LoggedSet[]) => sets.filter((s) => s.drop === 0);
const dropsOf = (sets: LoggedSet[], setNumber: number) => sets.filter((s) => s.setNumber === setNumber && s.drop > 0);
const restKey = (id: string) => `loadit:rest:${id}`;

function progression(e: WorkoutExercise): string | null {
  const { targetSets, targetReps, last } = e;
  const sets = last ? mains(last.sets) : [];
  if (!targetSets || !targetReps || sets.length < targetSets) return null;
  if (!sets.slice(0, targetSets).every((s) => s.reps >= targetReps)) return null;
  const top = Math.max(...sets.map((s) => s.weight));
  return `You hit ${targetSets} × ${targetReps} at ${formatLoad(top, e.bodyweight)} last time. Add weight.`;
}

/** Drop rows for a set: the logged ones, topped up to the planned count with last time's values. */
function dropRows(logged: LoggedSet[], previous: LoggedSet[], count: number): DropRow[] {
  const rows: DropRow[] = logged.map((d) => ({ reps: d.reps, weight: d.weight, done: true }));
  for (let k = rows.length; k < count; k++) {
    const prev = previous[k];
    rows.push({ reps: prev?.reps ?? null, weight: prev?.weight ?? null, done: false });
  }
  return rows;
}

function initialSets(e: WorkoutExercise): SetRow[] {
  const lastSets = e.last?.sets ?? [];
  const lastMains = mains(lastSets);
  const rows: SetRow[] = mains(e.sets).map((s) => {
    const previous = dropsOf(lastSets, lastMains[s.setNumber - 1]?.setNumber ?? -1);
    return { reps: s.reps, weight: s.weight, done: true, drops: dropRows(dropsOf(e.sets, s.setNumber), previous, e.drops) };
  });
  const total = Math.max(e.targetSets ?? 0, rows.length, 1);
  for (let i = rows.length; i < total; i++) {
    const prev = lastMains[i] ?? lastMains[lastMains.length - 1];
    rows.push({
      reps: prev?.reps ?? e.targetReps ?? null,
      weight: prev?.weight ?? e.targetWeight ?? null,
      done: false,
      drops: dropRows([], prev ? dropsOf(lastSets, prev.setNumber) : [], e.drops),
    });
  }
  return rows;
}

function toState(e: WorkoutExercise): ExerciseState {
  return {
    exerciseId: e.exerciseId,
    name: e.name,
    note: e.note,
    muscles: formatMuscles(e.primaryMuscle, e.secondaryMuscles),
    primaryMuscle: e.primaryMuscle,
    secondaryMuscles: e.secondaryMuscles,
    bodyweight: e.bodyweight,
    pair: e.pair,
    optional: e.optional,
    linkedToNext: e.linkedToNext,
    swappedFrom: e.swappedFrom,
    target:
      e.targetSets !== null
        ? `${e.targetSets} × ${e.targetReps}${e.targetWeight !== null ? ` · ${formatLoad(e.targetWeight, e.bodyweight)}${e.pair ? ' each' : ''}` : e.bodyweight ? ' · BW' : ''}${e.drops ? ` · ${e.drops} ${e.drops === 1 ? 'drop' : 'drops'}` : ''}`
        : null,
    progress: progression(e),
    last: e.last,
    sets: initialSets(e),
  };
}

const plannedId = (e: ExerciseState) => e.swappedFrom?.exerciseId ?? e.exerciseId;

@Component({
  selector: 'app-workout-page',
  imports: [RouterLink, NgTemplateOutlet, IconComponent, MuscleMapComponent, ExercisePickerComponent],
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
    let volume = 0;
    for (const e of list) {
      const load = (row: DropRow) => (row.reps ?? 0) * ((row.weight ?? 0) + (e.bodyweight ? body : 0));
      for (const s of e.sets) {
        if (!s.done) continue;
        volume += load(s);
        for (const d of s.drops) if (d.done) volume += load(d);
      }
    }
    return { done: all.filter((s) => s.done).length, total: all.length, volume };
  });

  protected readonly letters = LETTERS;
  protected readonly blocks = computed<Block[]>(() => {
    const list = this.exercises();
    const blocks: Block[] = [];
    for (let i = 0; i < list.length; i++) {
      const eis = [i];
      while (list[i]?.linkedToNext && i + 1 < list.length) eis.push(++i);
      const rounds = Math.max(...eis.map((ei) => list[ei]?.sets.length ?? 0));
      const label = eis.length === 1 ? '' : eis.length === 2 ? 'Superset' : 'Circuit';
      blocks.push({ key: list[eis[0]!]!.exerciseId, eis, label, rounds });
    }
    return blocks;
  });

  /** Index of the exercise being swapped while the picker is open. */
  protected readonly swapping = signal<number | null>(null);
  protected readonly swapBusy = signal(false);
  protected readonly swapMuscle = computed(() => {
    const ei = this.swapping();
    return ei === null ? null : (this.exercises()[ei]?.primaryMuscle ?? null);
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
      untracked(() => this.exercises.set(w.exercises.map(toState)));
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

  private lastMain(e: ExerciseState, index: number): LoggedSet | undefined {
    return mains(e.last?.sets ?? [])[index];
  }

  protected lastSet(e: ExerciseState, index: number): string | null {
    const s = this.lastMain(e, index);
    return s ? formatSet(s.reps, s.weight, e.bodyweight) : null;
  }

  protected lastDrop(e: ExerciseState, index: number, k: number): string | null {
    const main = this.lastMain(e, index);
    const d = main ? dropsOf(e.last?.sets ?? [], main.setNumber)[k] : undefined;
    return d ? formatSet(d.reps, d.weight, e.bodyweight) : null;
  }

  /** A planned exercise can be done as another one, e.g. when the machine is taken. */
  protected canSwap(e: ExerciseState): boolean {
    return this.editable() && e.target !== null;
  }

  protected async swap(ei: number, catalogId: string | null): Promise<void> {
    const e = this.exercises()[ei];
    if (!e || this.swapBusy()) return;
    const planned = plannedId(e);
    this.swapBusy.set(true);
    this.error.set(null);
    try {
      if (this.dirty && !this.done()) {
        clearTimeout(this.timer);
        await this.persist();
      }
      const detail = await this.api.swapExercise(this.id(), { exerciseId: planned, catalogId });
      const next = detail.exercises.find((x) => (x.swappedFrom?.exerciseId ?? x.exerciseId) === planned);
      if (!next) return;
      const swapped = toState(next);
      // Logged sets move to the new exercise; keep the rows as edited here (not saved yet when editing history).
      const keep = e.sets.some((s) => s.done);
      this.exercises.update((list) => list.map((x) => (plannedId(x) === planned ? { ...swapped, sets: keep ? x.sets : swapped.sets } : x)));
    } catch (err) {
      this.error.set(errorMessage(err));
    } finally {
      this.swapBusy.set(false);
    }
  }

  protected pickSwap(catalogId: string): void {
    const ei = this.swapping();
    if (ei !== null) void this.swap(ei, catalogId);
  }

  protected range(n: number): number[] {
    return Array.from({ length: n }, (_, i) => i);
  }

  private parse(raw: string): number | null {
    const value = raw.trim() === '' ? null : Number(raw.replace(',', '.'));
    return value !== null && Number.isFinite(value) ? value : null;
  }

  protected setValue(ei: number, si: number, field: 'reps' | 'weight', raw: string): void {
    this.updateSet(ei, si, (s) => ({ ...s, [field]: this.parse(raw) }));
  }

  protected setDropValue(ei: number, si: number, k: number, field: 'reps' | 'weight', raw: string): void {
    this.updateSet(ei, si, (s) => ({ ...s, drops: s.drops.map((d, j) => (j === k ? { ...d, [field]: this.parse(raw) } : d)) }));
  }

  /** Last exercise of its group to have set `si`: the round is over after it, so rest. */
  private endsRound(ei: number, si: number): boolean {
    const block = this.blocks().find((b) => b.eis.includes(ei));
    const withSet = (block?.eis ?? [ei]).filter((i) => (this.exercises()[i]?.sets.length ?? 0) > si);
    return withSet[withSet.length - 1] === ei;
  }

  private onTick(rest: boolean): void {
    if (this.backfill()) return;
    void this.startTimer();
    if (rest && this.prefs.autoRest()) this.startRest();
  }

  protected toggle(ei: number, si: number): void {
    const set = this.exercises()[ei]?.sets[si];
    if (!set) return;
    if (!set.done) this.onTick(set.drops.length === 0 && this.endsRound(ei, si));
    this.updateSet(ei, si, (s) => (s.done ? { ...s, done: false } : { ...s, reps: s.reps ?? 0, weight: s.weight ?? 0, done: true }));
  }

  protected toggleDrop(ei: number, si: number, k: number): void {
    const set = this.exercises()[ei]?.sets[si];
    const drop = set?.drops[k];
    if (!set || !drop) return;
    if (!drop.done) this.onTick(k === set.drops.length - 1 && this.endsRound(ei, si));
    this.updateSet(ei, si, (s) => ({
      ...s,
      // A drop only follows its working set, so ticking one ticks the set too.
      ...(drop.done ? {} : { reps: s.reps ?? 0, weight: s.weight ?? 0, done: true }),
      drops: s.drops.map((d, j) =>
        j === k ? (d.done ? { ...d, done: false } : { reps: d.reps ?? 0, weight: d.weight ?? 0, done: true }) : d,
      ),
    }));
  }

  protected addSet(ei: number): void {
    this.exercises.update((list) =>
      list.map((e, i) => {
        if (i !== ei || e.sets.length >= MAX_SETS) return e;
        const prev = e.sets[e.sets.length - 1];
        const drops = (prev?.drops ?? []).map((d) => ({ reps: d.reps, weight: d.weight, done: false }));
        return { ...e, sets: [...e.sets, { reps: prev?.reps ?? null, weight: prev?.weight ?? null, done: false, drops }] };
      }),
    );
  }

  protected removeSet(ei: number): void {
    this.exercises.update((list) =>
      list.map((e, i) => (i === ei && e.sets.length > 1 ? { ...e, sets: e.sets.slice(0, -1) } : e)),
    );
    this.scheduleSave();
  }

  protected addRound(block: Block): void {
    for (const ei of block.eis) if ((this.exercises()[ei]?.sets.length ?? 0) === block.rounds) this.addSet(ei);
  }

  protected removeRound(block: Block): void {
    for (const ei of block.eis) if ((this.exercises()[ei]?.sets.length ?? 0) === block.rounds) this.removeSet(ei);
  }

  private updateSet(ei: number, si: number, fn: (s: SetRow) => SetRow): void {
    this.exercises.update((list) =>
      list.map((e, i) => (i === ei ? { ...e, sets: e.sets.map((s, j) => (j === si ? fn(s) : s)) } : e)),
    );
    this.scheduleSave();
  }

  private payload(): WorkoutSaveInput {
    const row = (exerciseId: string, setNumber: number, drop: number, s: DropRow) => ({
      exerciseId,
      setNumber,
      drop,
      reps: Math.max(0, Math.round(s.reps ?? 0)),
      weight: Math.max(0, s.weight ?? 0),
    });
    return {
      sets: this.exercises().flatMap((e) => {
        let n = 0;
        return e.sets
          .filter((s) => s.done)
          .flatMap((s) => {
            const setNumber = ++n;
            return [row(e.exerciseId, setNumber, 0, s), ...s.drops.filter((d) => d.done).map((d, k) => row(e.exerciseId, setNumber, k + 1, d))];
          });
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
