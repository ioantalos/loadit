import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService, plansUrl } from '../../core/api.service';
import { errorMessage } from '../../core/http';
import type { AdminUser, PlanSummary } from '../../shared/validation/api.types';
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
  /** Set on admin routes: manage this user's plans instead of your own. */
  readonly userId = input<string>();
  protected readonly plans = httpResource<PlanSummary[]>(() => plansUrl(this.userId()));
  protected readonly member = httpResource<AdminUser>(() => {
    const id = this.userId();
    return id ? `/api/admin/users/${id}` : undefined;
  });
  protected readonly base = computed(() => {
    const id = this.userId();
    return id ? ['/admin/users', id, 'plans'] : ['/plans'];
  });
  protected readonly busy = signal<string | null>(null);
  protected readonly confirm = signal<string | null>(null);
  protected readonly error = signal<string | null>(null);

  protected async activate(id: string): Promise<void> {
    await this.run(id, () => this.api.activatePlan(id, this.userId()));
  }

  protected async remove(id: string): Promise<void> {
    this.confirm.set(null);
    await this.run(id, () => this.api.deletePlan(id, this.userId()));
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
