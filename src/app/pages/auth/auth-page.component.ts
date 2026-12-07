import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth.service';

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

  protected readonly form = this.fb.group({
    name: [''],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8)]],
    confirm: [''],
  });

  protected readonly visible = signal({ password: false, confirm: false });

  protected toggle(field: 'password' | 'confirm'): void {
    this.visible.update((v) => ({ ...v, [field]: !v[field] }));
  }

  protected invalid(field: 'name' | 'email' | 'password' | 'confirm'): boolean {
    const control = this.form.controls[field];
    if (field === 'name') return this.signup() && this.submitted() && !control.value.trim();
    if (field === 'confirm') return this.signup() && this.submitted() && control.value !== this.form.controls.password.value;
    return this.submitted() && control.invalid;
  }

  protected async submit(): Promise<void> {
    this.submitted.set(true);
    this.message.set(null);
    const { name, email, password } = this.form.getRawValue();
    if (this.form.invalid || this.invalid('name') || this.invalid('confirm')) return;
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
