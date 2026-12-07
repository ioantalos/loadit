import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../core/auth.service';
import { IconComponent, type IconName } from '../shared/ui/icon.component';

interface NavItem {
  path: string;
  label: string;
  icon: IconName;
  exact: boolean;
}

@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './shell.component.html',
  styleUrl: './shell.component.scss',
})
export class ShellComponent {
  protected readonly auth = inject(AuthService);
  protected readonly nav = computed<NavItem[]>(() => [
    { path: '/', label: 'Today', icon: 'today', exact: true },
    { path: '/history', label: 'History', icon: 'history', exact: false },
    { path: '/progress', label: 'Progress', icon: 'progress', exact: false },
    { path: '/plans', label: 'Plans', icon: 'plans', exact: false },
    ...(this.auth.isAdmin() ? [{ path: '/admin', label: 'Admin', icon: 'users' as const, exact: false }] : []),
  ]);
}
