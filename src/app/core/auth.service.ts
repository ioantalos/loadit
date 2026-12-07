import { Injectable, computed, signal } from '@angular/core';
import { createAuthClient } from 'better-auth/client';

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  image?: string | null;
  role?: string;
}

type Result = { ok: true } | { ok: false; message: string } | { ok: 'verify'; email: string };

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly client = createAuthClient({ baseURL: location.origin, basePath: '/api/auth' });

  readonly user = signal<SessionUser | null>(null);
  readonly signedIn = computed(() => this.user() !== null);
  readonly isAdmin = computed(() => this.user()?.role === 'admin');
  readonly firstName = computed(() => this.user()?.name.split(' ')[0] ?? '');

  async load(): Promise<void> {
    try {
      const { data } = await this.client.getSession();
      this.user.set(data?.user ?? null);
    } catch {
      this.user.set(null);
    }
  }

  async signIn(email: string, password: string): Promise<Result> {
    const { data, error } = await this.client.signIn.email({ email, password, callbackURL: '/' });
    if (error?.status === 403) return { ok: 'verify', email };
    if (error || !data) return { ok: false, message: error?.message ?? 'Could not sign in.' };
    await this.load();
    return { ok: true };
  }

  async signUp(name: string, email: string, password: string): Promise<Result> {
    const { data, error } = await this.client.signUp.email({ name, email, password, callbackURL: '/' });
    if (error || !data) return { ok: false, message: error?.message ?? 'Could not create your account.' };
    return { ok: 'verify', email };
  }

  async signInWithGoogle(): Promise<Result> {
    const { error } = await this.client.signIn.social({ provider: 'google', callbackURL: '/', errorCallbackURL: '/login' });
    return error ? { ok: false, message: error.message ?? 'Google sign-in failed.' } : { ok: true };
  }

  async signOut(): Promise<void> {
    await this.client.signOut();
    this.user.set(null);
  }

  clear(): void {
    this.user.set(null);
  }
}
