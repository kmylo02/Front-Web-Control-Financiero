import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { User } from '../core/models';
import { IconComponent } from '../shared/ui/icon.component';
import { BrandComponent } from './brand.component';
import { NAV_ITEMS, NOTIFICATIONS_PATH, initialsOf } from './nav-items';
import { ThemePickerComponent } from './theme-picker.component';

/**
 * Barra superior de escritorio (§2.1, ≥ 768px). El menú de cuenta es un panel
 * desplegable (botón con aria-expanded) y no un role="menu": contiene un grupo de
 * radios de tema, que no puede ir dentro de un menú ARIA.
 */
@Component({
  selector: 'cf-top-nav',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, RouterLinkActive, IconComponent, BrandComponent, ThemePickerComponent],
  styleUrl: './top-nav.component.scss',
  host: {
    '(document:pointerdown)': 'onDocumentPointer($event)',
  },
  template: `
    <header class="top">
      <div class="top__inner">
        <cf-brand />

        <nav aria-label="Principal" class="top__nav">
          <ul>
            @for (item of items; track item.path) {
              <li>
                <a
                  class="top__link"
                  [routerLink]="item.path"
                  routerLinkActive="is-active"
                  ariaCurrentWhenActive="page"
                  >{{ item.label }}</a
                >
              </li>
            }
          </ul>
        </nav>

        <div class="top__actions">
          <a class="top__icon" [routerLink]="notificationsPath" [attr.aria-label]="bellLabel()">
            <cf-icon name="bell" [size]="22" />
            @if (unread() > 0) {
              <span class="top__dot" aria-hidden="true"></span>
            }
          </a>

          <div class="account">
            <button
              #accountButton
              type="button"
              class="top__icon account__button"
              [class.is-open]="menuOpen()"
              [attr.aria-label]="'Cuenta de ' + (user()?.name ?? 'usuario')"
              [attr.aria-expanded]="menuOpen()"
              aria-controls="cf-account-panel"
              (click)="menuOpen.set(!menuOpen())"
            >
              <span class="avatar">{{ initials() }}</span>
            </button>

            @if (menuOpen()) {
              <div
                #panel
                id="cf-account-panel"
                class="account__panel"
                role="group"
                aria-label="Cuenta"
                (keydown.escape)="closeMenu(true)"
                (focusout)="onPanelFocusOut($event)"
              >
                <div class="account__who">
                  <span class="avatar avatar--inverse" aria-hidden="true">{{ initials() }}</span>
                  <span class="account__names">
                    <span class="account__name">{{ user()?.name }}</span>
                    <span class="account__email">{{ user()?.email }}</span>
                  </span>
                </div>
                <!-- TODO(Fase 8): "Mi perfil" y "Configuración" del diseño aún no tienen pantalla. -->
                <cf-theme-picker class="account__theme" />
                <button type="button" class="account__logout" (click)="requestLogout()">
                  <cf-icon name="logout" />
                  Cerrar sesión
                </button>
              </div>
            }
          </div>
        </div>
      </div>
    </header>
  `,
})
export class TopNavComponent {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly accountButton = viewChild.required<ElementRef<HTMLButtonElement>>('accountButton');

  readonly user = input<User | null>(null);
  readonly unread = input(0);
  readonly logout = output<void>();

  protected readonly items = NAV_ITEMS;
  protected readonly notificationsPath = NOTIFICATIONS_PATH;
  protected readonly menuOpen = signal(false);
  protected readonly initials = computed(() => initialsOf(this.user()?.name));
  protected readonly bellLabel = computed(() => {
    const n = this.unread();
    return n > 0 ? `Notificaciones: ${n} sin leer` : 'Notificaciones';
  });

  closeMenu(returnFocus = false): void {
    this.menuOpen.set(false);
    if (returnFocus) this.accountButton().nativeElement.focus();
  }

  protected requestLogout(): void {
    this.closeMenu(true);
    this.logout.emit();
  }

  protected onDocumentPointer(event: PointerEvent): void {
    if (!this.menuOpen()) return;
    const account = this.host.nativeElement.querySelector('.account');
    if (account && !account.contains(event.target as Node)) this.closeMenu();
  }

  /** Cierra si el foco sale del panel (Tab fuera), salvo que vuelva al botón de cuenta. */
  protected onPanelFocusOut(event: FocusEvent): void {
    const next = event.relatedTarget as Node | null;
    const account = this.host.nativeElement.querySelector('.account');
    if (next && account && !account.contains(next)) this.closeMenu();
  }
}
