import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

import { Role } from '../../../core/models/user.model';
import { AuthService } from '../../../core/services/auth.service';
import { NotificationService } from '../../../core/services/notification.service';
import { getFormErrorMessage } from '../../../core/utils/form-errors';

type FieldName = 'name' | 'email' | 'password' | 'licenseNumber' | 'employeeCode';

/**
 * Creates a user (fleet managers only, from the users screen).
 * A DRIVER needs a license number; a FLEET_MANAGER needs an employee code. Password: at least 6 characters.
 * It uses POST /users, which does not sign the new user in, so the manager's session is untouched.
 */
@Component({
  selector: 'app-user-form',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
    TranslatePipe,
  ],
  templateUrl: './user-form.component.html',
  styleUrl: './user-form.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UserFormComponent {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly notifications = inject(NotificationService);
  private readonly translate = inject(TranslateService);

  protected readonly saving = signal(false);
  protected readonly hidePassword = signal(true);

  protected readonly roles = Object.values(Role);
  protected readonly Role = Role;

  protected readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(120)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(150)]],
    password: ['', [Validators.required, Validators.minLength(6), Validators.maxLength(100)]],
    role: [Role.DRIVER],
    licenseNumber: ['', [Validators.required, Validators.maxLength(30)]],
    employeeCode: [''],
  });

  /** Current role, as a signal so the template can switch the identification field. */
  protected readonly role = signal<Role>(Role.DRIVER);

  constructor() {
    this.form.controls.role.valueChanges.pipe(takeUntilDestroyed()).subscribe((role) => {
      this.role.set(role);
      this.applyRole(role);
    });
  }

  protected errorOf(name: FieldName): string {
    return getFormErrorMessage(this.form.controls[name], this.translate);
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.getRawValue();
    const isDriver = value.role === Role.DRIVER;
    const name = value.name.trim();
    this.saving.set(true);
    this.authService
      .register({
        name,
        email: value.email.trim(),
        password: value.password,
        role: value.role,
        licenseNumber: isDriver ? value.licenseNumber.trim() : null,
        employeeCode: isDriver ? null : value.employeeCode.trim(),
      })
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.notifications.success('users.created', { name });
          void this.router.navigate(['/users']);
        },
        error: (error: unknown) => {
          this.saving.set(false);
          this.notifications.error(error, 'users.saveError');
        },
      });
  }

  /** Only the identification field of the chosen role is required. */
  private applyRole(role: Role): void {
    const { licenseNumber, employeeCode } = this.form.controls;
    if (role === Role.DRIVER) {
      licenseNumber.setValidators([Validators.required, Validators.maxLength(30)]);
      employeeCode.clearValidators();
      employeeCode.reset('');
    } else {
      employeeCode.setValidators([Validators.required, Validators.maxLength(30)]);
      licenseNumber.clearValidators();
      licenseNumber.reset('');
    }
    licenseNumber.updateValueAndValidity();
    employeeCode.updateValueAndValidity();
  }
}
