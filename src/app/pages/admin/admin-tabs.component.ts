import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

@Component({
  selector: 'app-admin-tabs',
  imports: [RouterLink, RouterLinkActive],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nav aria-label="Admin sections">
      <a routerLink="/admin" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }" ariaCurrentWhenActive="page">Users</a>
      <a routerLink="/admin/exercises" routerLinkActive="active" ariaCurrentWhenActive="page">Exercises</a>
    </nav>
  `,
  styles: `
    nav {
      display: inline-flex;
      gap: 4px;
      padding: 4px;
      border: 1px solid var(--border);
      border-radius: 999px;
      background: var(--surface);
    }
    a {
      padding: 8px 16px;
      border-radius: 999px;
      color: var(--text-3);
      font-size: 0.875rem;
      font-weight: 600;
      text-decoration: none;

      &.active {
        background: var(--inverse);
        color: var(--on-inverse);
      }
    }
  `,
})
export class AdminTabsComponent {}
