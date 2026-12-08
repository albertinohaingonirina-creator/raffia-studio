import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import {
  FormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-profile',
  imports: [ReactiveFormsModule, MatIconModule],
  templateUrl: './profile.component.html',
  styleUrl: './profile.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProfileComponent {
  readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);
  private readonly fb = inject(FormBuilder);
  private readonly toast = inject(ToastService);

  readonly savingProfile = signal(false);
  readonly savingPassword = signal(false);
  readonly avatarPreview = signal<string>(this.auth.user()?.avatarUrl || '');
  readonly showPasswords = signal(false);

  readonly initials = computed(() => {
    const name = this.auth.user()?.nomComplet || this.auth.user()?.email || 'RS';
    const parts = name.trim().split(/\s+/);
    return parts.length >= 2
      ? `${parts[0][0]}${parts[1][0]}`.toUpperCase()
      : name.slice(0, 2).toUpperCase();
  });

  readonly profileForm = this.fb.nonNullable.group({
    nomComplet: [this.auth.user()?.nomComplet || '', [Validators.required]],
  });

  readonly passwordForm = this.fb.nonNullable.group({
    currentPassword: ['', [Validators.required]],
    newPassword: ['', [Validators.required, Validators.minLength(6)]],
    confirmPassword: ['', [Validators.required]],
  });

  onAvatarSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      this.toast.error('Format invalide', 'Veuillez sélectionner une image (PNG, JPG, WebP).');
      return;
    }

    this.resizeImageToDataUrl(file, 160)
      .then((dataUrl) => this.avatarPreview.set(dataUrl))
      .catch(() => this.toast.error('Erreur image', 'Impossible de traiter cette image.'));
  }

  removeAvatar(): void {
    this.avatarPreview.set('');
  }

  async onSaveProfile(): Promise<void> {
    if (this.profileForm.invalid) {
      this.profileForm.markAllAsTouched();
      return;
    }

    this.savingProfile.set(true);
    try {
      const updated = await this.api.updateProfile({
        nomComplet: this.profileForm.controls.nomComplet.value.trim(),
        avatarUrl: this.avatarPreview(),
      });
      this.auth.updateStoredUser(updated);
      this.toast.success('Profil mis à jour', 'Votre nom et votre photo ont été enregistrés.');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erreur lors de la mise à jour.';
      this.toast.error('Erreur Profil', msg);
    } finally {
      this.savingProfile.set(false);
    }
  }

  async onChangePassword(): Promise<void> {
    if (this.passwordForm.invalid) {
      this.passwordForm.markAllAsTouched();
      this.toast.warning('Champs incomplets', 'Le nouveau mot de passe doit contenir au moins 6 caractères.');
      return;
    }

    const { currentPassword, newPassword, confirmPassword } = this.passwordForm.getRawValue();
    if (newPassword !== confirmPassword) {
      this.toast.error('Confirmation invalide', 'Les deux nouveaux mots de passe ne correspondent pas.');
      return;
    }

    this.savingPassword.set(true);
    try {
      await this.api.changePassword({ currentPassword, newPassword });
      this.passwordForm.reset();
      this.toast.success('Mot de passe modifié', 'Votre nouveau mot de passe est actif.');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Impossible de modifier le mot de passe.';
      this.toast.error('Erreur sécurité', msg);
    } finally {
      this.savingPassword.set(false);
    }
  }

  private resizeImageToDataUrl(file: File, size: number): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext('2d');
          if (!ctx) return reject(new Error('Canvas indisponible'));

          const minSide = Math.min(img.width, img.height);
          const sx = (img.width - minSide) / 2;
          const sy = (img.height - minSide) / 2;
          ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
          resolve(canvas.toDataURL('image/jpeg', 0.78));
        };
        img.onerror = reject;
        img.src = String(reader.result);
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }
}