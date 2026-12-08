import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  DashboardData,
  UserRole,
  formatDateFr,
  parseApiDate,
} from '../../core/models/raffia.models';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { StatusBadgeComponent } from '../../shared/components/status-badge/status-badge.component';

interface DetailRow {
  id: string;
  codeSylob: string;
  dossierCode: string;
  client: string;
  reference: string;
  detailLabel: string;
  dateLabel: string;
  statut: string;
  targetRoute?: string;
  targetRoles?: readonly UserRole[];
}

interface KpiMeta {
  title: string;
  subtitle: string;
  icon: string;
}

const KPI_META_MAP: Record<string, KpiMeta> = {
  'created-today': {
    title: "Demandes créées aujourd'hui",
    subtitle: 'Toutes les demandes enregistrées sur la journée en cours.',
    icon: 'today',
  },
  'in-conception': {
    title: 'Dossiers en conception 2D',
    subtitle: 'Dossiers actuellement pris en charge par le Bureau d’Études.',
    icon: 'architecture',
  },
  'ready-decoupe': {
    title: 'Fichiers validés pour découpe',
    subtitle: 'Fichiers 2D ayant passé le sas des 5 minutes.',
    icon: 'check_circle',
  },
  'in-decoupe': {
    title: 'Dossiers en cours de découpe',
    subtitle: 'Carton, Repassage et Priplaque en traitement atelier.',
    icon: 'content_cut',
  },
  'molds-in-progress': {
    title: 'Moules en cours de fabrication',
    subtitle: 'Conception 3D, débitage et usinage CNC actifs.',
    icon: 'view_in_ar',
  },
  'molds-to-control': {
    title: 'Moules prêts à contrôler',
    subtitle: 'Moules usinés en attente de contrôle qualité.',
    icon: 'fact_check',
  },
  'molds-to-validate': {
    title: 'Moules conformes à valider BE',
    subtitle: 'Moules conformes en attente de validation finale par le Responsable BE.',
    icon: 'verified',
  },
  'delivered-week': {
    title: 'Demandes livrées cette semaine',
    subtitle: 'Dossiers clôturés depuis le début de la semaine.',
    icon: 'local_shipping',
  },
  late: {
    title: 'Dossiers en retard',
    subtitle: 'Échéance prévue dépassée sans livraison.',
    icon: 'warning_amber',
  },
  'to-relance': {
    title: 'Demandes à relancer (+48h)',
    subtitle: 'Dossiers sans activité depuis plus de 48 heures.',
    icon: 'notifications_active',
  },
  blocked: {
    title: 'Dossiers bloqués',
    subtitle: 'Dossiers nécessitant une intervention technique ou BE.',
    icon: 'block',
  },
};

@Component({
  selector: 'app-dashboard-detail',
  imports: [ReactiveFormsModule, MatIconModule, RouterLink, StatusBadgeComponent],
  templateUrl: './dashboard-detail.component.html',
  styleUrl: './dashboard-detail.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(ApiService);
  readonly auth = inject(AuthService);

  readonly slug = signal('created-today');
  readonly loading = signal(false);
  readonly data = signal<DashboardData | null>(null);
  readonly searchQuery = signal('');
  readonly searchControl = new FormControl('', { nonNullable: true });

  readonly meta = computed<KpiMeta>(
    () =>
      KPI_META_MAP[this.slug()] ?? {
        title: 'Détail des dossiers',
        subtitle: 'Vue filtrée des demandes.',
        icon: 'inventory_2',
      }
  );

  readonly rows = computed<DetailRow[]>(() => {
    const dash = this.data();
    if (!dash) return [];

    const now = new Date();
    const todayStr = now.toISOString().slice(0, 10);
    const weekStart = new Date(now);
    weekStart.setDate(now.getDate() - now.getDay() + 1);
    weekStart.setHours(0, 0, 0, 0);

    const demandeMap = new Map(dash.demandes.map((d) => [d.idDemande, d]));
    const currentSlug = this.slug();
    let list: DetailRow[] = [];

    switch (currentSlug) {
      case 'created-today':
        list = dash.demandes
          .filter((d) => {
            const dt = parseApiDate(d.dateDemande);
            return dt ? dt.toISOString().slice(0, 10) === todayStr : false;
          })
          .map((d) => ({
            id: d.idDemande,
            codeSylob: d.codeSylob,
            dossierCode: d.dossierCode,
            client: d.client,
            reference: d.reference,
            detailLabel: `${d.typeProduit} · ${d.support} (Qté ${d.quantite})`,
            dateLabel: formatDateFr(d.dateDemande),
            statut: d.statutGlobal,
            targetRoute: '/demandes',
            targetRoles: ['CHARGE_ETUDES', 'ADMIN_BE'],
          }));
        break;

      case 'in-conception':
        list = dash.demandes
          .filter((d) => d.statutGlobal === 'En conception')
          .map((d) => ({
            id: d.idDemande,
            codeSylob: d.codeSylob,
            dossierCode: d.dossierCode,
            client: d.client,
            reference: d.reference,
            detailLabel: d.gabaritsAuto,
            dateLabel: formatDateFr(d.dateDemande),
            statut: d.statutGlobal,
            targetRoute: '/conception',
            targetRoles: ['CONCEPTION', 'ADMIN_BE'],
          }));
        break;

      case 'ready-decoupe':
        list = dash.conceptions
          .filter((c) => c.statutConception === 'Validé pour découpe')
          .map((c) => ({
            id: c.idDemande,
            codeSylob: c.codeSylob,
            dossierCode: c.dossierCode,
            client: c.client,
            reference: c.reference,
            detailLabel: `Fichier 2D : ${c.fichierNom || 'Prêt'}`,
            dateLabel: formatDateFr(c.dateUpload),
            statut: c.statutConception,
            targetRoute: '/decoupe',
            targetRoles: ['DECOUPE', 'ADMIN_BE'],
          }));
        break;

      case 'in-decoupe':
        list = dash.decoupes
          .filter(
            (dec) =>
              dec.statutDecoupe.startsWith('En cours') ||
              dec.statutDecoupe === 'Carton terminé' ||
              dec.statutDecoupe === 'Repassage'
          )
          .map((dec) => ({
            id: dec.idDemande,
            codeSylob: dec.codeSylob,
            dossierCode: dec.dossierCode,
            client: dec.client,
            reference: dec.reference,
            detailLabel: `Agent : ${dec.agentDecoupe || '—'} · ${dec.support}`,
            dateLabel: formatDateFr(dec.dateLimiteCarton),
            statut: dec.statutDecoupe,
            targetRoute: '/decoupe',
            targetRoles: ['DECOUPE', 'ADMIN_BE'],
          }));
        break;

      case 'molds-in-progress':
        list = dash.moules
          .filter((m) => m.dateReception2D && !m.validationBE)
          .map((m) => ({
            id: m.idDemande,
            codeSylob: m.codeSylob,
            dossierCode: m.dossierCode,
            client: m.client,
            reference: m.reference,
            detailLabel: `3D: ${m.statutConception3D} · CNC: ${m.statutPrepCNC}`,
            dateLabel: formatDateFr(m.datePrevueMoule),
            statut: m.statutControleMoule,
            targetRoute: '/moules',
            targetRoles: ['MOULE', 'ADMIN_BE'],
          }));
        break;

      case 'molds-to-control':
        list = dash.moules
          .filter((m) => m.statutControleMoule === 'À contrôler' && m.statutPrepCNC === 'Prêt')
          .map((m) => ({
            id: m.idDemande,
            codeSylob: m.codeSylob,
            dossierCode: m.dossierCode,
            client: m.client,
            reference: m.reference,
            detailLabel: `Équipe : ${m.teamMoule || '—'} · CNC Prêt`,
            dateLabel: formatDateFr(m.datePrevueMoule),
            statut: m.statutControleMoule,
            targetRoute: '/moules',
            targetRoles: ['MOULE', 'ADMIN_BE'],
          }));
        break;

      case 'molds-to-validate':
        list = dash.moules
          .filter((m) => m.statutControleMoule === 'Conforme' && !m.validationBE)
          .map((m) => ({
            id: m.idDemande,
            codeSylob: m.codeSylob,
            dossierCode: m.dossierCode,
            client: m.client,
            reference: m.reference,
            detailLabel: `Équipe : ${m.teamMoule || '—'} · Contrôle Conforme`,
            dateLabel: formatDateFr(m.datePrevueMoule),
            statut: 'À valider BE',
            targetRoute: '/moules',
            targetRoles: ['MOULE', 'ADMIN_BE'],
          }));
        break;

      case 'delivered-week':
        list = dash.demandes
          .filter((d) => {
            if (!d.cloture) return false;
            const dt = parseApiDate(d.dateDemande);
            return dt ? dt >= weekStart : true;
          })
          .map((d) => ({
            id: d.idDemande,
            codeSylob: d.codeSylob,
            dossierCode: d.dossierCode,
            client: d.client,
            reference: d.reference,
            detailLabel: `${d.typeProduit} · Qté ${d.quantite}`,
            dateLabel: formatDateFr(d.dateDemande),
            statut: d.statutGlobal,
          }));
        break;

      case 'late':
        list = dash.moules
          .filter((m) => {
            const dem = demandeMap.get(m.idDemande);
            const dt = parseApiDate(m.datePrevueMoule);
            return (dt && dt < now && !m.validationBE) || Boolean(dem?.enRetard);
          })
          .map((m) => ({
            id: m.idDemande,
            codeSylob: m.codeSylob,
            dossierCode: m.dossierCode,
            client: m.client,
            reference: m.reference,
            detailLabel: `Prévu le ${formatDateFr(m.datePrevueMoule)}`,
            dateLabel: formatDateFr(m.datePrevueMoule),
            statut: 'En retard',
            targetRoute: '/moules',
            targetRoles: ['MOULE', 'ADMIN_BE'],
          }));
        break;

      case 'to-relance':
        list = dash.demandes
          .filter((d) => d.statutGlobal === 'À relancer' || d.aRelancer)
          .map((d) => ({
            id: d.idDemande,
            codeSylob: d.codeSylob,
            dossierCode: d.dossierCode,
            client: d.client,
            reference: d.reference,
            detailLabel: `Demandeur : ${d.demandeur}`,
            dateLabel: formatDateFr(d.dateDemande),
            statut: 'À relancer',
            targetRoute: '/demandes',
            targetRoles: ['CHARGE_ETUDES', 'ADMIN_BE'],
          }));
        break;

      case 'blocked':
        list = dash.demandes
          .filter((d) => d.statutGlobal === 'Bloqué')
          .map((d) => ({
            id: d.idDemande,
            codeSylob: d.codeSylob,
            dossierCode: d.dossierCode,
            client: d.client,
            reference: d.reference,
            detailLabel: d.precision || d.gabaritsAuto,
            dateLabel: formatDateFr(d.dateDemande),
            statut: 'Bloqué',
            targetRoute: '/moules',
            targetRoles: ['MOULE', 'ADMIN_BE'],
          }));
        break;
    }

    return list;
  });

  readonly filteredRows = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    if (!q) return this.rows();
    return this.rows().filter(
      (r) =>
        r.codeSylob.toLowerCase().includes(q) ||
        r.dossierCode.toLowerCase().includes(q) ||
        r.client.toLowerCase().includes(q) ||
        r.reference.toLowerCase().includes(q)
    );
  });

  constructor() {
    this.searchControl.valueChanges.subscribe((v) => this.searchQuery.set(v));
    this.route.paramMap.subscribe((params) => {
      this.slug.set(params.get('slug') || 'created-today');
    });
  }

  ngOnInit(): void {
    void this.load(false);
  }

  async load(forceRefresh = true): Promise<void> {
    this.loading.set(true);
    try {
      const dash = await this.api.getDashboardData(forceRefresh);
      this.data.set(dash);
    } finally {
      this.loading.set(false);
    }
  }

  canOpenTarget(row: DetailRow): boolean {
    if (!row.targetRoute || !row.targetRoles) return false;
    return this.auth.hasRole(row.targetRoles);
  }
}