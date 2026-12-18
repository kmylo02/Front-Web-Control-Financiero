import { ChangeDetectionStrategy, Component, computed, inject, output, signal } from '@angular/core';
import { PayFrequency } from '../../core/utils/periods';
import { PayConfigService } from '../../core/services/pay-config.service';
import { apiErrorMessage } from '../../core/utils/api-error';
import { formatAmountInput } from '../../core/utils/movements';
import {
  PayFormValue,
  hasPayErrors,
  toDefaultSalaries,
  toPayConfig,
  toPayForm,
  validatePayForm,
} from '../../core/utils/pay-periods-ui';
import { DialogComponent } from '../../shared/ui/dialog.component';

/**
 * "Cuándo cobras": mensual o quincenal, los días de cobro y el sueldo que se precarga en cada
 * periodo. Cambiarlo reasigna los pagos a los nuevos periodos (los fijados a mano se conservan).
 */
@Component({
  selector: 'app-pay-settings',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DialogComponent],
  styles: `
    .form {
      display: grid;
      gap: 16px;
    }
    .choices {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px;
      margin: 0;
      padding: 0;
      border: 0;
      min-width: 0;
    }
    .choices legend {
      padding: 0;
      margin-bottom: 8px;
      font-weight: 600;
      color: var(--cf-text);
    }
    .choice {
      display: flex;
      align-items: center;
      gap: 10px;
      min-height: var(--cf-tap);
      padding: 10px 14px;
      border: 1px solid var(--cf-border);
      border-radius: var(--cf-radius-control);
      background: var(--cf-surface);
      cursor: pointer;
    }
    .choice:has(input:checked) {
      border-color: var(--cf-positive-strong);
      background: var(--cf-segment-bg);
    }
    .choice:has(input:focus-visible) {
      outline: 2px solid var(--cf-focus);
      outline-offset: 2px;
    }
    .choice input {
      width: 18px;
      height: 18px;
      accent-color: var(--cf-positive-strong);
      flex: none;
    }
    .row {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
    }
    .optional {
      font-weight: 400;
      color: var(--cf-text-3);
    }
    .help {
      margin: 0;
      color: var(--cf-text-2);
      font-size: 0.875rem;
    }
    .note {
      margin: 0;
      padding: 10px 12px;
      border-radius: var(--cf-radius-control);
      background: var(--cf-segment-bg);
      color: var(--cf-text-2);
      font-size: 0.875rem;
    }
    @media (max-width: 480px) {
      .choices,
      .row {
        grid-template-columns: 1fr;
      }
    }
  `,
  template: `
    <cf-dialog
      heading="Cuándo cobras"
      description="Tus pagos se agrupan por el sueldo con el que los vas a pagar."
      [width]="520"
      (dismiss)="close()"
    >
      <form class="form" novalidate (submit)="save($event)">
        <fieldset class="choices">
          <legend>Frecuencia de cobro</legend>
          <label class="choice">
            <input type="radio" name="freq" value="monthly" [checked]="form().frequency === 'monthly'" (change)="setFrequency('monthly')" />
            <span>Mensual</span>
          </label>
          <label class="choice">
            <input type="radio" name="freq" value="biweekly" [checked]="form().frequency === 'biweekly'" (change)="setFrequency('biweekly')" />
            <span>Quincenal</span>
          </label>
        </fieldset>

        <div class="row">
          <div class="cf-field">
            <label class="cf-label" for="ps-d1">{{ biweekly() ? 'Primer cobro (día)' : 'Día de cobro' }}</label>
            <input
              id="ps-d1"
              cfAutofocus
              class="cf-input"
              type="text"
              inputmode="numeric"
              autocomplete="off"
              maxlength="2"
              [value]="form().day1"
              [attr.aria-invalid]="tried() && errors().day1 ? 'true' : null"
              [attr.aria-describedby]="tried() && errors().day1 ? 'ps-d1-err' : null"
              (input)="onText('day1', $event)"
            />
            @if (tried() && errors().day1) {
              <span id="ps-d1-err" class="cf-field-error" role="alert">{{ errors().day1 }}</span>
            }
          </div>
          @if (biweekly()) {
            <div class="cf-field">
              <label class="cf-label" for="ps-d2">Segundo cobro (día)</label>
              <input
                id="ps-d2"
                class="cf-input"
                type="text"
                inputmode="numeric"
                autocomplete="off"
                maxlength="2"
                [value]="form().day2"
                [attr.aria-invalid]="tried() && errors().day2 ? 'true' : null"
                [attr.aria-describedby]="tried() && errors().day2 ? 'ps-d2-err' : null"
                (input)="onText('day2', $event)"
              />
              @if (tried() && errors().day2) {
                <span id="ps-d2-err" class="cf-field-error" role="alert">{{ errors().day2 }}</span>
              }
            </div>
          }
        </div>
        <p class="help">
          @if (biweekly()) {
            Los pagos que vencen hasta el día {{ form().day1 || '…' }} se pagan con el primer sueldo y el resto con el segundo.
          } @else {
            Todos los pagos del mes se pagan con tu sueldo mensual.
          }
          Los días 29 a 31 caen el último día de los meses cortos.
        </p>

        <div class="row">
          <div class="cf-field">
            <label class="cf-label" for="ps-s1">
              {{ biweekly() ? 'Sueldo 1' : 'Sueldo' }} <span class="optional">(opcional)</span>
            </label>
            <div class="cf-amount">
              <span class="cf-amount__prefix" aria-hidden="true">$</span>
              <input
                id="ps-s1"
                class="cf-input"
                type="text"
                inputmode="numeric"
                autocomplete="off"
                placeholder="0"
                [value]="form().salary1"
                [attr.aria-invalid]="tried() && errors().salary1 ? 'true' : null"
                [attr.aria-describedby]="tried() && errors().salary1 ? 'ps-s1-err' : null"
                (input)="onAmount('salary1', $event)"
              />
            </div>
            @if (tried() && errors().salary1) {
              <span id="ps-s1-err" class="cf-field-error" role="alert">{{ errors().salary1 }}</span>
            }
          </div>
          @if (biweekly()) {
            <div class="cf-field">
              <label class="cf-label" for="ps-s2">Sueldo 2 <span class="optional">(opcional)</span></label>
              <div class="cf-amount">
                <span class="cf-amount__prefix" aria-hidden="true">$</span>
                <input
                  id="ps-s2"
                  class="cf-input"
                  type="text"
                  inputmode="numeric"
                  autocomplete="off"
                  placeholder="0"
                  [value]="form().salary2"
                  [attr.aria-invalid]="tried() && errors().salary2 ? 'true' : null"
                  [attr.aria-describedby]="tried() && errors().salary2 ? 'ps-s2-err' : null"
                  (input)="onAmount('salary2', $event)"
                />
              </div>
              @if (tried() && errors().salary2) {
                <span id="ps-s2-err" class="cf-field-error" role="alert">{{ errors().salary2 }}</span>
              }
            </div>
          }
        </div>
        <p class="help">Si lo escribes, se usa como sueldo de cada periodo y puedes ajustarlo mes a mes.</p>

        @if (changed()) {
          <p class="note" role="status">Tus pagos se reasignan a los nuevos periodos. Los que fijaste a mano se conservan.</p>
        }
        @if (serverError()) {
          <p class="cf-form-alert" role="alert">{{ serverError() }}</p>
        }

        <div class="cf-dialog-actions">
          <button type="button" class="cf-btn cf-btn--secondary" [disabled]="saving()" (click)="close()">Cancelar</button>
          <button type="submit" class="cf-btn cf-btn--primary" [disabled]="saving()">
            {{ saving() ? 'Guardando…' : 'Guardar' }}
          </button>
        </div>
      </form>
    </cf-dialog>
  `,
})
export class PaySettingsComponent {
  private readonly pay = inject(PayConfigService);

  readonly closed = output<void>();
  readonly saved = output<void>();

  private readonly initial = toPayForm(this.pay.config(), this.pay.defaultSalaries());
  protected readonly form = signal<PayFormValue>(this.initial);
  protected readonly tried = signal(false);
  protected readonly saving = signal(false);
  protected readonly serverError = signal('');

  protected readonly biweekly = computed(() => this.form().frequency === 'biweekly');
  protected readonly errors = computed(() => validatePayForm(this.form()));
  /** Aviso de reasignación solo si cambió la frecuencia o los días de cobro. */
  protected readonly changed = computed(() => {
    const f = this.form();
    const i = this.initial;
    return f.frequency !== i.frequency || f.day1 !== i.day1 || (f.frequency === 'biweekly' && f.day2 !== i.day2);
  });

  protected setFrequency(frequency: PayFrequency): void {
    this.form.update(f => {
      // Al pasar a quincenal se sugieren 15 y 30 si no había un segundo día.
      if (frequency === 'biweekly' && f.day2 === '') return { ...f, frequency, day1: f.day1 === '1' ? '15' : f.day1, day2: '30' };
      return { ...f, frequency };
    });
    this.serverError.set('');
  }

  protected onText(field: 'day1' | 'day2', event: Event): void {
    const value = (event.target as HTMLInputElement).value.replace(/\D/g, '').slice(0, 2);
    (event.target as HTMLInputElement).value = value;
    this.form.update(f => ({ ...f, [field]: value }));
    this.serverError.set('');
  }

  protected onAmount(field: 'salary1' | 'salary2', event: Event): void {
    const input = event.target as HTMLInputElement;
    input.value = formatAmountInput(input.value);
    this.form.update(f => ({ ...f, [field]: input.value }));
    this.serverError.set('');
  }

  protected close(): void {
    if (!this.saving()) this.closed.emit();
  }

  protected save(event: Event): void {
    event.preventDefault();
    if (this.saving()) return;
    this.tried.set(true);
    if (hasPayErrors(this.errors())) return;
    const f = this.form();
    this.saving.set(true);
    this.serverError.set('');
    this.pay.save(toPayConfig(f), toDefaultSalaries(f)).subscribe({
      next: () => {
        this.saving.set(false);
        this.saved.emit();
      },
      error: (err: unknown) => {
        this.saving.set(false);
        this.serverError.set(apiErrorMessage(err, 'No pudimos guardar. Intenta de nuevo.'));
      },
    });
  }
}
