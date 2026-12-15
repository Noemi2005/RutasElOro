import { Injectable, signal } from '@angular/core';
import { Network } from '@capacitor/network';

@Injectable({ providedIn: 'root' })
export class NetworkService {
  readonly isOnline = signal<boolean>(typeof navigator !== 'undefined' ? navigator.onLine : true);

  constructor() {
    this.init();
  }

  private async init(): Promise<void> {
    try {
      const status = await Network.getStatus();
      this.isOnline.set(status.connected);
      Network.addListener('networkStatusChange', (s) => {
        this.isOnline.set(s.connected);
      });
    } catch {
      // Fallback para entorno web/pruebas
      if (typeof window !== 'undefined') {
        window.addEventListener('online', () => this.isOnline.set(true));
        window.addEventListener('offline', () => this.isOnline.set(false));
      }
    }
  }
}
