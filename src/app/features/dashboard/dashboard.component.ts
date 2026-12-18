import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { MONTH_NAMES, PeriodSalary, Recurring } from '../../core/models';
import { BillItemsService } from '../../core/services/bill-items.service';
import { DialogService } from '../../core/services/dialog.service';
import { PayConfigService } from '../../core/services/pay-config.service';
import { PeriodSalariesService } from '../../core/services/period-salaries.service';
import { RecurringService } from '../../core/services/recurring.service';
import { apiErrorMessage } from '../../core/utils/api-error';
import {
  AgendaBill,
  AgendaTab,
  agendaTotals,
  billCategory,
  billDay,
  billState,
  commitmentsByCategory,
  dayRef,
  groupAgenda,
  monthWord,
  nextPayment,
  stateLabel,
  tabCounts,
} from '../../core/utils/agenda';
import { formatMoney, shiftMonth } from '../../core/utils/movements';
import { balanceText, effectiveSalaries, periodTitle } from '../../core/utils/pay-periods-ui';
import { PeriodSummary, currentPeriod, groupByPeriod } from '../../core/utils/periods';
import { IconComponent } from '../../shared/ui/icon.component';
import { KpiCardComponent } from '../../shared/ui/kpi-card.component';
import { ProgressBarComponent } from '../../shared/ui/progress-bar.component';
import { SegmentOption, SegmentedComponent } from '../../shared/ui/segmented.component';

/**
 * Resumen (§4, Fase 11): qué falta por pagar este mes, cada sueldo con lo que sobra o falta,
 * avance de pagos, agenda con pestañas y comprometido por categoría. Los gastos e ingresos del
 * día a día están ocultos: todo sale de los pagos de la agenda y del sueldo de cada periodo.
 */
@Component({
  selector: 'app-dashboard',
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, KpiCardComponent, ProgressBarComponent, RouterLink, SegmentedComponent],
})
export class DashboardComponent implements OnInit {
  private readonly recurringApi = inject(RecurringService);
  private readonly billsApi = inject(BillItemsService);
  private readonly salariesApi = inject(PeriodSalariesService);
  private readonly pay = inject(PayConfigService);
  private readonly dialog = inject(DialogService);

  protected readonly formatMoney = formatMoney;
  protected readonly today = signal(dayRef());
  protected readonly year = signal(this.today().year);
  protected readonly month = signal(this.today().month);
  protected readonly monthLabel = computed(() => `${MONTH_NAMES[this.month() - 1]} ${this.year()}`);
  protected readonly isCurrentMonth = computed(() => this.year() === this.today().year && this.month() === this.today().month);

  protected readonly loading = signal(true);
  protected readonly failed = signal(false);
  private loadSeq = 0;
  private loadedOnce = false;

  protected readonly bills = signal<AgendaBill[]>([]);
  private readonly salaries = signal<PeriodSalary[]>([]);
  protected readonly pendingRecurring = signal<Recurring[]>([]);
  protected readonly busyId = signal<string | null>(null);

  protected readonly tab = signal<AgendaTab>('pending');
  protected readonly counts = computed(() => tabCounts(this.bills()));
  protected readonly tabOptions = computed<SegmentOption<AgendaTab>[]>(() => [
    { value: 'pending', label: 'Por pagar', count: this.counts().pending },
    { value: 'paid', label: 'Pagados', count: this.counts().paid },
    { value: 'all', label: 'Todos', count: this.counts().all },
  ]);
  protected readonly agendaGroups = computed(() => groupAgenda(this.bills(), this.today(), this.tab()));
  protected readonly agendaRows = computed(() => this.agendaGroups().flatMap(g => g.bills).slice(0, 6));
  protected readonly totals = computed(() => agendaTotals(this.bills(), this.today()));
  protected readonly next = computed(() => nextPayment(this.bills(), this.today()));

  /** Un resumen por sueldo: pagos, sueldo y cuánto sobra o falta. */
  protected readonly periods = computed<PeriodSummary<AgendaBill>[]>(() =>
    groupByPeriod(
      this.bills(),
      effectiveSalaries(this.salaries(), this.pay.defaultSalaries(), this.pay.config()),
      this.year(),
      this.month(),
      this.pay.config(),
    ),
  );
  /** Periodo en el que estamos hoy (solo tiene sentido en el mes actual y con dos sueldos). */
  protected readonly activePeriod = computed(() =>
    this.isCurrentMonth() && this.periods().length === 2 ? currentPeriod(this.today(), this.pay.config()) : null,
  );

  protected readonly commitments = computed(() => commitmentsByCategory([], this.bills()));

  constructor(title: Title) {
    title.setTitle('Resumen · Control Financiero');
    // Vencido / próximo dependen de "hoy": se reevalúa si cambia el día con la pantalla abierta.
    const timer = setInterval(() => this.refreshToday(), 60_000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  ngOnInit(): void {
    this.load();
  }

  protected changeMonth(delta: number): void {
    const next = shiftMonth(this.year(), this.month(), delta);
    this.year.set(next.year);
    this.month.set(next.month);
    this.load();
  }

  private refreshToday(): void {
    const now = dayRef();
    const cur = this.today();
    if (now.day !== cur.day || now.month !== cur.month || now.year !== cur.year) this.today.set(now);
  }

  protected load(silent = false): void {
    this.refreshToday();
    const seq = ++this.loadSeq;
    if (!silent) this.loading.set(true);
    this.failed.set(false);
    forkJoin({
      bills: this.billsApi.getByMonth(this.year(), this.month()).pipe(catchError(() => of(null))),
      salaries: this.salariesApi.getByMonth(this.year(), this.month()).pipe(catchError(() => of(null))),
      pay: this.pay.load().pipe(catchError(() => of(null))),
      pending: this.recurringApi.getPending().pipe(catchError(() => of([] as Recurring[]))),
    }).subscribe(r => {
      if (seq !== this.loadSeq) return;
      this.loading.set(false);
      // Sin agenda, sueldos ni configuración de cobro se mostraría un "sobra/falta" falso.
      if (!r.bills || !r.salaries || !r.pay) {
        // Recarga silenciosa que falla: se conservan los datos que ya había.
        if (silent && this.loadedOnce) {
          void this.dialog.error('No pudimos actualizar el resumen', 'Revisa tu conexión e intenta de nuevo.');
        } else {
          this.failed.set(true);
        }
        return;
      }
      this.bills.set(r.bills as unknown as AgendaBill[]);
      this.salaries.set(r.salaries);
      this.pendingRecurring.set(r.pending);
      this.loadedOnce = true;
    });
  }

  protected togglePaid(bill: AgendaBill): void {
    if (this.busyId()) return;
    this.busyId.set(bill._id);
    this.billsApi.setPaid(bill._id, bill.status !== 'paid').subscribe({
      next: () => {
        this.busyId.set(null);
        this.load(true); // los totales dependen del estado: se recalcula todo
      },
      error: (err: unknown) => {
        this.busyId.set(null);
        void this.dialog.error('No se pudo actualizar el pago', apiErrorMessage(err, 'Intenta de nuevo.'));
      },
    });
  }

  protected title(p: PeriodSummary<AgendaBill>): string {
    return periodTitle(p.index, p.payDay, this.pay.config());
  }
  /** Valor grande de la tarjeta del sueldo: lo que sobra o falta, o "Sin sueldo". */
  protected balanceValue(p: PeriodSummary<AgendaBill>): string {
    if (p.balance === null) return 'Sin sueldo';
    return `${p.status === 'shortfall' ? '− ' : ''}${formatMoney(p.balance)}`;
  }
  protected balanceHint(p: PeriodSummary<AgendaBill>): string {
    return `${balanceText(p.status, p.balance)} · Pagos ${formatMoney(p.total)}`;
  }
  protected tone(p: PeriodSummary<AgendaBill>): 'default' | 'positive' | 'danger' {
    return p.status === 'surplus' ? 'positive' : p.status === 'shortfall' ? 'danger' : 'default';
  }

  protected day(bill: AgendaBill): number {
    return billDay(bill);
  }
  protected label(bill: AgendaBill): string {
    return stateLabel(bill, this.today());
  }
  protected state(bill: AgendaBill) {
    return billState(bill, this.today());
  }
  protected catName(bill: AgendaBill): string {
    return billCategory(bill)?.name ?? 'Sin categoría';
  }
  protected dayText(bill: AgendaBill): string {
    return monthWord(bill.month).slice(0, 3);
  }
  protected get emptyText(): string {
    if (this.bills().length === 0) return `Aún no hay pagos en ${this.monthLabel()}.`;
    return this.tab() === 'paid' ? 'Aún no has marcado pagos este mes.' : 'Todo al día. No tienes pagos pendientes.';
  }
}
