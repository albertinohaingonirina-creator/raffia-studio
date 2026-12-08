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
import {
  Decoupe,
  GABARIT_EN_CHARGE_OPTIONS,
  formatDateOnlyFr,
} from '../../core/models/raffia.models';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { StatusBadgeComponent } from '../../shared/components/status-badge/status-badge.component';

type DecoupeFilterMode = 'READY' | 'ALL';

@Component({
  selector: 'app-decoupe',
  imports: [ReactiveFormsModule, MatIconModule, StatusBadgeComponent],
  templateUrl: './decoupe.component.html',
  styleUrl: './decoupe.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DecoupeComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);

  readonly gabaritOptions = GABARIT_EN_CHARGE_OPTIONS;

  readonly loading = signal(false);
  readonly savingId = signal<string | null>(null);

  readonly decoupes = signal<Decoupe[]>([]);
  readonly filterMode = signal<DecoupeFilterMode>('READY');
  readonly searchQuery = signal('');
  readonly searchControl = new FormControl('', { nonNullable: true });

  readonly readyCount = computed(
    () => this.decoupes().filter((d) => this.isDownloadable(d)).length
  );

  readonly filteredDecoupes = computed(() => {
    const mode = this.filterMode();
    const q = this.searchQuery().trim().toLowerCase();

    return this.decoupes().filter((d) => {
      if (mode === 'READY' && !this.isDownloadable(d)) return false;
      if (!q) return true;
      return (
        d.codeSylob.toLowerCase().includes(q) ||
        d.dossierCode.toLowerCase().includes(q) ||
        d.client.toLowerCase().includes(q) ||
        d.reference.toLowerCase().includes(q) ||
        d.support.toLowerCase().includes(q)
      );
    });
  });

  constructor() {
    this.searchControl.valueChanges.subscribe((v) => this.searchQuery.set(v));
  }

  ngOnInit(): void {
    void this.loadData(false);
  }

  async loadData(forceRefresh = true): Promise<void> {
    this.loading.set(true);
    try {
      const data = await this.api.getDashboardData(forceRefresh);
      this.decoupes.set(data.decoupes);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Impossible de charger les dossiers de découpe.';
      this.toast.error('Erreur Découpe', msg);
    } finally {
      this.loading.set(false);
    }
  }

  setFilterMode(mode: DecoupeFilterMode): void {
    this.filterMode.set(mode);
  }

  isDownloadable(item: Decoupe): boolean {
    return (
      item.telechargeable ||
      item.statutConception.trim().toLowerCase() === 'validé pour découpe'
    );
  }

  async onGabaritChange(item: Decoupe, event: Event): Promise<void> {
    const value = (event.target as HTMLSelectElement).value;
    await this.saveRow({ ...item, gabaritEnCharge: value });
  }

  async onToggleCheck(
    item: Decoupe,
    field:
      | 'cartonFait'
      | 'repassageFait'
      | 'priplaqueFait'
      | 'controleFait'
      | 'broderieFait',
    event: Event
  ): Promise<void> {
    const checked = (event.target as HTMLInputElement).checked;
    await this.saveRow({ ...item, [field]: checked });
  }

  private async saveRow(updated: Decoupe): Promise<void> {
    this.savingId.set(updated.idDemande);

    const agent =
      updated.agentDecoupe ||
      this.auth.user()?.nomComplet ||
      this.auth.user()?.email ||
      '';

    const prev = this.decoupes();
    this.decoupes.set(
      prev.map((d) =>
        d.idDemande === updated.idDemande ? { ...updated, agentDecoupe: agent } : d
      )
    );

    try {
      await this.api.updateDecoupe({
        idDemande: updated.idDemande,
        agentDecoupe: agent,
        gabaritEnCharge: updated.gabaritEnCharge,
        cartonFait: updated.cartonFait,
        repassageFait: updated.repassageFait,
        priplaqueFait: updated.priplaqueFait,
        controleFait: updated.controleFait,
        broderieFait: updated.broderieFait,
      });
      this.toast.success('Découpe enregistrée', `Mise à jour effectuée pour ${updated.dossierCode || updated.idDemande}.`);
      await this.loadData(true);
    } catch (err: unknown) {
      this.decoupes.set(prev);
      const msg =
        err instanceof Error
          ? err.message
          : 'Erreur lors de la mise à jour de la découpe.';
      this.toast.error('Erreur Découpe', msg);
    } finally {
      this.savingId.set(null);
    }
  }

  formatDateOnly(value: string): string {
    return formatDateOnlyFr(value);
  }
}