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
import {
  FormBuilder,
  FormControl,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import {
  COMPLEXITE_OPTIONS,
  ComplexiteType,
  Conception,
  formatDateFr,
  parseApiDate,
} from '../../core/models/raffia.models';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { ConfirmDialogService } from '../../core/services/confirm-dialog.service';
import { ToastService } from '../../core/services/toast.service';
import { StatusBadgeComponent } from '../../shared/components/status-badge/status-badge.component';
import { DraggableModalDirective } from '../../shared/directives/draggable-modal.directive';

const VERIFICATION_WINDOW_MS = 5 * 60 * 1000;
type ConceptionTab = 'ALL' | 'PENDING' | 'VALIDATED';

@Component({
  selector: 'app-conception',
  imports: [
    ReactiveFormsModule,
    MatIconModule,
    StatusBadgeComponent,
    DraggableModalDirective,
  ],
  templateUrl: './conception.component.html',
  styleUrl: './conception.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConceptionComponent implements OnInit, OnDestroy {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly fb = inject(FormBuilder);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmDialogService);

  readonly complexiteOptions = COMPLEXITE_OPTIONS;

  readonly loading = signal(false);
  readonly savingAssign = signal(false);
  readonly uploadingFile = signal(false);
  readonly withdrawingId = signal<string | null>(null);

  readonly activeTab = signal<ConceptionTab>('ALL');
  readonly conceptions = signal<Conception[]>([]);
  readonly selectedItem = signal<Conception | null>(null);
  readonly selectedFile = signal<File | null>(null);

  readonly searchQuery = signal('');
  readonly searchControl = new FormControl('', { nonNullable: true });

  readonly nowMs = signal<number>(Date.now());
  private timerId: ReturnType<typeof setInterval> | null = null;
  private readonly autoRefreshedIds = new Set<string>();

  readonly assignForm = this.fb.nonNullable.group({
    responsableConception: ['', [Validators.required]],
    complexite: ['Simple' as ComplexiteType, [Validators.required]],
  });

  readonly pendingCount = computed(
    () => this.conceptions().filter((c) => c.statutConception !== 'Validé pour découpe').length
  );
  readonly validatedCount = computed(
    () => this.conceptions().filter((c) => c.statutConception === 'Validé pour découpe').length
  );

  readonly filteredConceptions = computed(() => {
    const tab = this.activeTab();
    const q = this.searchQuery().trim().toLowerCase();

    return this.conceptions().filter((c) => {
      if (tab === 'PENDING' && c.statutConception === 'Validé pour découpe') return false;
      if (tab === 'VALIDATED' && c.statutConception !== 'Validé pour découpe') return false;
      if (!q) return true;
      return (
        c.codeSylob.toLowerCase().includes(q) ||
        c.dossierCode.toLowerCase().includes(q) ||
        c.client.toLowerCase().includes(q) ||
        c.reference.toLowerCase().includes(q) ||
        c.responsableConception.toLowerCase().includes(q)
      );
    });
  });

  readonly activeVerificationCount = computed(() => {
    this.nowMs();
    return this.conceptions().filter((c) => this.getRemainingMs(c) > 0).length;
  });

  constructor() {
    this.searchControl.valueChanges.subscribe((v) => this.searchQuery.set(v));
  }

  ngOnInit(): void {
    void this.loadData(false);
    if (isPlatformBrowser(this.platformId)) {
      this.timerId = setInterval(() => {
        this.nowMs.set(Date.now());
        this.checkExpiredVerifications();
      }, 1000);
    }
  }

  ngOnDestroy(): void {
    if (this.timerId !== null) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  setTab(tab: ConceptionTab): void {
    this.activeTab.set(tab);
  }

  private checkExpiredVerifications(): void {
    if (this.loading()) return;
    const expired = this.conceptions().find(
      (c) =>
        this.isInVerification(c) &&
        this.getRemainingMs(c) === 0 &&
        !this.autoRefreshedIds.has(c.idDemande)
    );
    if (expired) {
      this.autoRefreshedIds.add(expired.idDemande);
      void this.loadData(true);
    }
  }

  async loadData(forceRefresh = true): Promise<void> {
    this.loading.set(true);
    try {
      const data = await this.api.getDashboardData(forceRefresh);
      this.conceptions.set(data.conceptions);
      const current = this.selectedItem();
      if (current) {
        const refreshed = data.conceptions.find(
          (c) => c.idDemande === current.idDemande
        );
        this.selectedItem.set(refreshed ?? null);
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Impossible de charger les dossiers de conception.';
      this.toast.error('Erreur Conception', msg);
    } finally {
      this.loading.set(false);
    }
  }

  openDrawer(item: Conception): void {
    this.selectedItem.set(item);
    this.selectedFile.set(null);
    const defaultResp =
      item.responsableConception ||
      this.auth.user()?.nomComplet ||
      this.auth.user()?.email ||
      '';
    const validComp: ComplexiteType =
      item.complexite === 'Moyenne' || item.complexite === 'Complexe'
        ? item.complexite
        : 'Simple';

    this.assignForm.reset({
      responsableConception: defaultResp,
      complexite: validComp,
    });
  }

  closeDrawer(): void {
    this.selectedItem.set(null);
    this.selectedFile.set(null);
  }

  async onAssignSubmit(): Promise<void> {
    const item = this.selectedItem();
    if (!item) return;
    if (this.assignForm.invalid) {
      this.assignForm.markAllAsTouched();
      this.toast.warning('Champs requis', 'Renseignez le responsable et la complexité.');
      return;
    }

    this.savingAssign.set(true);
    try {
      const { responsableConception, complexite } = this.assignForm.getRawValue();
      await this.api.assignConception({
        idDemande: item.idDemande,
        responsableConception: responsableConception.trim(),
        complexite,
      });
      this.toast.success('Conception assignée', `Prise en charge enregistrée pour ${item.dossierCode || item.idDemande}.`);
      await this.loadData(true);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Erreur lors de la prise en charge.';
      this.toast.error('Erreur', msg);
    } finally {
      this.savingAssign.set(false);
    }
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    this.selectedFile.set(file);
  }

  async onUploadFile(): Promise<void> {
    const item = this.selectedItem();
    const file = this.selectedFile();
    if (!item || !file) return;

    this.uploadingFile.set(true);
    try {
      const base64Content = await this.readFileAsBase64(file);
      await this.api.uploadConceptionFile({
        idDemande: item.idDemande,
        dossierCode: item.dossierCode || item.idDemande,
        fileName: file.name,
        mimeType: file.type || 'application/octet-stream',
        base64Content,
      });
      this.autoRefreshedIds.delete(item.idDemande);
      this.selectedFile.set(null);
      this.toast.info('Fichier envoyé dans Drive', `Sas de vérification 5 min actif pour "${file.name}".`);
      await this.loadData(true);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Erreur lors de l'envoi du fichier 2D.";
      this.toast.error('Échec upload Drive', msg);
    } finally {
      this.uploadingFile.set(false);
    }
  }

  async onWithdraw(item: Conception, status: 'Retiré' | 'Rejeté'): Promise<void> {
    if (this.getRemainingMs(item) <= 0) return;

    const accepted = await this.confirm.open({
      title: `Confirmer le ${status === 'Rejeté' ? 'rejet' : 'retrait'} du fichier ?`,
      message: `Le fichier "${item.fichierNom || '2D'}" du dossier ${item.dossierCode || item.idDemande} sera supprimé de Google Drive avant validation découpe.`,
      confirmLabel: status === 'Rejeté' ? 'Rejeter le fichier' : 'Retirer le fichier',
      cancelLabel: 'Annuler',
      variant: 'danger',
    });

    if (!accepted) return;

    this.withdrawingId.set(item.idDemande);
    try {
      await this.api.withdrawConceptionFile({
        idDemande: item.idDemande,
        status,
      });
      this.toast.warning(`Fichier ${status}`, `Dossier ${item.dossierCode || item.idDemande} mis à jour.`);
      await this.loadData(true);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : `Impossible de marquer le fichier comme ${status}.`;
      this.toast.error('Erreur', msg);
    } finally {
      this.withdrawingId.set(null);
    }
  }

  isInVerification(item: Conception): boolean {
    const st = item.statutConception.trim().toLowerCase();
    return (
      st === 'en vérification par le responsable de conception' ||
      st.includes('vérification') ||
      st.includes('verification')
    );
  }

  getRemainingMs(item: Conception): number {
    if (!this.isInVerification(item) || !item.dateUpload) return 0;
    const uploadedAt = parseApiDate(item.dateUpload);
    if (!uploadedAt) return 0;
    const deadline = uploadedAt.getTime() + VERIFICATION_WINDOW_MS;
    return Math.max(0, deadline - this.nowMs());
  }

  formatCountdown(ms: number): string {
    const totalSeconds = Math.ceil(ms / 1000);
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  getDelaiLabel(complexite: string): string {
    const found = COMPLEXITE_OPTIONS.find(
      (o) => o.value.toLowerCase() === complexite.trim().toLowerCase()
    );
    return found ? found.delai : '';
  }

  formatDate(value: string): string {
    return formatDateFr(value);
  }

  private readFileAsBase64(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = typeof reader.result === 'string' ? reader.result : '';
        const commaIndex = result.indexOf(',');
        resolve(commaIndex >= 0 ? result.slice(commaIndex + 1) : result);
      };
      reader.onerror = () =>
        reject(new Error('Impossible de lire le fichier sélectionné.'));
      reader.readAsDataURL(file);
    });
  }
}