import { isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import {
  PermissionKey,
  ROLE_LABELS,
  User,
  UserRole,
  getEffectivePermissions,
} from '../models/raffia.models';
import { ApiService } from './api.service';

const TOKEN_KEY = 'raffia_studio_token';
const USER_KEY = 'raffia_studio_user';

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly isBrowser = isPlatformBrowser(this.platformId);

  private readonly _token = signal<string | null>(null);
  private readonly _user = signal<User | null>(null);

  readonly token = this._token.asReadonly();
  readonly user = this._user.asReadonly();
  readonly isAuthenticated = computed(() => Boolean(this._token() && this._user()));
  readonly userRole = computed<UserRole | null>(() => this._user()?.role ?? null);
  readonly userRoleLabel = computed(() => {
    const role = this.userRole();
    return role ? ROLE_LABELS[role] : '';
  });
  readonly permissions = computed<PermissionKey[]>(() =>
    getEffectivePermissions(this._user())
  );
  readonly isAdmin = computed(() => this.hasPermission('ADMIN_VIEW'));

  constructor() {
    this.restoreSession();
    this.api.registerUnauthorizedHandler(() => {
      this.clearSession();
      void this.router.navigate(['/login']);
    });
  }

  async login(email: string, password: string): Promise<User> {
    const result = await this.api.login({
      email: email.trim(),
      password,
    });

    if (!result.token || !result.user?.email) {
      throw new Error('Identifiants invalides ou session non retournée.');
    }

    this.persistSession(result.token, result.user);
    return result.user;
  }

  async refreshSession(): Promise<void> {
    if (!this._token()) return;
    try {
      const freshUser = await this.api.getMySession();
      if (freshUser?.email) {
        this.updateStoredUser(freshUser);
      }
    } catch {
      // Ignorer si hors ligne
    }
  }

  async logout(): Promise<void> {
    try {
      if (this._token()) {
        await this.api.logout();
      }
    } catch {
      // Déconnexion locale maintenue même si l'appel réseau échoue
    } finally {
      this.clearSession();
      await this.router.navigate(['/login']);
    }
  }

  updateStoredUser(updatedUser: User): void {
    const token = this._token();
    if (!token) return;
    this.persistSession(token, updatedUser);
  }

  hasRole(allowedRoles: readonly UserRole[]): boolean {
    const role = this.userRole();
    if (!role) return false;
    return allowedRoles.includes(role);
  }

  hasPermission(key: PermissionKey): boolean {
    return this.permissions().includes(key);
  }

  hasAnyPermission(keys: readonly PermissionKey[]): boolean {
    const current = this.permissions();
    return keys.some((k) => current.includes(k));
  }

  private persistSession(token: string, user: User): void {
    this._token.set(token);
    this._user.set(user);
    this.api.setSessionToken(token);
    if (this.isBrowser) {
      try {
        localStorage.setItem(TOKEN_KEY, token);
        localStorage.setItem(USER_KEY, JSON.stringify(user));
      } catch {
        // Stockage navigateur indisponible
      }
    }
  }

  private restoreSession(): void {
    if (!this.isBrowser) return;
    try {
      const savedToken = localStorage.getItem(TOKEN_KEY);
      const savedUser = localStorage.getItem(USER_KEY);
      if (savedToken && savedUser) {
        const parsedUser = JSON.parse(savedUser) as User;
        if (parsedUser?.email && parsedUser?.role) {
          this._token.set(savedToken);
          this._user.set(parsedUser);
          this.api.setSessionToken(savedToken);
        }
      }
    } catch {
      this.clearSession();
    }
  }

  private clearSession(): void {
    this._token.set(null);
    this._user.set(null);
    this.api.setSessionToken(null);
    if (this.isBrowser) {
      try {
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(USER_KEY);
      } catch {
        // Ignorer les erreurs de nettoyage
      }
    }
  }
}
