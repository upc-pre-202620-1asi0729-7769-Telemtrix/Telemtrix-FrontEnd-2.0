import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';

import { environment } from '../../../environments/environment';
import { AuthenticatedUser, SignInRequest, SignUpRequest } from '../models/auth.model';
import { Role, User } from '../models/user.model';

const STORAGE_KEY = 'motus.auth';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);

  private readonly tokensUrl = `${environment.apiUrl}/tokens`;
  private readonly usersUrl = `${environment.apiUrl}/users`;

  /** The signed-in user (profile + JWT), or null. Restored from localStorage on startup. */
  readonly currentUser = signal<AuthenticatedUser | null>(this.loadFromStorage());

  readonly isAuthenticated = computed(() => this.currentUser() !== null);

  /** POST /tokens. On success the session is stored and the signal updated. */
  login(request: SignInRequest): Observable<AuthenticatedUser> {
    return this.http.post<AuthenticatedUser>(this.tokensUrl, request).pipe(
      tap((user) => {
        this.saveToStorage(user);
        this.currentUser.set(user);
      }),
    );
  }

  /** POST /users (public). Registering does not sign the user in. */
  register(request: SignUpRequest): Observable<User> {
    return this.http.post<User>(this.usersUrl, request);
  }

  /** Clears the stored session and the signal. Navigation is up to the caller. */
  logout(): void {
    this.removeFromStorage();
    this.currentUser.set(null);
  }

  hasRole(role: Role): boolean {
    return this.currentUser()?.role === role;
  }

  hasAnyRole(roles: readonly Role[]): boolean {
    const current = this.currentUser();
    return current !== null && roles.includes(current.role);
  }

  getToken(): string | null {
    return this.currentUser()?.token ?? null;
  }

  private loadFromStorage(): AuthenticatedUser | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return null;
      }
      const user = JSON.parse(raw) as AuthenticatedUser;
      if (!user?.token || this.isTokenExpired(user.token)) {
        this.removeFromStorage();
        return null;
      }
      return user;
    } catch {
      this.removeFromStorage();
      return null;
    }
  }

  private saveToStorage(user: AuthenticatedUser): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(user));
    } catch {
      // Storage can be unavailable (private mode, quota). The session then lasts until the page closes.
    }
  }

  private removeFromStorage(): void {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Nothing to clean up.
    }
  }

  /** Reads the "exp" claim (seconds since epoch). A token that cannot be decoded is treated as expired. */
  private isTokenExpired(token: string): boolean {
    try {
      const payload = token.split('.')[1];
      const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
      const json = decodeURIComponent(
        atob(base64)
          .split('')
          .map((char) => '%' + char.charCodeAt(0).toString(16).padStart(2, '0'))
          .join(''),
      );
      const { exp } = JSON.parse(json) as { exp?: number };
      return typeof exp === 'number' ? exp * 1000 <= Date.now() : false;
    } catch {
      return true;
    }
  }
}
