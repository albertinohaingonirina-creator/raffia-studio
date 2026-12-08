import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { ConfirmDialogService } from '../../../core/services/confirm-dialog.service';
import { DraggableModalDirective } from '../../directives/draggable-modal.directive';

@Component({
  selector: 'app-confirm-dialog',
  imports: [MatIconModule, DraggableModalDirective],
  templateUrl: './confirm-dialog.component.html',
  styleUrl: './confirm-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConfirmDialogComponent {
  readonly dialog = inject(ConfirmDialogService);
}