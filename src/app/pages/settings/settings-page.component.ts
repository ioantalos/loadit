import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import * as z from 'zod/mini';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { errorMessage } from '../../core/http';
import type { Profile } from '../../shared/validation/api.types';
import { profileInput } from '../../shared/validation/gym.schema';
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
        <div class="option">
          <div>
            <strong id="pin-timer-label">Pin timer bar</strong>
            <span class="muted" id="pin-timer-hint">Keep the timer bar above Finish workout instead of floating at the bottom.</span>
          </div>
          <button type="button" class="switch" role="switch" [attr.aria-checked]="prefs.timerPinned()"
            aria-labelledby="pin-timer-label" aria-describedby="pin-timer-hint" (click)="prefs.timerPinned.set(!prefs.timerPinned())">
            <span></span>
          </button>
        </div>
      </section>

      <section class="card" aria-labelledby="body">
        <h2 id="body" class="eyebrow">Body</h2>
        <label class="field">
          <span>Body weight (kg)</span>
          <input class="input" type="number" inputmode="decimal" min="20" max="400" step="any" placeholder="e.g. 78"
            aria-describedby="body-hint body-status" [value]="profile.value()?.bodyWeight ?? ''" [disabled]="!profile.hasValue()"
            (change)="saveBodyWeight($any($event.target).value)" />
        </label>
        <p class="muted hint" id="body-hint">
          Counts toward the volume of bodyweight exercises like pull-ups and dips. Update it when your weight changes:
          finished workouts keep the weight they were logged with.
        </p>
        <div id="body-status" aria-live="polite">
          @if (bodyError(); as message) {
            <p class="form-error hint">{{ message }}</p>
          } @else if (bodySaved()) {
            <p class="hint">Saved</p>
          }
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
    .hint {
      font-size: 0.875rem;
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
  private readonly api = inject(ApiService);
  protected readonly signingOut = signal(false);

  protected readonly profile = httpResource<Profile>(() => '/api/profile');
  protected readonly bodySaved = signal(false);
  protected readonly bodyError = signal<string | null>(null);

  protected readonly themes: SegmentOption<ThemeMode>[] = [
    { value: 'system', label: 'System' },
    { value: 'light', label: 'Light' },
    { value: 'dark', label: 'Dark' },
  ];

  protected async saveBodyWeight(raw: string): Promise<void> {
    this.bodySaved.set(false);
    const value = raw.trim() === '' ? null : Number(raw.replace(',', '.'));
    const result = z.safeParse(profileInput, { bodyWeight: value !== null && Number.isFinite(value) ? value : NaN });
    if (!result.success) {
      this.bodyError.set(result.error.issues[0]?.message ?? 'Enter your body weight in kg.');
      return;
    }
    this.bodyError.set(null);
    try {
      this.profile.set(await this.api.updateProfile(result.data));
      this.bodySaved.set(true);
    } catch (err) {
      this.bodyError.set(errorMessage(err));
    }
  }

  protected async signOut(): Promise<void> {
    this.signingOut.set(true);
    await this.auth.signOut();
    await this.router.navigateByUrl('/login');
  }
}
