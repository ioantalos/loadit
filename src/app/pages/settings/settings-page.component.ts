import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { PreferencesService } from '../../core/preferences.service';
import { ThemeService, type ThemeMode } from '../../core/theme.service';
import { IconComponent } from '../../shared/ui/icon.component';
import { SegmentedComponent, type SegmentOption } from '../../shared/ui/segmented.component';

@Component({
  selector: 'app-settings-page',
  imports: [IconComponent, SegmentedComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <header class="page-head">
        <div>
          <p class="eyebrow">Account</p>
          <h1>Settings</h1>
        </div>
      </header>

      @if (auth.user(); as user) {
        <section class="card profile" aria-label="Profile">
          <span class="avatar" aria-hidden="true">{{ user.name.charAt(0).toUpperCase() }}</span>
          <div>
            <strong>{{ user.name }}</strong>
            <span class="muted">{{ user.email }}</span>
          </div>
        </section>
      }

      <section class="card" aria-labelledby="appearance">
        <h2 id="appearance" class="eyebrow">Appearance</h2>
        <app-segmented [options]="themes" [(value)]="theme.mode" label="Theme" />
      </section>

      <section class="card" aria-labelledby="workout">
        <h2 id="workout" class="eyebrow">Workout</h2>
        <div class="option">
          <div>
            <strong id="auto-rest-label">Auto-start rest timer</strong>
            <span class="muted" id="auto-rest-hint">Start the rest stopwatch when you tick a set as done.</span>
          </div>
          <button type="button" class="switch" role="switch" [attr.aria-checked]="prefs.autoRest()"
            aria-labelledby="auto-rest-label" aria-describedby="auto-rest-hint" (click)="prefs.autoRest.set(!prefs.autoRest())">
            <span></span>
          </button>
        </div>
      </section>

      <section class="card" aria-labelledby="units">
        <h2 id="units" class="eyebrow">Units</h2>
        <p class="muted">Weights are in kilograms.</p>
      </section>

      <button type="button" class="btn secondary block" [disabled]="signingOut()" (click)="signOut()">
        <app-icon name="logout" [size]="18" /> {{ signingOut() ? 'Signing out…' : 'Sign out' }}
      </button>
    </div>
  `,
  styles: `
    .card {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .profile {
      flex-direction: row;
      align-items: center;
      gap: 16px;

      div {
        display: flex;
        flex-direction: column;
        min-width: 0;
      }

      strong {
        font-size: 1.125rem;
      }

      .muted {
        overflow: hidden;
        text-overflow: ellipsis;
      }
    }
    .option {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;

      div {
        display: flex;
        flex-direction: column;
        gap: 2px;
      }

      .muted {
        font-size: 0.875rem;
      }
    }
    .switch {
      position: relative;
      flex: none;
      width: 52px;
      height: 32px;
      padding: 0;
      border: 1.5px solid var(--border-strong);
      border-radius: 999px;
      background: var(--surface-2);
      transition: background-color 0.15s ease, border-color 0.15s ease;

      span {
        position: absolute;
        top: 3px;
        left: 3px;
        width: 23px;
        height: 23px;
        border-radius: 50%;
        background: var(--text-3);
        transition: transform 0.15s ease, background-color 0.15s ease;
      }

      &[aria-checked='true'] {
        background: var(--inverse);
        border-color: var(--inverse);

        span {
          background: var(--on-inverse);
          transform: translateX(20px);
        }
      }
    }
    .avatar {
      display: grid;
      place-items: center;
      flex: none;
      width: 52px;
      height: 52px;
      border-radius: 50%;
      background: var(--inverse);
      color: var(--on-inverse);
      font-size: 1.25rem;
      font-weight: 700;
    }
  `,
})
export class SettingsPageComponent {
  protected readonly auth = inject(AuthService);
  protected readonly theme = inject(ThemeService);
  protected readonly prefs = inject(PreferencesService);
  private readonly router = inject(Router);
  protected readonly signingOut = signal(false);

  protected readonly themes: SegmentOption<ThemeMode>[] = [
    { value: 'system', label: 'System' },
    { value: 'light', label: 'Light' },
    { value: 'dark', label: 'Dark' },
  ];

  protected async signOut(): Promise<void> {
    this.signingOut.set(true);
    await this.auth.signOut();
    await this.router.navigateByUrl('/login');
  }
}
