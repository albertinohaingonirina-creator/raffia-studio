import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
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
  SurfaceBontexItem,
  formatDateFr,
} from '../../core/models/raffia.models';
import { ApiService } from '../../core/services/api.service';
import { ConfirmDialogService } from '../../core/services/confirm-dialog.service';
import { ToastService } from '../../core/services/toast.service';
import { DraggableModalDirective } from '../../shared/directives/draggable-modal.directive';

@Component({
  selector: 'app-surface-bontex',
  imports: [ReactiveFormsModule, MatIconModule, DraggableModalDirective],
  templateUrl: './surface-bontex.component.html',
  styleUrl: './surface-bontex.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SurfaceBontexComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly fb = inject(FormBuilder);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmDialogService);

  readonly loading = signal(false);
  readonly submitting = signal(false);
  readonly deletingId = signal<string | null>(null);
  readonly modalOpen = signal(false);
  readonly editingItem = signal<SurfaceBontexItem | null>(null);

  readonly items = signal<SurfaceBontexItem[]>([]);
  readonly searchQuery = signal('');
  readonly thicknessFilter = signal('ALL');
  readonly searchControl = new FormControl('', { nonNullable: true });
  readonly thicknessControl = new FormControl('ALL', { nonNullable: true });

  readonly form = this.fb.nonNullable.group({
    client: ['', [Validators.required]],
    reference: ['', [Validators.required]],
    surfaceM2: [0.0025, [Validators.required, Validators.min(0.0001)]],
    epaisseurMm: [2, [Validators.required, Validators.min(0.1)]],
  });

  readonly availableThicknesses = computed(() => {
    const set = new Set<number>();
    for (const item of this.items()) {
      if (item.epaisseurMm > 0) set.add(item.epaisseurMm);
    }
    return Array.from(set).sort((a, b) => a - b);
  });

  readonly filteredItems = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    const th = this.thicknessFilter();
    return this.items().filter((i) => {
      if (th !== 'ALL' && Number(i.epaisseurMm) !== Number(th)) return false;
      if (!q) return true;
      return (
        i.client.toLowerCase().includes(q) ||
        i.reference.toLowerCase().includes(q)
      );
    });
  });

  readonly totalSurfaceM2 = computed(() =>
    this.filteredItems().reduce((sum, i) => sum + (Number(i.surfaceM2) || 0), 0)
  );

  constructor() {
    this.searchControl.valueChanges.subscribe((v) => this.searchQuery.set(v));
    this.thicknessControl.valueChanges.subscribe((v) => this.thicknessFilter.set(v));
  }

  ngOnInit(): void {
    void this.loadData();
  }

  async loadData(): Promise<void> {
    this.loading.set(true);
    try {
      const list = await this.api.getSurfaceBontex();
      this.items.set(list);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Impossible de charger le référentiel Surface Bontex.';
      this.toast.error('Erreur Surface Bontex', msg);
    } finally {
      this.loading.set(false);
    }
  }

  openCreateModal(): void {
    this.editingItem.set(null);
    this.form.reset({
      client: '',
      reference: '',
      surfaceM2: 0.0025,
      epaisseurMm: 2,
    });
    this.modalOpen.set(true);
  }

  openEditModal(item: SurfaceBontexItem): void {
    this.editingItem.set(item);
    this.form.reset({
      client: item.client,
      reference: item.reference,
      surfaceM2: item.surfaceM2,
      epaisseurMm: item.epaisseurMm,
    });
    this.modalOpen.set(true);
  }

  closeModal(): void {
    this.modalOpen.set(false);
    this.editingItem.set(null);
  }

  async onSubmit(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.toast.warning(
        'Champs invalides',
        'Renseignez un client, une référence, une surface (m²) > 0 et une épaisseur (mm) > 0.'
      );
      return;
    }

    this.submitting.set(true);
    const raw = this.form.getRawValue();
    const editing = this.editingItem();

    try {
      if (editing?.id) {
        await this.api.updateSurfaceBontex({
          id: editing.id,
          client: raw.client.trim(),
          reference: raw.reference.trim(),
          surfaceM2: Number(raw.surfaceM2),
          epaisseurMm: Number(raw.epaisseurMm),
        });
        this.toast.success('Référence modifiée', `${raw.client.trim()} — ${raw.reference.trim()}`);
      } else {
        await this.api.addSurfaceBontex({
          client: raw.client.trim(),
          reference: raw.reference.trim(),
          surfaceM2: Number(raw.surfaceM2),
          epaisseurMm: Number(raw.epaisseurMm),
        });
        this.toast.success('Référence ajoutée', `${raw.client.trim()} — ${raw.reference.trim()}`);
      }
      this.closeModal();
      await this.loadData();
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Erreur lors de l'enregistrement de la surface Bontex.";
      this.toast.error('Erreur', msg);
    } finally {
      this.submitting.set(false);
    }
  }

  async onDelete(item: SurfaceBontexItem): Promise<void> {
    if (!item.id) {
      this.toast.warning('Impossible', 'Cette ligne ne possède pas encore d’identifiant.');
      return;
    }

    const accepted = await this.confirm.open({
      title: 'Supprimer cette référence Bontex ?',
      message: `La fiche "${item.client} — ${item.reference}" (${this.formatNumber(item.surfaceM2, 4)} m²) sera supprimée.`,
      confirmLabel: 'Supprimer',
      cancelLabel: 'Annuler',
      variant: 'danger',
    });
    if (!accepted) return;

    this.deletingId.set(item.id);
    try {
      await this.api.deleteSurfaceBontex(item.id);
      this.toast.success('Référence supprimée', `${item.client} — ${item.reference}`);
      await this.loadData();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Suppression impossible.';
      this.toast.error('Erreur', msg);
    } finally {
      this.deletingId.set(null);
    }
  }

  formatNumber(val: number, decimals: number): string {
    return (Number(val) || 0).toFixed(decimals).replace('.', ',');
  }

  formatDate(val?: string): string {
    return val ? formatDateFr(val) : '—';
  }
}