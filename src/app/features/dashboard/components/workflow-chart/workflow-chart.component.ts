import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { Demande, KpiSummary } from '../../../../core/models/raffia.models';

interface ClientBar {
  client: string;
  count: number;
  percent: number;
}

@Component({
  selector: 'app-workflow-chart',
  imports: [],
  templateUrl: './workflow-chart.component.html',
  styleUrl: './workflow-chart.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WorkflowChartComponent {
  @Input({ required: true }) kpis!: KpiSummary;
  @Input({ required: true }) demandes: Demande[] = [];

  get totalDemandes(): number {
    return this.demandes.length;
  }

  get closedCount(): number {
    return this.demandes.filter((d) => d.cloture).length;
  }

  get closureRate(): number {
    if (this.totalDemandes === 0) return 0;
    return Math.round((this.closedCount / this.totalDemandes) * 100);
  }

  get topClients(): ClientBar[] {
    const map = new Map<string, number>();
    for (const d of this.demandes) {
      const c = (d.client || 'Non précisé').trim().toUpperCase();
      map.set(c, (map.get(c) ?? 0) + 1);
    }
    const sorted = Array.from(map.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
    const max = sorted[0]?.[1] ?? 1;
    return sorted.map(([client, count]) => ({
      client,
      count,
      percent: Math.round((count / max) * 100),
    }));
  }

  get supportStats(): { label: string; count: number }[] {
    const map = new Map<string, number>();
    for (const d of this.demandes) {
      const s = (d.support || 'Carton').trim();
      map.set(s, (map.get(s) ?? 0) + 1);
    }
    return Array.from(map.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count);
  }
}