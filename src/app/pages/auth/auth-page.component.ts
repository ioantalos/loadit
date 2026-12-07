import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth.service';

type Field = 'name' | 'email' | 'password' | 'confirm';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

@Component({
  selector: 'app-auth-page',
  imports: [ReactiveFormsModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './auth-page.component.html',
  styleUrl: './auth-page.component.scss',
})
export class AuthPageComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly fb = inject(NonNullableFormBuilder);

  readonly mode = input<'login' | 'signup'>('login');
  protected readonly signup = computed(() => this.mode() === 'signup');
  protected readonly busy = signal<'form' | 'google' | null>(null);
  readonly error = input<string>('');
  protected readonly message = linkedSignal<string | null>(() =>
    this.error() ? 'Google sign-in failed. Please try again or use your email and password.' : null,
  );
  protected readonly submitted = signal(false);
  protected readonly sentTo = signal<string | null>(null);

  protected readonly form = this.fb.group({ name: '', email: '', password: '', confirm: '' });
  private readonly changes = toSignal(this.form.events);

  protected readonly errors = computed(() => {
    this.changes();
    const signup = this.signup();
    const { name, email, password, confirm } = this.form.getRawValue();
    return {
      name: !signup ? '' : !name.trim() ? 'Please enter your name.' : name.trim().length > 60 ? 'Use at most 60 characters.' : '',
      email: !email.trim()
        ? 'Please enter your email.'
        : !EMAIL.test(email.trim())
          ? 'Please enter a valid email address.'
          : '',
      password: !password
        ? 'Please enter your password.'
        : signup && password.length < 8
          ? 'Use at least 8 characters.'
          : password.length > 128
            ? 'Use at most 128 characters.'
            : '',
      confirm: !signup ? '' : !confirm ? 'Please confirm your password.' : confirm !== password ? 'Passwords don’t match.' : '',
    };
  });
  protected readonly valid = computed(() => Object.values(this.errors()).every((e) => !e));

  protected readonly visible = signal({ password: false, confirm: false });

  protected toggle(field: 'password' | 'confirm'): void {
    this.visible.update((v) => ({ ...v, [field]: !v[field] }));
  }

  protected shown(field: Field): string {
    const error = this.errors()[field];
    const control = this.form.controls[field];
    const typedConfirm =
      field === 'confirm' && control.dirty && control.value.length >= this.form.controls.password.value.length;
    return error && (control.touched || this.submitted() || typedConfirm) ? error : '';
  }

  protected async submit(): Promise<void> {
    this.submitted.set(true);
    this.message.set(null);
    const { name, email, password } = this.form.getRawValue();
    if (!this.valid()) return;
    this.busy.set('form');
    const result = this.signup()
      ? await this.auth.signUp(name.trim(), email.trim(), password)
      : await this.auth.signIn(email.trim(), password);
    this.busy.set(null);
    if (result.ok === 'verify') this.sentTo.set(result.email);
    else if (result.ok) await this.router.navigateByUrl('/');
    else this.message.set(result.message);
  }

  protected async google(): Promise<void> {
    this.message.set(null);
    this.busy.set('google');
    const result = await this.auth.signInWithGoogle();
    if (result.ok === false) {
      this.busy.set(null);
      this.message.set(result.message);
    }
  }
}
