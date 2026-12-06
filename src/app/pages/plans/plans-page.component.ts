import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { errorMessage } from '../../core/http';
import type { PlanSummary } from '../../shared/validation/api.types';
import { IconComponent } from '../../shared/ui/icon.component';

@Component({
  selector: 'app-plans-page',
  imports: [RouterLink, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './plans-page.component.html',
  styleUrl: './plans-page.component.scss',
})
export class PlansPageComponent {
  private readonly api = inject(ApiService);
  protected readonly plans = httpResource<PlanSummary[]>(() => '/api/plans');
  protected readonly busy = signal<string | null>(null);
  protected readonly confirm = signal<string | null>(null);
  protected readonly error = signal<string | null>(null);

  protected async activate(id: string): Promise<void> {
    await this.run(id, () => this.api.activatePlan(id));
  }

  protected async remove(id: string): Promise<void> {
    this.confirm.set(null);
    await this.run(id, () => this.api.deletePlan(id));
  }

  private async run(id: string, action: () => Promise<unknown>): Promise<void> {
    this.busy.set(id);
    this.error.set(null);
    try {
      await action();
      this.plans.reload();
    } catch (err) {
      this.error.set(errorMessage(err));
    } finally {
      this.busy.set(null);
    }
  }
}
