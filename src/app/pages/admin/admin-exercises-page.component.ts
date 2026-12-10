import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import * as z from 'zod/mini';
import { ApiService } from '../../core/api.service';
import { CatalogService } from '../../core/catalog.service';
import { formatMuscles } from '../../core/format';
import { errorMessage } from '../../core/http';
import { MuscleMapComponent } from '../../shared/charts/muscle-map.component';
import { IconComponent } from '../../shared/ui/icon.component';
import type { CatalogExercise } from '../../shared/validation/api.types';
import {
  EQUIPMENT,
  EQUIPMENT_LABELS,
  MUSCLES,
  MUSCLE_LABELS,
  catalogExerciseInput,
  type Equipment,
  type Muscle,
} from '../../shared/validation/gym.schema';
import { AdminTabsComponent } from './admin-tabs.component';

interface Draft {
  id: string | null;
  name: string;
  aliases: string;
  primaryMuscle: Muscle | null;
  secondaryMuscles: Muscle[];
  equipment: Equipment | null;
  pair: boolean;
}

const blank = (): Draft => ({ id: null, name: '', aliases: '', primaryMuscle: null, secondaryMuscles: [], equipment: null, pair: true });

@Component({
  selector: 'app-admin-exercises-page',
  imports: [AdminTabsComponent, IconComponent, MuscleMapComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './admin-exercises-page.component.html',
  styleUrl: './admin-exercises-page.component.scss',
})
export class AdminExercisesPageComponent {
  private readonly api = inject(ApiService);
  protected readonly catalog = inject(CatalogService);

  protected readonly muscles = MUSCLES;
  protected readonly muscleLabels = MUSCLE_LABELS;
  protected readonly equipmentList = EQUIPMENT;
  protected readonly equipmentLabels = EQUIPMENT_LABELS;

  protected readonly query = signal('');
  protected readonly draft = signal<Draft | null>(null);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly filtered = computed(() => {
    const q = this.query().trim().toLowerCase();
    const list = this.catalog.list.value() ?? [];
    return q
      ? list.filter((e) => [e.name, ...e.aliases, MUSCLE_LABELS[e.primaryMuscle]].some((t) => t.toLowerCase().includes(q)))
      : list;
  });

  protected muscleText(e: CatalogExercise): string {
    return formatMuscles(e.primaryMuscle, e.secondaryMuscles);
  }

  protected create(): void {
    this.error.set(null);
    this.draft.set(blank());
  }

  protected edit(e: CatalogExercise): void {
    this.error.set(null);
    this.draft.set({
      id: e.id,
      name: e.name,
      aliases: e.aliases.join(', '),
      primaryMuscle: e.primaryMuscle,
      secondaryMuscles: [...e.secondaryMuscles],
      equipment: e.equipment,
      pair: e.pair,
    });
  }

  protected patch(change: Partial<Draft>): void {
    this.draft.update((d) => (d ? { ...d, ...change } : d));
  }

  protected setPrimary(value: string): void {
    const primary = (value || null) as Muscle | null;
    this.draft.update((d) => (d ? { ...d, primaryMuscle: primary, secondaryMuscles: d.secondaryMuscles.filter((m) => m !== primary) } : d));
  }

  protected toggleSecondary(m: Muscle): void {
    this.draft.update((d) => {
      if (!d) return d;
      const has = d.secondaryMuscles.includes(m);
      if (!has && d.secondaryMuscles.length >= 3) return d;
      return { ...d, secondaryMuscles: has ? d.secondaryMuscles.filter((x) => x !== m) : [...d.secondaryMuscles, m] };
    });
  }

  protected async save(): Promise<void> {
    const d = this.draft();
    if (!d) return;
    this.error.set(null);
    const result = z.safeParse(catalogExerciseInput, {
      name: d.name,
      aliases: d.aliases.split(',').map((a) => a.trim()).filter(Boolean),
      primaryMuscle: d.primaryMuscle,
      secondaryMuscles: d.secondaryMuscles,
      equipment: d.equipment,
      pair: d.equipment === 'dumbbell' && d.pair,
    });
    if (!result.success) {
      this.error.set(result.error.issues[0]?.message ?? 'Please check the exercise.');
      return;
    }
    this.saving.set(true);
    try {
      if (d.id) await this.api.updateCatalogExercise(d.id, result.data);
      else await this.api.createCatalogExercise(result.data);
      this.catalog.list.reload();
      this.draft.set(null);
    } catch (err) {
      this.error.set(errorMessage(err));
    } finally {
      this.saving.set(false);
    }
  }
}
