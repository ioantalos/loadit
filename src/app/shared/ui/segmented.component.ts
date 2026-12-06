import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
}

@Component({
  selector: 'app-segmented',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { role: 'radiogroup', '[attr.aria-label]': 'label()' },
  template: `
    @for (option of options(); track option.value) {
      <button type="button" role="radio" [attr.aria-checked]="option.value === value()"
        [class.active]="option.value === value()" (click)="value.set(option.value)">
        {{ option.label }}
      </button>
    }
  `,
  styles: `
    :host {
      display: flex;
      gap: 4px;
      padding: 4px;
      border-radius: 999px;
      background: var(--surface-2);
      border: 1px solid var(--border);
    }
    button {
      flex: 1;
      min-height: 36px;
      padding: 0 14px;
      border: 0;
      border-radius: 999px;
      background: transparent;
      color: var(--text-3);
      font-size: 0.8125rem;
      font-weight: 600;
      white-space: nowrap;
      transition: background-color 0.15s ease, color 0.15s ease;
    }
    .active {
      background: var(--surface);
      color: var(--text);
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.12);
    }
  `,
})
export class SegmentedComponent<T extends string> {
  readonly options = input.required<SegmentOption<T>[]>();
  readonly label = input.required<string>();
  readonly value = model.required<T>();
}
