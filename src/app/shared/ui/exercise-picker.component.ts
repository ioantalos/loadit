import {
  ChangeDetectionStrategy,
  Component,
  afterNextRender,
  type ElementRef,
  computed,
  effect,
  inject,
  input,
  model,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { CatalogService } from '../../core/catalog.service';
import { formatMuscles } from '../../core/format';
import { MuscleMapComponent } from '../charts/muscle-map.component';
import type { CatalogExercise } from '../validation/api.types';
import { EQUIPMENT_LABELS, MUSCLES, MUSCLE_LABELS, type Muscle } from '../validation/gym.schema';
import { IconComponent } from './icon.component';

const normalize = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

@Component({
  selector: 'app-exercise-picker',
  imports: [IconComponent, MuscleMapComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog #dialog class="picker" aria-labelledby="picker-title" (close)="open.set(false)">
      <div class="sheet">
        <header>
          <h2 id="picker-title">{{ heading() }}</h2>
          <button type="button" class="icon-btn" aria-label="Close" (click)="open.set(false)">
            <app-icon name="close" [size]="20" />
          </button>
        </header>

        <input #search class="input" type="search" placeholder="Search, e.g. bench, row, curl" aria-label="Search exercises"
          [value]="query()" (input)="query.set($any($event.target).value)" />

        <div class="filters" role="group" aria-label="Filter by primary muscle">
          <button type="button" class="chip" [class.on]="muscle() === null" [attr.aria-pressed]="muscle() === null"
            (click)="muscle.set(null)">All</button>
          @for (m of muscles; track m) {
            <button type="button" class="chip" [class.on]="muscle() === m" [attr.aria-pressed]="muscle() === m"
              (click)="muscle.set(muscle() === m ? null : m)">{{ labels[m] }}</button>
          }
        </div>

        @if (catalog.list.isLoading() && !catalog.list.value()) {
          <p class="muted state">Loading exercises…</p>
        } @else if (catalog.list.error()) {
          <p class="muted state">Couldn’t load exercises. <button type="button" class="link" (click)="catalog.list.reload()">Retry</button></p>
        } @else if (results().length === 0) {
          <p class="muted state">No exercise matches. Ask an admin to add it to the library.</p>
        } @else {
          <ul class="options" aria-label="Exercises">
            @for (e of results(); track e.id) {
              <li>
                <button type="button" class="option" [class.current]="e.id === selected()" [attr.aria-current]="e.id === selected() ? 'true' : null"
                  (click)="choose(e)">
                  <app-muscle-map class="thumb" view="auto" [primary]="e.primaryMuscle" [secondary]="e.secondaryMuscles" />
                  <span class="text">
                    <strong>{{ e.name }}</strong>
                    <span class="muscles">{{ muscleText(e) }}</span>
                    <span class="equipment">{{ equipment[e.equipment] }}</span>
                  </span>
                  @if (e.id === selected()) {
                    <app-icon name="check" [size]="18" />
                  }
                </button>
              </li>
            }
          </ul>
        }
      </div>
    </dialog>
  `,
  styles: `
    .picker {
      width: min(100% - 24px, 560px);
      max-height: min(100dvh - 48px, 760px);
      padding: 0;
      border: 1px solid var(--border);
      border-radius: 24px;
      background: var(--surface);
      color: var(--text);

      &::backdrop {
        background: rgba(0, 0, 0, 0.5);
      }
    }
    .sheet {
      display: flex;
      flex-direction: column;
      gap: 12px;
      max-height: inherit;
      padding: 16px;

      > header,
      > .input,
      > .filters {
        flex: none;
      }
    }
    header {
      display: flex;
      align-items: center;
      justify-content: space-between;

      h2 {
        font-size: 1.25rem;
        font-weight: 700;
      }
    }
    .filters {
      display: flex;
      gap: 6px;
      margin: 0 -16px;
      padding: 0 16px 4px;
      overflow-x: auto;
      scrollbar-width: none;

      @media (min-width: 600px) {
        flex-wrap: wrap;
        margin: 0;
        padding: 0;
        overflow: visible;
      }
    }
    .chip {
      flex: none;
      cursor: pointer;

      &.on {
        background: var(--inverse);
        border-color: var(--inverse);
        color: var(--on-inverse);
      }
    }
    .state {
      padding: 24px 0;
      text-align: center;
    }
    .link {
      border: 0;
      background: none;
      font-weight: 600;
      text-decoration: underline;
    }
    .options {
      display: flex;
      flex: 1;
      flex-direction: column;
      gap: 4px;
      min-height: 0;
      margin: 0 -8px;
      padding: 0;
      overflow-y: auto;
      list-style: none;
    }
    .option {
      display: flex;
      align-items: center;
      gap: 12px;
      width: 100%;
      padding: 8px;
      border: 0;
      border-radius: 16px;
      background: none;
      text-align: left;
      --muscle-gap: var(--surface);

      &:hover,
      &.current {
        background: var(--surface-2);
        --muscle-gap: var(--surface-2);
      }
    }
    .thumb {
      flex: none;
      width: 40px;
      height: 64px;
    }
    .text {
      display: flex;
      flex: 1;
      flex-direction: column;
      min-width: 0;

      strong {
        font-weight: 600;
      }
    }
    .muscles,
    .equipment {
      overflow: hidden;
      font-size: 0.8125rem;
      color: var(--text-3);
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .equipment {
      font-size: 0.75rem;
    }
  `,
})
export class ExercisePickerComponent {
  protected readonly catalog = inject(CatalogService);

  readonly open = model(false);
  readonly selected = input<string | null>(null);
  readonly heading = input('Choose exercise');
  /** Muscle filter applied when the picker opens. */
  readonly initialMuscle = input<Muscle | null>(null);
  readonly picked = output<CatalogExercise>();

  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly search = viewChild.required<ElementRef<HTMLInputElement>>('search');

  protected readonly muscles = MUSCLES;
  protected readonly labels = MUSCLE_LABELS;
  protected readonly equipment = EQUIPMENT_LABELS;
  protected readonly query = signal('');
  protected readonly muscle = signal<Muscle | null>(null);

  protected readonly results = computed(() => {
    const words = normalize(this.query()).split(' ').filter(Boolean);
    const muscle = this.muscle();
    return (this.catalog.list.value() ?? []).filter((e) => {
      if (muscle && e.primaryMuscle !== muscle) return false;
      if (!words.length) return true;
      const haystack = normalize([e.name, ...e.aliases, MUSCLE_LABELS[e.primaryMuscle], e.equipment].join(' '));
      return words.every((w) => haystack.includes(w));
    });
  });

  constructor() {
    afterNextRender(() => {
      const dialog = this.dialog().nativeElement;
      dialog.addEventListener('click', (event) => {
        if (event.target === dialog) this.open.set(false);
      });
    });
    effect(() => {
      const dialog = this.dialog().nativeElement;
      if (this.open() && !dialog.open) {
        this.query.set('');
        this.muscle.set(untracked(this.initialMuscle));
        dialog.showModal();
        this.search().nativeElement.focus();
      } else if (!this.open() && dialog.open) {
        dialog.close();
      }
    });
  }

  protected muscleText(e: CatalogExercise): string {
    return formatMuscles(e.primaryMuscle, e.secondaryMuscles);
  }

  protected choose(e: CatalogExercise): void {
    this.picked.emit(e);
    this.open.set(false);
  }
}
