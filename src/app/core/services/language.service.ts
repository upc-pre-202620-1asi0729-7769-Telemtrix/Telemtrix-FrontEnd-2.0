import { Injectable, inject, signal } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';

export type AppLanguage = 'es' | 'en';

const STORAGE_KEY = 'motus.lang';
const DEFAULT_LANGUAGE: AppLanguage = 'es';

/**
 * Saved UI language (or the default). A plain function with no dependency injection on purpose:
 * the JWT interceptor uses it, and it must not inject LanguageService / TranslateService, because the
 * translation loader itself goes through the interceptor (that would be a circular dependency).
 */
export function getStoredLanguage(): AppLanguage {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored === 'es' || stored === 'en' ? stored : DEFAULT_LANGUAGE;
  } catch {
    return DEFAULT_LANGUAGE;
  }
}

/**
 * Keeps the UI language (es/en): applies it to ngx-translate, remembers it in localStorage
 * and exposes it as a signal (the JWT interceptor sends it as Accept-Language).
 * Injecting it anywhere (login, layout, interceptor) restores the saved language.
 */
@Injectable({ providedIn: 'root' })
export class LanguageService {
  private readonly translate = inject(TranslateService);

  readonly supported: readonly AppLanguage[] = ['es', 'en'];
  readonly current = signal<AppLanguage>(this.readStored());

  constructor() {
    this.apply(this.current());
  }

  use(language: AppLanguage): void {
    this.current.set(language);
    this.apply(language);
    try {
      localStorage.setItem(STORAGE_KEY, language);
    } catch {
      // Storage unavailable: the choice lasts until the page is closed.
    }
  }

  private apply(language: AppLanguage): void {
    this.translate.use(language);
    document.documentElement.lang = language;
  }

  private readStored(): AppLanguage {
    return getStoredLanguage();
  }
}
