import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { startWith } from 'rxjs';
import {
  Moule,
  STATUT_CONCEPTION_3D_OPTIONS,
  STATUT_CONTROLE_MOULE_OPTIONS,
  STATUT_PREP_CNC_OPTIONS,
  formatDateOnlyFr,
} from '../../core/models/raffia.models';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { ConfirmDialogService } from '../../core/services/confirm-dialog.service';
import { ToastService } from '../../core/services/toast.service';
import { StatusBadgeComponent } from '../../shared/components/status-badge/status-badge.component';
import { DraggableModalDirective } from '../../shared/directives/draggable-modal.directive';

type MouleTab = 'ALL' | 'IN_PROGRESS' | 'ACTION' | 'VALIDATED';

@Component({
  selector: 'app-moules',
  imports: [
    ReactiveFormsModule,
    MatIconModule,
    StatusBadgeComponent,
    DraggableModalDirective,
  ],
  templateUrl: './moules.component.html',
  styleUrl: './moules.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MoulesComponent implements OnInit {
  private readonly api = inject(ApiService);
  readonly auth = inject(AuthService);
  private readonly fb = inject(FormBuilder);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmDialogService);

  readonly statut3DOptions = STATUT_CONCEPTION_3D_OPTIONS;
  readonly statutCNCOptions = STATUT_PREP_CNC_OPTIONS;
  readonly statutControleOptions = STATUT_CONTROLE_MOULE_OPTIONS;

  readonly loading = signal(false);
  readonly saving = signal(false);

  readonly activeTab = signal<MouleTab>('ALL');
  readonly moules = signal<Moule[]>([]);
  readonly selectedMoule = signal<Moule | null>(null);

  readonly searchQuery = signal('');
  readonly searchControl = new FormControl('', { nonNullable: true });

  readonly editForm = this.fb.nonNullable.group({
    teamMoule: [''],
    statutConception3D: ['En conception'],
    statutPrepCNC: ['À faire'],
    statutControleMoule: ['À contrôler'],
    validationBE: [false],
    commentaires: [''],
  });

  private readonly controleValue = toSignal(
    this.editForm.controls.statutControleMoule.valueChanges.pipe(
      startWith(this.editForm.controls.statutControleMoule.value)
    ),
    { initialValue: this.editForm.controls.statutControleMoule.value }
  );

  readonly canValidateBE = computed(
    () => this.auth.isAdmin() && this.controleValue() === 'Conforme'
  );

  readonly inProgressCount = computed(
    () => this.moules().filter((m) => !m.validationBE).length
  );
  readonly actionNeededCount = computed(
    () =>
      this.moules().filter(
        (m) =>
          (m.statutPrepCNC === 'Prêt' && m.statutControleMoule === 'À contrôler') ||
          (m.statutControleMoule === 'Conforme' && !m.validationBE)
      ).length
  );
  readonly validatedCount = computed(
    () => this.moules().filter((m) => m.validationBE).length
  );

  readonly filteredMoules = computed(() => {
    const tab = this.activeTab();
    const q = this.searchQuery().trim().toLowerCase();

    return this.moules().filter((m) => {
      if (tab === 'IN_PROGRESS' && m.validationBE) return false;
      if (
        tab === 'ACTION' &&
        !(
          (m.statutPrepCNC === 'Prêt' && m.statutControleMoule === 'À contrôler') ||
          (m.statutControleMoule === 'Conforme' && !m.validationBE)
        )
      ) {
        return false;
      }
      if (tab === 'VALIDATED' && !m.validationBE) return false;
      if (!q) return true;
      return (
        m.codeSylob.toLowerCase().includes(q) ||
        m.dossierCode.toLowerCase().includes(q) ||
        m.client.toLowerCase().includes(q) ||
        m.reference.toLowerCase().includes(q) ||
        m.teamMoule.toLowerCase().includes(q)
      );
    });
  });

  constructor() {
    this.searchControl.valueChanges.subscribe((v) => this.searchQuery.set(v));
    this.editForm.controls.statutControleMoule.valueChanges.subscribe((val) => {
      if (val !== 'Conforme' && this.editForm.controls.validationBE.value) {
        this.editForm.controls.validationBE.setValue(false);
      }
    });
  }

  ngOnInit(): void {
    void this.loadData(false);
  }

  setTab(tab: MouleTab): void {
    this.activeTab.set(tab);
  }

  async loadData(forceRefresh = true): Promise<void> {
    this.loading.set(true);
    try {
      const data = await this.api.getDashboardData(forceRefresh);
      this.moules.set(data.moules);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Impossible de charger le suivi des moules.';
      this.toast.error('Erreur Moules', msg);
    } finally {
      this.loading.set(false);
    }
  }

  openDrawer(moule: Moule): void {
    this.selectedMoule.set(moule);
    this.editForm.reset({
      teamMoule:
        moule.teamMoule ||
        this.auth.user()?.nomComplet ||
        this.auth.user()?.email ||
        '',
      statutConception3D: moule.statutConception3D || 'En conception',
      statutPrepCNC: moule.statutPrepCNC || 'À faire',
      statutControleMoule: moule.statutControleMoule || 'À contrôler',
      validationBE: moule.validationBE,
      commentaires: moule.commentaires || '',
    });
  }

  closeDrawer(): void {
    this.selectedMoule.set(null);
  }

  async onSave(): Promise<void> {
    const current = this.selectedMoule();
    if (!current) return;

    const raw = this.editForm.getRawValue();
    const validationBE = this.canValidateBE()
      ? raw.validationBE
      : current.validationBE && raw.statutControleMoule === 'Conforme';

    if (validationBE && !current.validationBE) {
      const accepted = await this.confirm.open({
        title: 'Valider définitivement ce moule (BE) ?',
        message: `Le dossier ${current.dossierCode || current.idDemande} sera marqué « Clôturée » et passera en archivage automatique J+5.`,
        confirmLabel: 'Valider et clôturer',
        cancelLabel: 'Annuler',
        variant: 'primary',
      });
      if (!accepted) return;
    }

    this.saving.set(true);
    try {
      await this.api.updateMoule({
        idDemande: current.idDemande,
        teamMoule: raw.teamMoule.trim(),
        statutConception3D: raw.statutConception3D,
        statutPrepCNC: raw.statutPrepCNC,
        statutControleMoule: raw.statutControleMoule,
        validationBE,
        commentaires: raw.commentaires.trim(),
      });

      this.toast.success('Moule mis à jour', `Suivi moule enregistré pour ${current.dossierCode || current.idDemande}.`);
      this.closeDrawer();
      await this.loadData(true);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Erreur lors de la mise à jour du moule.';
      this.toast.error('Erreur Moule', msg);
    } finally {
      this.saving.set(false);
    }
  }

  formatDateOnly(value: string): string {
    return formatDateOnlyFr(value);
  }
}