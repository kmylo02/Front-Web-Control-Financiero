import { DOCUMENT } from '@angular/common';
import { Component, DestroyRef, ElementRef, OnInit, inject, signal, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterOutlet } from '@angular/router';
import { AuthService } from '../core/services/auth.service';
import { DialogService } from '../core/services/dialog.service';
import { NotificationsService } from '../core/services/notifications.service';
import { ThemeService } from '../core/services/theme.service';
import { CalculatorComponent } from '../shared/ui/calculator.component';
import { MobileNavComponent } from './mobile-nav.component';
import { TopNavComponent } from './top-nav.component';

/** Corte de §7: por debajo, MobileNav; desde aquí, TopNav. */
export const DESKTOP_QUERY = '(min-width: 768px)';

/**
 * Marco de las pantallas con sesión: TopNav (≥ 768px) o MobileNav (< 768px).
 *
 * Se monta solo una de las dos (no se ocultan con CSS): así, si la ventana cruza el
 * corte con la hoja "Más" o el menú de cuenta abiertos, se destruyen con su barra y no
 * dejan el scroll bloqueado ni el foco en un elemento invisible.
 *
 * Sin OnPush a propósito: las pantallas que van en el <router-outlet> aún usan la
 * detección de cambios por defecto y, bajo un padre OnPush, no se refrescarían.
 */
@Component({
  selector: 'app-layout',
  imports: [RouterOutlet, TopNavComponent, MobileNavComponent, CalculatorComponent],
  styleUrl: './layout.component.scss',
  template: `
    <a class="skip" href="#contenido" (click)="skipToContent($event)">Saltar al contenido</a>

    @if (isDesktop()) {
      <cf-top-nav [user]="user()" [unread]="unread()" (logout)="confirmLogout()" />
    }

    <main #main id="contenido" class="main" tabindex="-1">
      <div class="cf-container main__inner">
        <router-outlet />
      </div>
    </main>

    <cf-calculator [sheet]="!isDesktop()" />

    @if (!isDesktop()) {
      <cf-mobile-nav [user]="user()" [unread]="unread()" (logout)="confirmLogout()" />
    }
  `,
})
export class LayoutComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly dialogs = inject(DialogService);
  private readonly notifications = inject(NotificationsService);
  private readonly theme = inject(ThemeService);
  private readonly main = viewChild.required<ElementRef<HTMLElement>>('main');
  private readonly mobileNav = viewChild(MobileNavComponent);

  protected readonly user = toSignal(this.auth.currentUser$, { initialValue: this.auth.currentUser });
  protected readonly unread = toSignal(this.notifications.unreadCount$, { initialValue: 0 });
  protected readonly isDesktop = signal(true);

  constructor() {
    const media = inject(DOCUMENT).defaultView?.matchMedia?.(DESKTOP_QUERY);
    if (media) {
      this.isDesktop.set(media.matches);
      const onChange = (e: MediaQueryListEvent) => this.isDesktop.set(e.matches);
      media.addEventListener('change', onChange);
      inject(DestroyRef).onDestroy(() => media.removeEventListener('change', onChange));
    }
  }

  ngOnInit(): void {
    this.notifications.getUnreadCount().subscribe({ error: () => undefined });
    // Por si el tema se cambió en otro equipo desde el último inicio de sesión.
    this.theme.syncFromServer();
  }

  protected async confirmLogout(): Promise<void> {
    const ok = await this.dialogs.confirm({
      title: '¿Cerrar sesión?',
      text: 'Tus datos quedan guardados. Para volver tendrás que ingresar con tu correo y contraseña.',
      confirmText: 'Cerrar sesión',
      tone: 'danger',
      icon: 'logout',
    });
    if (!ok) return;
    this.mobileNav()?.closeMore();
    this.auth.logout();
  }

  /** El href="#contenido" no sirve con <base href="/">: se mueve el foco a mano. */
  protected skipToContent(event: Event): void {
    event.preventDefault();
    this.main().nativeElement.focus();
  }
}
