import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

import { Role } from '../../../core/models/user.model';
import { AuthService } from '../../../core/services/auth.service';
import { AppLanguage, LanguageService } from '../../../core/services/language.service';
import { NotificationService } from '../../../core/services/notification.service';
import { getFormErrorMessage } from '../../../core/utils/form-errors';

@Component({
  selector: 'app-login',
  imports: [
    ReactiveFormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
    TranslatePipe,
  ],
  templateUrl: './login.component.html',
  styleUrl: './login.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoginComponent {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly notifications = inject(NotificationService);
  private readonly translate = inject(TranslateService);
  protected readonly languageService = inject(LanguageService);

  protected readonly loading = signal(false);
  protected readonly hidePassword = signal(true);

  protected readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]],
  });

  constructor() {
    // Already signed in: go straight to the app.
    if (this.authService.isAuthenticated()) {
      void this.router.navigateByUrl(this.defaultUrl());
    }
  }

  protected errorOf(name: 'email' | 'password'): string {
    return getFormErrorMessage(this.form.controls[name], this.translate);
  }

  protected changeLanguage(language: AppLanguage): void {
    this.languageService.use(language);
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    const { email, password } = this.form.getRawValue();
    this.authService.login({ email: email.trim(), password }).subscribe({
      next: () => {
        this.loading.set(false);
        void this.router.navigateByUrl(this.targetUrl());
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.notifications.error(error, 'auth.error');
      },
    });
  }

  /** returnUrl (set by the guards / interceptor) when it is an internal path, otherwise the role default. */
  private targetUrl(): string {
    const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
    if (returnUrl && returnUrl.startsWith('/') && !returnUrl.startsWith('//') && !returnUrl.startsWith('/login')) {
      return returnUrl;
    }
    return this.defaultUrl();
  }

  /** Fleet managers land on the dashboard, drivers on the vehicle list. */
  private defaultUrl(): string {
    return this.authService.hasRole(Role.FLEET_MANAGER) ? '/dashboard' : '/vehicles';
  }
}
