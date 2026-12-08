import { isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  OnInit,
  PLATFORM_ID,
  computed,
  inject,
  signal,
} from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import {
  NavigationEnd,
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
} from '@angular/router';
import { filter } from 'rxjs';
import { AppNotification, PermissionKey, formatDateFr } from '../../../core/models/raffia.models';
import { ApiService } from '../../../core/services/api.service';
import { AuthService } from '../../../core/services/auth.service';
import { ConfirmDialogService } from '../../../core/services/confirm-dialog.service';
import { LoadingService } from '../../../core/services/loading.service';
import { NotificationService } from '../../../core/services/notification.service';
import { ToastService } from '../../../core/services/toast.service';
import { ConfirmDialogComponent } from '../confirm-dialog/confirm-dialog.component';
import { ToastContainerComponent } from '../toast-container/toast-container.component';

interface NavItem {
  label: string;
  route: string;
  icon: string;
  permissions: readonly PermissionKey[];
}

const ALL_NAV_ITEMS: NavItem[] = [
  { label: 'Tableau de bord', route: '/dashboard', icon: 'dashboard', permissions: ['DASHBOARD_VIEW'] },
  { label: 'Demandes Gabarits', route: '/demandes', icon: 'assignment', permissions: ['DEMANDES_VIEW'] },
  { label: 'Conception 2D', route: '/conception', icon: 'architecture', permissions: ['CONCEPTION_VIEW'] },
  { label: 'Découpe', route: '/decoupe', icon: 'content_cut', permissions: ['DECOUPE_VIEW'] },
  { label: 'Conception 3D & Moules', route: '/moules', icon: 'view_in_ar', permissions: ['MOULES_VIEW'] },
  { label: 'Surface Bontex', route: '/surface-bontex', icon: 'square_foot', permissions: ['BONTEX_VIEW'] },
  { label: 'Administration', route: '/admin', icon: 'admin_panel_settings', permissions: ['ADMIN_VIEW', 'ADMIN_USERS_MANAGE', 'ADMIN_MATRIX_MANAGE'] },
  { label: 'Mon compte', route: '/mon-compte', icon: 'person', permissions: [] },
];

@Component({
  selector: 'app-layout',
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    MatIconModule,
    ToastContainerComponent,
    ConfirmDialogComponent,
  ],
  templateUrl: './layout.component.html',
  styleUrl: './layout.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LayoutComponent implements OnInit, OnDestroy {
  readonly auth = inject(AuthService);
  readonly notifSvc = inject(NotificationService);
  readonly loader = inject(LoadingService);
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly confirm = inject(ConfirmDialogService);
  private readonly toast = inject(ToastService);
  private readonly platformId = inject(PLATFORM_ID);

  private readonly COLLAPSE_KEY = 'raffia_sidebar_collapsed';
  private pollTimer: ReturnType<typeof setInterval> | null = null;

  readonly mobileMenuOpen = signal(false);
  readonly sidebarCollapsed = signal(this.loadCollapsedState());
  readonly notifPanelOpen = signal(false);
  readonly loggingOut = signal(false);
  readonly currentUrl = signal(this.router.url);

  readonly visibleNavItems = computed(() => {
    const perms = this.auth.permissions();
    return ALL_NAV_ITEMS.filter(
      (item) => item.permissions.length === 0 || item.permissions.some((p) => perms.includes(p))
    );
  });

  readonly currentSectionTitle = computed(() => {
    const url = this.currentUrl();
    if (url.startsWith('/dashboard/kpi')) return 'Détail Indicateur';
    const match = ALL_NAV_ITEMS.find((i) => url.startsWith(i.route));
    return match ? match.label : 'Espace de travail';
  });

  readonly userInitials = computed(() => {
    const name = this.auth.user()?.nomComplet?.trim() || this.auth.user()?.email || 'RS';
    const parts = name.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  });

  constructor() {
    this.router.events
      .pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd))
      .subscribe((e) => {
        this.currentUrl.set(e.urlAfterRedirects);
        this.notifPanelOpen.set(false);
      });
  }

  ngOnInit(): void {
    void this.syncPermissionsAndNotifs();
    if (isPlatformBrowser(this.platformId)) {
      this.pollTimer = setInterval(() => {
        void this.notifSvc.refresh();
      }, 90000);
    }
  }

  private async syncPermissionsAndNotifs(): Promise<void> {
    const matrix = await this.api.getRoleMatrix().catch(() => null);
    if (isPlatformBrowser(this.platformId) && matrix) {
      localStorage.setItem('raffia_access_matrix', JSON.stringify(matrix));
    }
    await this.auth.refreshSession();
    await this.notifSvc.refresh();
  }

  ngOnDestroy(): void {
    if (this.pollTimer !== null) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
  }

  private loadCollapsedState(): boolean {
    if (!isPlatformBrowser(this.platformId)) return false;
    return localStorage.getItem(this.COLLAPSE_KEY) === 'true';
  }

  toggleCollapse(): void {
    this.sidebarCollapsed.update((prev) => {
      const next = !prev;
      if (isPlatformBrowser(this.platformId)) {
        localStorage.setItem(this.COLLAPSE_KEY, String(next));
      }
      return next;
    });
  }

  toggleMobileMenu(): void {
    this.mobileMenuOpen.update((v) => !v);
  }

  closeMobileMenu(): void {
    this.mobileMenuOpen.set(false);
  }

  toggleNotifPanel(): void {
    this.notifPanelOpen.update((v) => {
      const next = !v;
      if (next) void this.notifSvc.refresh();
      return next;
    });
  }

  closeNotifPanel(): void {
    this.notifPanelOpen.set(false);
  }

  notifIcon(type: AppNotification['type']): string {
    switch (type) {
      case 'success':
        return 'check_circle';
      case 'warning':
        return 'warning_amber';
      case 'danger':
        return 'error';
      default:
        return 'notifications';
    }
  }

  formatDate(ts: string): string {
    return formatDateFr(ts);
  }

  async onLogout(): Promise<void> {
    if (this.loggingOut()) return;

    const accepted = await this.confirm.open({
      title: 'Se déconnecter de Raffia Studio ?',
      message: 'Votre session en cours sera fermée et vous devrez vous authentifier à nouveau.',
      confirmLabel: 'Se déconnecter',
      cancelLabel: 'Rester connecté',
      variant: 'danger',
    });

    if (!accepted) return;

    this.loggingOut.set(true);
    try {
      await this.auth.logout();
      this.toast.info('Session fermée', 'À bientôt sur Raffia Studio.');
    } finally {
      this.loggingOut.set(false);
    }
  }
}