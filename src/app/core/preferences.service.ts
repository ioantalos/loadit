import { Injectable, effect, signal } from '@angular/core';

const KEY = 'loadit:auto-rest';

@Injectable({ providedIn: 'root' })
export class PreferencesService {
  readonly autoRest = signal(this.read());

  constructor() {
    effect(() => {
      try {
        localStorage.setItem(KEY, String(this.autoRest()));
      } catch {
        // storage unavailable (private mode): the choice applies for this visit only
      }
    });
  }

  private read(): boolean {
    try {
      return localStorage.getItem(KEY) === 'true';
    } catch {
      return false;
    }
  }
}
