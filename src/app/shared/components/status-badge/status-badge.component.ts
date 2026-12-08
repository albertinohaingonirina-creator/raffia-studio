import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

type BadgeTone = 'success' | 'warning' | 'danger' | 'info' | 'terracotta' | 'neutral';

@Component({
  selector: 'app-status-badge',
  imports: [MatIconModule],
  templateUrl: './status-badge.component.html',
  styleUrl: './status-badge.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StatusBadgeComponent {
  readonly status = input<string>('');
  readonly compact = input<boolean>(false);

  readonly label = computed(() => {
    const val = this.status().trim();
    return val || '—';
  });

  readonly tone = computed<BadgeTone>(() => {
    const s = this.status().trim().toLowerCase();
    if (!s) return 'neutral';

    if (
      s.includes('bloqué') ||
      s.includes('bloque') ||
      s.includes('retard') ||
      s.includes('rejet') ||
      s.includes('non conforme')
    ) {
      return 'danger';
    }

    if (
      s.includes('vérification') ||
      s.includes('verification') ||
      s.includes('relance') ||
      s.includes('à contrôler') ||
      s.includes('a controler') ||
      s.includes('retir') ||
      s.includes('verrouill') ||
      s.includes('attente')
    ) {
      return 'warning';
    }

    if (
      s.includes('validé') ||
      s.includes('valide') ||
      s.includes('terminé') ||
      s.includes('termine') ||
      s.includes('conforme') ||
      s.includes('prêt') ||
      s.includes('pret') ||
      s.includes('livré') ||
      s.includes('livre')
    ) {
      return 'success';
    }

    if (
      s.includes('clôtur') ||
      s.includes('clotur') ||
      s.includes('archiv')
    ) {
      return 'neutral';
    }

    if (
      s.includes('conception') ||
      s.includes('découpe') ||
      s.includes('decoupe') ||
      s.includes('cnc') ||
      s.includes('débitage') ||
      s.includes('debitage') ||
      s.includes('repassage') ||
      s.includes('carton')
    ) {
      return 'terracotta';
    }

    if (s.includes('en cours') || s.includes('nouvelle') || s.includes('nouveau')) {
      return 'info';
    }

    return 'neutral';
  });

  readonly icon = computed<string>(() => {
    switch (this.tone()) {
      case 'success':
        return 'check_circle';
      case 'danger':
        return 'error_outline';
      case 'warning':
        return 'schedule';
      case 'terracotta':
        return 'precision_manufacturing';
      case 'info':
        return 'pending';
      default:
        return 'label_outline';
    }
  });
}
