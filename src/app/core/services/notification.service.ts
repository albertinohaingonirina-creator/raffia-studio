import { Injectable, computed, inject, signal } from '@angular/core';
import { AppNotification } from '../models/raffia.models';
import { ApiService } from './api.service';

@Injectable({
  providedIn: 'root',
})
export class NotificationService {
  private readonly api = inject(ApiService);

  readonly notifications = signal<AppNotification[]>([]);
  readonly loading = signal(false);

  readonly unreadCount = computed(
    () => this.notifications().filter((n) => !n.read).length
  );

  async refresh(): Promise<void> {
    this.loading.set(true);
    try {
      const list = await this.api.getNotifications();
      this.notifications.set(list);
    } catch {
      // Silencieux pour ne pas perturber la navigation
    } finally {
      this.loading.set(false);
    }
  }

  async markAsRead(id: string): Promise<void> {
    this.notifications.update((list) =>
      list.map((n) => (n.id === id ? { ...n, read: true } : n))
    );
    try {
      await this.api.markNotificationRead(id);
    } catch {
      // Ignorer
    }
  }

  async markAllAsRead(): Promise<void> {
    this.notifications.update((list) => list.map((n) => ({ ...n, read: true })));
    try {
      await this.api.markAllNotificationsRead();
    } catch {
      // Ignorer
    }
  }
}