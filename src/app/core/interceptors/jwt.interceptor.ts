import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';

import { environment } from '../../../environments/environment';
import { AuthService } from '../services/auth.service';
import { getStoredLanguage } from '../services/language.service';

/**
 * Note: this interceptor also sees the translation file requests, so it must not inject
 * LanguageService/TranslateService (circular dependency); it reads the language with getStoredLanguage().
 *
 * Calls to the Motus API get:
 *  - "Accept-Language" with the current UI language, so backend messages come back localized;
 *  - "Authorization: Bearer <token>" when there is a session (not on the sign-in call).
 * On a 401 from any protected endpoint it clears the session and sends the user to /login.
 * The sign-in call itself is left alone: its 401 means "wrong credentials" and the login form shows it.
 */
export const jwtInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);
  const router = inject(Router);

  const isApiRequest = req.url.startsWith(environment.apiUrl);
  const isSignIn = req.url.startsWith(`${environment.apiUrl}/tokens`);

  let request = req;
  if (isApiRequest) {
    const headers: Record<string, string> = { 'Accept-Language': getStoredLanguage() };
    const token = authService.getToken();
    if (token && !isSignIn) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    request = req.clone({ setHeaders: headers });
  }

  return next(request).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && error.status === 401 && isApiRequest && !isSignIn) {
        authService.logout();
        if (!router.url.startsWith('/login')) {
          void router.navigate(['/login'], { queryParams: { returnUrl: router.url } });
        }
      }
      return throwError(() => error);
    }),
  );
};
