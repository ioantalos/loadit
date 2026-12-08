import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { relativeDay } from '../../core/dates';
import type { AdminUser } from '../../shared/validation/api.types';
import { IconComponent } from '../../shared/ui/icon.component';
import { AdminTabsComponent } from './admin-tabs.component';

@Component({
  selector: 'app-admin-users-page',
  imports: [RouterLink, IconComponent, AdminTabsComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './admin-users-page.component.html',
  styleUrl: './admin-users-page.component.scss',
})
export class AdminUsersPageComponent {
  protected readonly users = httpResource<AdminUser[]>(() => '/api/admin/users');
  protected readonly query = signal('');
  protected readonly relative = relativeDay;

  protected readonly filtered = computed(() => {
    const q = this.query().trim().toLowerCase();
    const list = this.users.value() ?? [];
    return q ? list.filter((u) => u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)) : list;
  });
}
