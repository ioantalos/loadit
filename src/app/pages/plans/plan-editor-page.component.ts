import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import * as z from 'zod/mini';
import { ApiService, plansUrl } from '../../core/api.service';
import { errorMessage } from '../../core/http';
import type { AdminUser, Plan } from '../../shared/validation/api.types';
import { planDayInput, planInput, type PlanDayInput, type PlanInput } from '../../shared/validation/gym.schema';
import { CatalogService } from '../../core/catalog.service';
import { formatMuscles } from '../../core/format';
import { MuscleMapComponent } from '../../shared/charts/muscle-map.component';
import { ExercisePickerComponent } from '../../shared/ui/exercise-picker.component';
import { IconComponent } from '../../shared/ui/icon.component';
import type { CatalogExercise } from '../../shared/validation/api.types';

interface ExerciseDraft {
  catalogId: string | null;
  /** Official name, or the old free-text name until a library exercise is chosen. */
  name: string;
  note: string;
  sets: number | null;
  reps: number | null;
  weight: number | null;
  optional: boolean;
  drops: number | null;
  linkedToNext: boolean;
}

interface DayDraft {
  weekday: number;
  name: string;
  exercises: ExerciseDraft[];
}

// Monday-first week; values are JS weekdays (0 = Sunday).
const WEEK = [1, 2, 3, 4, 5, 6, 0] as const;
const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WEEKDAY_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const SPREAD: Record<number, number[]> = {
  1: [1],
  2: [1, 4],
  3: [1, 3, 5],
  4: [1, 2, 4, 5],
  5: [1, 2, 3, 4, 5],
  6: [1, 2, 3, 4, 5, 6],
  7: [1, 2, 3, 4, 5, 6, 0],
};
const order = (weekday: number) => (weekday + 6) % 7;
const blankExercise = (): ExerciseDraft => ({ catalogId: null, name: '', note: '', sets: 3, reps: 10, weight: null, optional: false, drops: 0, linkedToNext: false });
const dayLabel = (i: number) => `Day ${String.fromCharCode(65 + i)}`;

function dayInput(d: DayDraft): PlanDayInput {
  return {
    weekday: d.weekday,
    name: d.name,
    exercises: d.exercises
      .filter((e) => e.catalogId || e.note.trim() || e.name.trim())
      .map((e) => ({
        catalogId: e.catalogId ?? '',
        note: e.note.trim() || null,
        targetSets: Math.round(e.sets ?? 0),
        targetReps: Math.round(e.reps ?? 0),
        targetWeight: e.weight,
        optional: e.optional,
        drops: Math.round(e.drops ?? 0),
        linkedToNext: e.linkedToNext,
      })),
  };
}

@Component({
  selector: 'app-plan-editor-page',
  imports: [RouterLink, IconComponent, ExercisePickerComponent, MuscleMapComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './plan-editor-page.component.html',
  styleUrl: './plan-editor-page.component.scss',
})
export class PlanEditorPageComponent {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  protected readonly catalog = inject(CatalogService);

  readonly id = input<string>();
  /** Set on admin routes: the plan belongs to this user. */
  readonly userId = input<string>();
  protected readonly existing = httpResource<Plan>(() => {
    const id = this.id();
    return id ? `${plansUrl(this.userId())}/${id}` : undefined;
  });
  protected readonly member = httpResource<AdminUser>(() => {
    const userId = this.userId();
    return userId ? `/api/admin/users/${userId}` : undefined;
  });
  protected readonly back = computed(() => {
    const userId = this.userId();
    return userId ? `/admin/users/${userId}` : '/plans';
  });

  protected readonly week = WEEK;
  protected readonly short = WEEKDAY_SHORT;
  protected readonly long = WEEKDAY_LONG;
  protected readonly counts = [1, 2, 3, 4, 5, 6, 7];

  protected readonly name = signal('My plan');
  protected readonly days = signal<DayDraft[]>(this.spread(3, []));
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);
  /** Weekdays whose card is folded to a summary. */
  protected readonly collapsed = signal<ReadonlySet<number>>(new Set());
  protected readonly dayError = signal<{ weekday: number; message: string } | null>(null);

  protected readonly count = computed(() => this.days().length);
  protected readonly selected = computed(() => new Set(this.days().map((d) => d.weekday)));
  protected readonly editing = computed(() => !!this.id());

  constructor() {
    effect(() => {
      const plan = this.existing.value();
      if (!plan) return;
      untracked(() => {
        this.name.set(plan.name);
        this.collapsed.set(new Set(plan.days.map((d) => d.weekday)));
        this.days.set(
          plan.days.map((d) => ({
            weekday: d.weekday,
            name: d.name,
            exercises: d.exercises.map((e) => ({
              catalogId: e.catalogId,
              name: e.name,
              note: e.note ?? '',
              sets: e.targetSets,
              reps: e.targetReps,
              weight: e.targetWeight,
              optional: e.optional,
              drops: e.drops,
              linkedToNext: e.linkedToNext,
            })),
          })),
        );
      });
    });
  }

  private spread(n: number, current: DayDraft[]): DayDraft[] {
    const sorted = [...current].sort((a, b) => order(a.weekday) - order(b.weekday));
    return (SPREAD[n] ?? []).map((weekday, i) => ({
      weekday,
      name: sorted[i]?.name ?? dayLabel(i),
      exercises: sorted[i]?.exercises ?? [blankExercise()],
    }));
  }

  protected setCount(n: number): void {
    this.days.update((days) => this.spread(n, days));
  }

  protected toggleWeekday(weekday: number): void {
    this.days.update((days) => {
      if (days.some((d) => d.weekday === weekday)) {
        return days.length > 1 ? days.filter((d) => d.weekday !== weekday) : days;
      }
      const next = [...days, { weekday, name: dayLabel(days.length), exercises: [blankExercise()] }];
      return next.sort((a, b) => order(a.weekday) - order(b.weekday));
    });
  }

  protected setDayName(di: number, value: string): void {
    this.patchDay(di, (d) => ({ ...d, name: value }));
  }

  protected readonly picking = signal<{ di: number; ei: number } | null>(null);
  protected readonly pickerOpen = computed(() => this.picking() !== null);
  protected readonly pickingId = computed(() => {
    const target = this.picking();
    return target ? (this.days()[target.di]?.exercises[target.ei]?.catalogId ?? null) : null;
  });

  protected openPicker(di: number, ei: number): void {
    this.picking.set({ di, ei });
  }

  protected closePicker(open: boolean): void {
    if (!open) this.picking.set(null);
  }

  protected pick(entry: CatalogExercise): void {
    const target = this.picking();
    if (!target) return;
    this.patchDay(target.di, (d) => ({
      ...d,
      exercises: d.exercises.map((e, i) => (i === target.ei ? { ...e, catalogId: entry.id, name: entry.name } : e)),
    }));
  }

  protected muscles(catalogId: string | null): { primary: CatalogExercise['primaryMuscle']; secondary: CatalogExercise['secondaryMuscles']; text: string } | null {
    const entry = catalogId ? this.catalog.byId().get(catalogId) : undefined;
    return entry
      ? { primary: entry.primaryMuscle, secondary: entry.secondaryMuscles, text: formatMuscles(entry.primaryMuscle, entry.secondaryMuscles) }
      : null;
  }

  protected isBodyweight(catalogId: string | null): boolean {
    return !!catalogId && this.catalog.byId().get(catalogId)?.equipment === 'bodyweight';
  }

  protected isPair(catalogId: string | null): boolean {
    return !!catalogId && !!this.catalog.byId().get(catalogId)?.pair;
  }

  protected setExercise(di: number, ei: number, field: 'note' | 'sets' | 'reps' | 'weight' | 'drops', raw: string): void {
    const value =
      field === 'note' ? raw : raw.trim() === '' ? null : Number.isFinite(Number(raw.replace(',', '.'))) ? Number(raw.replace(',', '.')) : null;
    this.patchDay(di, (d) => ({
      ...d,
      exercises: d.exercises.map((e, i) => (i === ei ? { ...e, [field]: value } : e)),
    }));
  }

  protected toggleLink(di: number, ei: number): void {
    this.patchDay(di, (d) => ({
      ...d,
      exercises: d.exercises.map((e, i) => (i === ei ? { ...e, linkedToNext: !e.linkedToNext } : e)),
    }));
  }

  /** Size of the superset or circuit that exercise `ei` belongs to (1 when on its own). */
  protected groupSize(d: DayDraft, ei: number): number {
    let start = ei;
    while (start > 0 && d.exercises[start - 1]?.linkedToNext) start--;
    let end = start;
    while (end < d.exercises.length - 1 && d.exercises[end]?.linkedToNext) end++;
    return end - start + 1;
  }

  protected toggleOptional(di: number, ei: number): void {
    this.patchDay(di, (d) => ({
      ...d,
      exercises: d.exercises.map((e, i) => (i === ei ? { ...e, optional: !e.optional } : e)),
    }));
  }

  protected addExercise(di: number): void {
    this.patchDay(di, (d) => ({ ...d, exercises: [...d.exercises, blankExercise()] }));
  }

  protected removeExercise(di: number, ei: number): void {
    this.patchDay(di, (d) => ({ ...d, exercises: d.exercises.filter((_, i) => i !== ei) }));
  }

  protected moveExercise(di: number, ei: number, delta: -1 | 1): void {
    this.patchDay(di, (d) => {
      const list = [...d.exercises];
      const target = ei + delta;
      if (target < 0 || target >= list.length) return d;
      [list[ei], list[target]] = [list[target]!, list[ei]!];
      return { ...d, exercises: list };
    });
  }

  private patchDay(di: number, fn: (d: DayDraft) => DayDraft): void {
    this.days.update((days) => days.map((d, i) => (i === di ? fn(d) : d)));
  }

  protected summary(d: DayDraft): string {
    const chosen = d.exercises.filter((e) => e.catalogId);
    const optional = chosen.filter((e) => e.optional).length;
    const count = `${chosen.length - optional} ${chosen.length - optional === 1 ? 'exercise' : 'exercises'}`;
    const groups = d.exercises.filter((e, i) => e.linkedToNext && !d.exercises[i - 1]?.linkedToNext).length;
    const parts = [optional ? `${count} + ${optional} optional` : count];
    if (groups) parts.push(`${groups} ${groups === 1 ? 'group' : 'groups'}`);
    return parts.join(' · ');
  }

  protected names(d: DayDraft): string {
    return d.exercises
      .filter((e) => e.catalogId)
      .map((e) => e.name)
      .join(' · ');
  }

  protected finishDay(di: number): void {
    const day = this.days()[di];
    if (!day) return;
    const result = z.safeParse(planDayInput, dayInput(day));
    if (!result.success) {
      this.dayError.set({ weekday: day.weekday, message: result.error.issues[0]?.message ?? 'Please check this day.' });
      return;
    }
    this.dayError.set(null);
    this.collapsed.update((set) => new Set(set).add(day.weekday));
    const next = this.days().find((d, i) => i > di && !this.collapsed().has(d.weekday));
    requestAnimationFrame(() => {
      document.querySelector<HTMLElement>(`#day-${day.weekday} .day-toggle`)?.focus({ preventScroll: true });
      const target = document.getElementById(`day-${(next ?? day).weekday}`);
      target?.scrollIntoView({ behavior: 'smooth', block: next ? 'start' : 'nearest' });
    });
  }

  protected expandDay(weekday: number): void {
    this.collapsed.update((set) => {
      const next = new Set(set);
      next.delete(weekday);
      return next;
    });
  }

  protected async save(): Promise<void> {
    this.error.set(null);
    const draft: PlanInput = { name: this.name(), days: this.days().map(dayInput) };
    const result = z.safeParse(planInput, draft);
    if (!result.success) {
      const issue = result.error.issues[0];
      const dayIndex = issue?.path[0] === 'days' && typeof issue.path[1] === 'number' ? issue.path[1] : null;
      const day = dayIndex !== null ? this.days()[dayIndex] : undefined;
      if (day) this.expandDay(day.weekday);
      this.error.set(`${day ? `${day.name || WEEKDAY_LONG[day.weekday]}: ` : ''}${issue?.message ?? 'Please check the plan.'}`);
      return;
    }
    this.saving.set(true);
    try {
      const id = this.id();
      if (id) await this.api.updatePlan(id, result.data, this.userId());
      else await this.api.createPlan(result.data, this.userId());
      await this.router.navigateByUrl(this.back());
    } catch (err) {
      this.error.set(errorMessage(err));
      this.saving.set(false);
    }
  }
}
