import { Injectable, signal } from '@angular/core';

export type ToastTone = 'success' | 'error' | 'warning' | 'info';

export interface ToastItem {
  id: string;
  tone: ToastTone;
  title: string;
  message?: string;
}

@Injectable({
  providedIn: 'root',
})
export class ToastService {
  private readonly itemsSignal = signal<ToastItem[]>([]);
  readonly items = this.itemsSignal.asReadonly();

  show(tone: ToastTone, title: string, message?: string, durationMs = 4200): void {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    this.itemsSignal.update((list) => [...list, { id, tone, title, message }]);

    if (durationMs > 0) {
      setTimeout(() => this.dismiss(id), durationMs);
    }
  }

  success(title: string, message?: string): void {
    this.show('success', title, message);
  }

  error(title: string, message?: string): void {
    this.show('error', title, message, 6000);
  }

  warning(title: string, message?: string): void {
    this.show('warning', title, message, 5000);
  }

  info(title: string, message?: string): void {
    this.show('info', title, message);
  }

  dismiss(id: string): void {
    this.itemsSignal.update((list) => list.filter((t) => t.id !== id));
  }
}