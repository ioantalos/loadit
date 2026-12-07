import { Injectable, effect, signal, type WritableSignal } from '@angular/core';

function stored(key: string): WritableSignal<boolean> {
  const read = () => {
    try {
      return localStorage.getItem(key) === 'true';
    } catch {
      return false;
    }
  };
  const value = signal(read());
  effect(() => {
    try {
      localStorage.setItem(key, String(value()));
    } catch {
      // storage unavailable (private mode): the choice applies for this visit only
    }
  });
  return value;
}

@Injectable({ providedIn: 'root' })
export class PreferencesService {
  readonly autoRest = stored('loadit:auto-rest');
  readonly timerPinned = stored('loadit:timer-pinned');
}
