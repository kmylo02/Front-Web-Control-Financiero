import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { AuthShellComponent } from '../../shared/auth/auth-shell.component';
import {
  LEGAL_DOCS,
  LEGAL_DOC_LIST,
  LEGAL_DRAFT,
  LEGAL_VERSION_LINE,
  isLegalDocId,
} from '../../shared/legal/legal-content';

/** Páginas públicas /legal/terminos y /legal/privacidad (§5.2): sin sesión. */
@Component({
  selector: 'app-legal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, AuthShellComponent],
  template: `
    <cf-auth-shell [wide]="true" backLink="/auth/register" backLabel="Volver al registro">
      <article class="legal">
        <header class="cf-auth-head">
          <h1 class="cf-auth-title">Términos y privacidad</h1>
          <p class="cf-auth-lead">{{ versionLine }}</p>
        </header>

        @if (draft) {
          <p class="draft" role="note">
            <strong>Borrador para revisión legal.</strong> Completa los datos entre corchetes y haz que un
            abogado lo revise antes de publicarlo. Este aviso no se muestra en la versión final.
          </p>
        }

        <nav class="tabs" aria-label="Documentos legales">
          @for (d of docs; track d.id) {
            <a
              class="tab"
              [routerLink]="['/legal', d.id]"
              [attr.aria-current]="d.id === doc().id ? 'page' : null"
            >{{ d.label }}</a>
          }
        </nav>

        <h2 class="doc-title">{{ doc().title }}</h2>
        @for (s of doc().sections; track s.heading) {
          <section>
            <h3>{{ s.heading }}</h3>
            @for (p of s.paragraphs ?? []; track $index) {
              <p>{{ p }}</p>
            }
            @if (s.bullets?.length) {
              <ul>
                @for (b of s.bullets; track $index) {
                  <li>{{ b }}</li>
                }
              </ul>
            }
          </section>
        }
      </article>
    </cf-auth-shell>
  `,
  styles: `
    .legal {
      display: flex;
      flex-direction: column;
      gap: 20px;
    }
    .draft {
      margin: 0;
      padding: 12px 14px;
      border-radius: var(--cf-radius-control);
      background: var(--cf-warning-bg);
      color: var(--cf-warning);
      font-size: 14px;
      line-height: 1.5;
    }
    .tabs {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
    }
    .tab {
      display: inline-flex;
      align-items: center;
      min-height: var(--cf-tap);
      padding: 0 16px;
      border-radius: 999px;
      border: 1px solid var(--cf-border);
      background: var(--cf-surface);
      color: var(--cf-text);
      font-size: 14px;
      font-weight: 600;
      text-decoration: none;
    }
    .tab[aria-current='page'] {
      background: var(--cf-segment-on);
      color: var(--cf-surface);
      border-color: transparent;
    }
    .doc-title {
      margin: 8px 0 0;
      font-family: var(--cf-font-display);
      font-size: 28px;
      letter-spacing: -0.02em;
    }
    section {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    h3 {
      margin: 12px 0 0;
      font-size: 18px;
    }
    p,
    li {
      margin: 0;
      font-size: 15px;
      line-height: 1.6;
      color: var(--cf-text-2);
    }
    ul {
      margin: 0;
      padding-left: 22px;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
  `,
})
export class LegalComponent {
  protected readonly docs = LEGAL_DOC_LIST;
  protected readonly draft = LEGAL_DRAFT;
  protected readonly versionLine = LEGAL_VERSION_LINE;

  private readonly title = inject(Title);
  private readonly id = toSignal(
    inject(ActivatedRoute).paramMap.pipe(map(p => p.get('doc'))),
    { initialValue: null },
  );
  protected readonly doc = computed(() => {
    const id = this.id();
    const doc = LEGAL_DOCS[isLegalDocId(id) ? id : 'terminos'];
    this.title.setTitle(`${doc.title} · Control Financiero`);
    return doc;
  });
}
