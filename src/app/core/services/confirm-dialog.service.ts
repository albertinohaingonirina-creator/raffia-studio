import { Injectable, signal } from '@angular/core';

export type ConfirmVariant = 'danger' | 'warning' | 'primary';

export interface ConfirmDialogOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: ConfirmVariant;
}

export interface ConfirmDialogState extends ConfirmDialogOptions {
  open: boolean;
}

@Injectable({
  providedIn: 'root',
})
export class ConfirmDialogService {
  private resolver: ((value: boolean) => void) | null = null;

  readonly state = signal<ConfirmDialogState>({
    open: false,
    title: '',
    message: '',
    confirmLabel: 'Confirmer',
    cancelLabel: 'Annuler',
    variant: 'danger',
  });

  open(options: ConfirmDialogOptions): Promise<boolean> {
    if (this.resolver) {
      this.resolver(false);
    }
    this.state.set({
      open: true,
      title: options.title,
      message: options.message,
      confirmLabel: options.confirmLabel ?? 'Confirmer',
      cancelLabel: options.cancelLabel ?? 'Annuler',
      variant: options.variant ?? 'danger',
    });

    return new Promise<boolean>((resolve) => {
      this.resolver = resolve;
    });
  }

  resolve(accepted: boolean): void {
    this.state.update((s) => ({ ...s, open: false }));
    if (this.resolver) {
      this.resolver(accepted);
      this.resolver = null;
    }
  }
}