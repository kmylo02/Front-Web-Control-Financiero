import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { filter, map } from 'rxjs';
import { User } from '../core/models';
import { DialogComponent } from '../shared/ui/dialog.component';
import { IconComponent } from '../shared/ui/icon.component';
import { MOBILE_MORE, MOBILE_TABS, NOTIFICATIONS_PATH, initialsOf } from './nav-items';
import { ThemePickerComponent } from './theme-picker.component';

/** Barra inferior móvil (§2.2, < 768px) y hoja "Más". */
@Component({
  selector: 'cf-mobile-nav',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, RouterLinkActive, IconComponent, DialogComponent, ThemePickerComponent],
  styleUrl: './mobile-nav.component.scss',
  template: `
    <nav aria-label="Principal" class="bar">
      @for (tab of tabs.slice(0, 2); track tab.path) {
        <a class="bar__tab" [routerLink]="tab.path" routerLinkActive="is-active" ariaCurrentWhenActive="page">
          <cf-icon [name]="tab.icon" [size]="22" />{{ tab.label }}
        </a>
      }
      <!-- TODO(Fase 4): la pantalla de Gastos debe abrir el formulario al recibir ?nuevo=1. -->
      <a class="bar__add" routerLink="/expenses" [queryParams]="{ nuevo: 1 }" aria-label="Registrar gasto">
        <cf-icon name="plus" [size]="24" [strokeWidth]="2.2" />
      </a>
      @for (tab of tabs.slice(2); track tab.path) {
        <a class="bar__tab" [routerLink]="tab.path" routerLinkActive="is-active" ariaCurrentWhenActive="page">
          <cf-icon [name]="tab.icon" [size]="22" />{{ tab.label }}
        </a>
      }
      <button
        type="button"
        class="bar__tab"
        [class.is-active]="inMore() || moreOpen()"
        aria-haspopup="dialog"
        [attr.aria-expanded]="moreOpen()"
        (click)="moreOpen.set(true)"
      >
        <span class="bar__icon-wrap">
          <cf-icon name="menu" [size]="22" />
          @if (unread() > 0) {
            <span class="bar__dot" aria-hidden="true"></span>
          }
        </span>
        Más
        @if (unread() > 0) {
          <span class="cf-sr-only">, {{ unread() }} notificaciones sin leer</span>
        }
      </button>
    </nav>

    @if (moreOpen()) {
      <cf-dialog heading="Más opciones" headingHidden [closeButton]="false" (dismiss)="moreOpen.set(false)">
        <div class="more__who">
          <span class="more__avatar" aria-hidden="true">{{ initials() }}</span>
          <span class="more__names">
            <span class="more__name">{{ user()?.name }}</span>
            <span class="more__email">{{ user()?.email }}</span>
          </span>
        </div>
        <ul class="more__links">
          @for (link of more; track link.path) {
            <li>
              <a
                class="more__link"
                [routerLink]="link.path"
                routerLinkActive="is-active"
                ariaCurrentWhenActive="page"
                (click)="moreOpen.set(false)"
              >
                <cf-icon [name]="link.icon" />
                <span class="more__label">{{ link.label }}</span>
                @if (link.path === notificationsPath && unread() > 0) {
                  <span class="more__badge">{{ unread() }} {{ unread() === 1 ? 'nueva' : 'nuevas' }}</span>
                }
              </a>
            </li>
          }
        </ul>
        <cf-theme-picker class="more__theme" />
        <button type="button" class="more__logout" (click)="logout.emit()">
          <cf-icon name="logout" />
          Cerrar sesión
        </button>
      </cf-dialog>
    }
  `,
})
export class MobileNavComponent {
  private readonly router = inject(Router);

  readonly user = input<User | null>(null);
  readonly unread = input(0);
  readonly logout = output<void>();

  protected readonly tabs = MOBILE_TABS;
  protected readonly more = MOBILE_MORE;
  protected readonly notificationsPath = NOTIFICATIONS_PATH;
  protected readonly moreOpen = signal(false);
  protected readonly initials = computed(() => initialsOf(this.user()?.name));

  private readonly url = toSignal(
    this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      map((e) => e.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );

  /** "Más" se marca activo cuando la sección actual vive dentro de la hoja. */
  protected readonly inMore = computed(() => {
    const path = this.url().split(/[?#]/)[0];
    return MOBILE_MORE.some((l) => path === l.path || path.startsWith(l.path + '/'));
  });

  closeMore(): void {
    this.moreOpen.set(false);
  }
}
