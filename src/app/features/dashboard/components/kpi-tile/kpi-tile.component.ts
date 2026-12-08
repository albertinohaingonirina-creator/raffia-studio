import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

export type KpiTileStyle = 'light' | 'warm' | 'dark-alert' | 'dark-warn' | 'dark-ok';

@Component({
  selector: 'app-kpi-tile',
  imports: [MatIconModule],
  templateUrl: './kpi-tile.component.html',
  styleUrl: './kpi-tile.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class KpiTileComponent {
  @Input({ required: true }) label!: string;
  @Input({ required: true }) value!: number;
  @Input({ required: true }) hint!: string;
  @Input({ required: true }) icon!: string;
  @Input() tileStyle: KpiTileStyle = 'light';
  @Input() totalRef = 0;
  @Input() pulse = false;

  get ratioPercent(): number {
    if (!this.totalRef || this.totalRef <= 0) return 0;
    return Math.min(100, Math.round((this.value / this.totalRef) * 100));
  }
}