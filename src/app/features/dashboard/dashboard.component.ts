import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { Router } from '@angular/router';
import {
  Demande,
  EMPTY_KPIS,
  KpiSummary,
  PermissionKey,
  formatDateFr,
} from '../../core/models/raffia.models';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { KpiTileComponent, KpiTileStyle } from './components/kpi-tile/kpi-tile.component';
import { WorkflowChartComponent } from './components/workflow-chart/workflow-chart.component';

export interface DashboardCardConfig {
  slug: string;
  label: string;
  value: number;
  hint: string;
  icon: string;
  style: KpiTileStyle;
  pulse?: boolean;
  directRoute?: string;
  directPermission?: PermissionKey;
}

@Component({
  selector: 'app-dashboard',
  imports: [MatIconModule, KpiTileComponent, WorkflowChartComponent],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardComponent implements OnInit {
  private readonly api = inject(ApiService);
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  readonly loading = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly lastUpdated = signal<Date | null>(null);

  readonly kpis = signal<KpiSummary>({ ...EMPTY_KPIS });
  readonly demandes = signal<Demande[]>([]);

  readonly formattedLastUpdated = computed(() =>
    this.lastUpdated() ? formatDateFr(this.lastUpdated()) : null
  );

  readonly totalDemandes = computed(() => this.demandes().length);

  readonly productionCards = computed<DashboardCardConfig[]>(() => {
    const k = this.kpis();
    return [
      {
        slug: 'created-today',
        label: "Créées aujourd'hui",
        value: k.createdToday,
        hint: 'Nouvelles demandes du jour',
        icon: 'today',
        style: 'warm',
      },
      {
        slug: 'in-conception',
        label: 'En conception 2D',
        value: k.inConception,
        hint: "Bureau d'Études actif",
        icon: 'architecture',
        style: 'light',
        directRoute: '/conception',
        directPermission: 'CONCEPTION_VIEW',
      },
      {
        slug: 'ready-decoupe',
        label: 'Prêtes découpe',
        value: k.readyForDecoupe,
        hint: 'Fichiers validés (5 min)',
        icon: 'check_circle',
        style: 'light',
        directRoute: '/decoupe',
        directPermission: 'DECOUPE_VIEW',
      },
      {
        slug: 'in-decoupe',
        label: 'En découpe',
        value: k.inDecoupe,
        hint: 'Atelier découpe actif',
        icon: 'content_cut',
        style: 'light',
        directRoute: '/decoupe',
        directPermission: 'DECOUPE_VIEW',
      },
      {
        slug: 'molds-in-progress',
        label: 'Moules en cours',
        value: k.moldsInProgress,
        hint: 'Conception 3D & CNC',
        icon: 'view_in_ar',
        style: 'warm',
        directRoute: '/moules',
        directPermission: 'MOULES_VIEW',
      },
    ];
  });

  readonly qualityCards = computed<DashboardCardConfig[]>(() => {
    const k = this.kpis();
    return [
      {
        slug: 'molds-to-control',
        label: 'Moules à contrôler',
        value: k.moldsToControl,
        hint: 'Prêts usinage — Contrôle qualité',
        icon: 'fact_check',
        style: 'light',
      },
      {
        slug: 'molds-to-validate',
        label: 'Moules à valider BE',
        value: k.moldsToValidate,
        hint: 'Conformes en attente validation',
        icon: 'verified',
        style: 'light',
      },
      {
        slug: 'delivered-week',
        label: 'Livrées cette semaine',
        value: k.deliveredThisWeek,
        hint: 'Production clôturée',
        icon: 'local_shipping',
        style: 'warm',
      },
    ];
  });

  readonly vigilanceCards = computed<DashboardCardConfig[]>(() => {
    const k = this.kpis();
    return [
      {
        slug: 'late',
        label: 'En retard',
        value: k.lateCount,
        hint: 'Échéance moule dépassée',
        icon: 'warning_amber',
        style: 'dark-alert',
        pulse: true,
      },
      {
        slug: 'to-relance',
        label: 'À relancer (+48h)',
        value: k.toRelance,
        hint: 'Sans activité depuis 48h',
        icon: 'notifications_active',
        style: 'dark-warn',
        pulse: true,
      },
      {
        slug: 'blocked',
        label: 'Dossiers bloqués',
        value: k.blocked,
        hint: 'Intervention BE requise',
        icon: 'block',
        style: 'dark-alert',
        pulse: true,
      },
    ];
  });

  ngOnInit(): void {
    void this.loadData(false);
  }

  async loadData(forceRefresh = false): Promise<void> {
    if (forceRefresh && !this.auth.hasPermission('DASHBOARD_REFRESH')) {
      this.toast.warning('Accès restreint', 'Vous n’avez pas la permission de synchroniser manuellement.');
      return;
    }
    this.loading.set(true);
    this.errorMessage.set(null);
    try {
      const data = await this.api.getDashboardData(forceRefresh);
      this.kpis.set(data.kpis);
      this.demandes.set(data.demandes);
      this.lastUpdated.set(new Date());
      if (forceRefresh) {
        this.toast.success('Tableau de bord actualisé', `${data.demandes.length} dossier(s) synchronisé(s).`);
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Impossible de charger les données du tableau de bord.';
      this.errorMessage.set(msg);
      this.toast.error('Erreur de chargement', msg);
    } finally {
      this.loading.set(false);
    }
  }

  onCardClick(card: DashboardCardConfig): void {
    if (card.directRoute && card.directPermission && this.auth.hasPermission(card.directPermission)) {
      void this.router.navigate([card.directRoute]);
      return;
    }
    if (!this.auth.hasPermission('DASHBOARD_KPI_DRILLDOWN')) {
      this.toast.warning('Accès restreint', 'La vue détaillée des cartes KPI est désactivée pour votre compte.');
      return;
    }
    void this.router.navigate(['/dashboard/kpi', card.slug]);
  }
}