import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  FormBuilder,
  FormControl,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { startWith } from 'rxjs';
import {
  CreateDemandePayload,
  Demande,
  SUPPORT_OPTIONS,
  SupportType,
  TypeProduit,
  buildDossierCode,
  computeGabaritsAuto,
  formatDateFr,
} from '../../core/models/raffia.models';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { StatusBadgeComponent } from '../../shared/components/status-badge/status-badge.component';
import { DraggableModalDirective } from '../../shared/directives/draggable-modal.directive';

type DemandeTab = 'ALL' | 'ACTIVE' | 'CLOSED' | 'LOCKED';

@Component({
  selector: 'app-demandes',
  imports: [
    ReactiveFormsModule,
    MatIconModule,
    StatusBadgeComponent,
    DraggableModalDirective,
  ],
  templateUrl: './demandes.component.html',
  styleUrl: './demandes.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DemandesComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);

  readonly supportOptions = SUPPORT_OPTIONS;
  readonly typeProduitOptions: TypeProduit[] = [
    'Sac en 1 seul',
    'Sac en panneaux',
  ];

  readonly loadingList = signal(false);
  readonly lookingUpMerch = signal(false);
  readonly submitting = signal(false);
  readonly modalOpen = signal(false);

  readonly activeTab = signal<DemandeTab>('ALL');
  readonly merchFeedback = signal<{ type: 'found' | 'missing'; text: string } | null>(null);

  readonly demandes = signal<Demande[]>([]);
  readonly searchQuery = signal('');
  readonly searchControl = new FormControl('', { nonNullable: true });

  readonly form = this.fb.nonNullable.group({
    codeSylob: ['', [Validators.required]],
    client: ['', [Validators.required]],
    collection: ['', [Validators.required]],
    reference: ['', [Validators.required]],
    demandeur: [this.auth.user()?.nomComplet || this.auth.user()?.email || '', [Validators.required]],
    typeProduit: ['Sac en 1 seul' as TypeProduit, [Validators.required]],
    quantite: [1, [Validators.required, Validators.min(1)]],
    support: ['Carton' as SupportType, [Validators.required]],
    optBroderie: [false],
    optPlacementLogo: [false],
    optBontex: [false],
    precision: [''],
  });

  private readonly formValue = toSignal(
    this.form.valueChanges.pipe(startWith(this.form.getRawValue())),
    { initialValue: this.form.getRawValue() }
  );

  readonly dossierCodePreview = computed(() => {
    const v = this.formValue();
    return buildDossierCode(
      v.codeSylob ?? '',
      v.client ?? '',
      v.collection ?? '',
      v.reference ?? ''
    );
  });

  readonly gabaritsAutoPreview = computed(() => {
    const v = this.formValue();
    return computeGabaritsAuto(
      v.typeProduit ?? 'Sac en 1 seul',
      Boolean(v.optBroderie),
      Boolean(v.optPlacementLogo),
      Boolean(v.optBontex)
    );
  });

  readonly activeCount = computed(
    () => this.demandes().filter((d) => !d.cloture).length
  );
  readonly closedCount = computed(
    () => this.demandes().filter((d) => d.cloture).length
  );
  readonly lockedCount = computed(
    () => this.demandes().filter((d) => d.verrouille).length
  );

  readonly filteredDemandes = computed(() => {
    const tab = this.activeTab();
    const q = this.searchQuery().trim().toLowerCase();

    return this.demandes().filter((d) => {
      if (tab === 'ACTIVE' && d.cloture) return false;
      if (tab === 'CLOSED' && !d.cloture) return false;
      if (tab === 'LOCKED' && !d.verrouille) return false;
      if (!q) return true;
      return (
        d.codeSylob.toLowerCase().includes(q) ||
        d.client.toLowerCase().includes(q) ||
        d.collection.toLowerCase().includes(q) ||
        d.reference.toLowerCase().includes(q) ||
        d.dossierCode.toLowerCase().includes(q) ||
        d.demandeur.toLowerCase().includes(q)
      );
    });
  });

  constructor() {
    this.searchControl.valueChanges.subscribe((v) => this.searchQuery.set(v));
  }

  ngOnInit(): void {
    void this.loadDemandes(false);
  }

  setTab(tab: DemandeTab): void {
    this.activeTab.set(tab);
  }

  openCreateModal(): void {
    this.merchFeedback.set(null);
    this.form.reset({
      codeSylob: '',
      client: '',
      collection: '',
      reference: '',
      demandeur: this.auth.user()?.nomComplet || this.auth.user()?.email || '',
      typeProduit: 'Sac en 1 seul',
      quantite: 1,
      support: 'Carton',
      optBroderie: false,
      optPlacementLogo: false,
      optBontex: false,
      precision: '',
    });
    this.modalOpen.set(true);
  }

  closeCreateModal(): void {
    this.modalOpen.set(false);
  }

  async loadDemandes(forceRefresh = true): Promise<void> {
    this.loadingList.set(true);
    try {
      const data = await this.api.getDashboardData(forceRefresh);
      this.demandes.set(data.demandes);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Impossible de charger la liste des demandes.';
      this.toast.error('Erreur Demandes', msg);
    } finally {
      this.loadingList.set(false);
    }
  }

  async onLookupMerch(): Promise<void> {
    const code = this.form.controls.codeSylob.value.trim();
    this.merchFeedback.set(null);
    if (!code) {
      this.form.controls.codeSylob.markAsTouched();
      this.merchFeedback.set({
        type: 'missing',
        text: 'Saisissez un Code Sylob avant de lancer la recherche Merch.',
      });
      return;
    }

    this.lookingUpMerch.set(true);
    try {
      const result = await this.api.lookupMerch(code);
      if (result) {
        this.form.patchValue({
          codeSylob: result.codeSylob || code,
          client: result.client,
          collection: result.collection,
          reference: result.reference,
        });
        this.merchFeedback.set({
          type: 'found',
          text: 'Fiche Merchandising trouvée : Client, Collection et Référence pré-remplis.',
        });
        this.toast.success('Fiche Merchandising trouvée', `${result.client} · ${result.reference}`);
      } else {
        this.merchFeedback.set({
          type: 'missing',
          text: 'Code Sylob absent du tableau Merchandising. Vous pouvez saisir les champs manuellement.',
        });
        this.toast.warning('Non trouvé dans Merchandising', 'Vous pouvez saisir les informations manuellement.');
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Erreur lors de la recherche Merchandising.';
      this.toast.error('Erreur Merchandising', msg);
    } finally {
      this.lookingUpMerch.set(false);
    }
  }

  async onSubmit(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.toast.warning(
        'Formulaire incomplet',
        'Veuillez renseigner tous les champs obligatoires avant de créer la demande.'
      );
      return;
    }

    this.submitting.set(true);
    try {
      const raw = this.form.getRawValue();
      const dossierPreview = this.dossierCodePreview();
      const payload: CreateDemandePayload = {
        codeSylob: raw.codeSylob.trim(),
        client: raw.client.trim(),
        collection: raw.collection.trim(),
        reference: raw.reference.trim(),
        demandeur: raw.demandeur.trim(),
        typeProduit: raw.typeProduit,
        quantite: Number(raw.quantite),
        optBroderie: raw.optBroderie,
        optPlacementLogo: raw.optPlacementLogo,
        optBontex: raw.optBontex,
        support: raw.support,
        precision: raw.precision.trim(),
      };

      await this.api.createDemande(payload);
      this.toast.success('Demande créée', `Dossier ${dossierPreview} enregistré avec succès.`);
      this.closeCreateModal();
      await this.loadDemandes(true);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Erreur lors de la création de la demande.';
      this.toast.error('Échec création', msg);
    } finally {
      this.submitting.set(false);
    }
  }

  formatDate(value: string): string {
    return formatDateFr(value);
  }
}