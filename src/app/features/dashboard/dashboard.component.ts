import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { Expense, Income, MONTH_NAMES, MonthlySummary, Recurring, YearlySummary } from '../../core/models';
import { BillItemsService } from '../../core/services/bill-items.service';
import { DialogService } from '../../core/services/dialog.service';
import { ExpensesService } from '../../core/services/expenses.service';
import { IncomesService } from '../../core/services/incomes.service';
import { RecurringService } from '../../core/services/recurring.service';
import { ReportsService } from '../../core/services/reports.service';
import { apiErrorMessage } from '../../core/utils/api-error';
import {
  AgendaBill,
  AgendaTab,
  agendaTotals,
  availability,
  billCategory,
  billState,
  commitmentsByCategory,
  dayRef,
  groupAgenda,
  monthWord,
  stateLabel,
  tabCounts,
} from '../../core/utils/agenda';
import {
  MovementRow,
  formatMoney,
  recentMovements,
  shiftMonth,
  yearBars,
} from '../../core/utils/movements';
import { IconComponent } from '../../shared/ui/icon.component';
import { KpiCardComponent } from '../../shared/ui/kpi-card.component';
import { ProgressBarComponent } from '../../shared/ui/progress-bar.component';
import { SegmentOption, SegmentedComponent } from '../../shared/ui/segmented.component';

/**
 * Resumen (§4): "Disponible hoy" una sola vez (saldo anterior + ingresos − gastos pagados),
 * cuánto quedaría si se paga lo pendiente, ingresos y gastos del mes, avance de pagos, agenda
 * con pestañas, comprometido por categoría, últimos movimientos y el año.
 */
@Component({
  selector: 'app-dashboard',
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, KpiCardComponent, ProgressBarComponent, RouterLink, SegmentedComponent],
})
export class DashboardComponent implements OnInit {
  private readonly reports = inject(ReportsService);
  private readonly expensesApi = inject(ExpensesService);
  private readonly incomesApi = inject(IncomesService);
  private readonly recurringApi = inject(RecurringService);
  private readonly billsApi = inject(BillItemsService);
  private readonly dialog = inject(DialogService);

  protected readonly formatMoney = formatMoney;
  protected readonly today = signal(dayRef());
  protected readonly year = signal(this.today().year);
  protected readonly month = signal(this.today().month);
  protected readonly monthLabel = computed(() => `${MONTH_NAMES[this.month() - 1]} ${this.year()}`);
  protected readonly prevMonthName = computed(() => MONTH_NAMES[shiftMonth(this.year(), this.month(), -1).month - 1]);
  protected readonly isCurrentMonth = computed(() => this.year() === this.today().year && this.month() === this.today().month);

  protected readonly loading = signal(true);
  protected readonly failed = signal(false);
  private loadSeq = 0;

  private readonly summary = signal<MonthlySummary | null>(null);
  private readonly prevSummary = signal<MonthlySummary | null>(null);
  private readonly yearly = signal<YearlySummary | null>(null);
  protected readonly bills = signal<AgendaBill[]>([]);
  private readonly expenses = signal<MovementRow[]>([]);
  private readonly incomes = signal<MovementRow[]>([]);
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

  protected readonly incomesTotal = computed(() => this.summary()?.totalIncomes ?? 0);
  protected readonly regularTotal = computed(() => this.summary()?.totalExpenses ?? 0);
  protected readonly paidTotal = computed(() => this.regularTotal() + this.totals().paid);
  protected readonly previousBalance = computed(() => this.prevSummary()?.balance ?? 0);
  protected readonly avail = computed(() =>
    availability(this.previousBalance(), this.incomesTotal(), this.paidTotal(), this.totals().pending),
  );
  protected readonly incomeCount = computed(() => this.incomes().length);

  protected readonly commitments = computed(() =>
    commitmentsByCategory(
      (this.summary()?.byCategory ?? []).map(c => ({ category: c.category as never, total: c.total })),
      this.bills(),
    ),
  );
  protected readonly recent = computed(() => recentMovements(this.expenses(), this.incomes(), 5));
  protected readonly bars = computed(() => yearBars(this.yearly()?.months ?? []));
  protected readonly yearAria = computed(() => {
    const months = this.yearly()?.months ?? [];
    const inc = months.reduce((s, m) => s + m.incomes, 0);
    const exp = months.reduce((s, m) => s + m.expenses, 0);
    return `Ingresos vs. gastos ${this.year()}: ingresos ${formatMoney(inc)}, gastos ${formatMoney(exp)}.`;
  });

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
    this.summary.set(null);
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
    const prev = shiftMonth(this.year(), this.month(), -1);
    forkJoin({
      summary: this.reports.getMonthly(this.year(), this.month()).pipe(catchError(() => of(null))),
      prevSummary: this.reports.getMonthly(prev.year, prev.month).pipe(catchError(() => of(null))),
      expenses: this.expensesApi.getAll(this.year(), this.month()).pipe(catchError(() => of([] as Expense[]))),
      incomes: this.incomesApi.getAll(this.year(), this.month()).pipe(catchError(() => of([] as Income[]))),
      bills: this.billsApi.getByMonth(this.year(), this.month()).pipe(catchError(() => of(null))),
      yearly: this.reports.getYearly(this.year()).pipe(catchError(() => of(null))),
      pending: this.recurringApi.getPending().pipe(catchError(() => of([] as Recurring[]))),
    }).subscribe(r => {
      if (seq !== this.loadSeq) return;
      this.loading.set(false);
      // Sin resumen ni agenda no hay nada confiable que mostrar.
      if (!r.summary || !r.prevSummary || !r.bills) {
        // Recarga silenciosa que falla: se conservan los datos que ya había.
        if (silent && this.summary() !== null) {
          void this.dialog.error('No pudimos actualizar el resumen', 'Revisa tu conexión e intenta de nuevo.');
        } else {
          this.failed.set(true);
        }
        return;
      }
      this.summary.set(r.summary);
      this.prevSummary.set(r.prevSummary);
      this.expenses.set(r.expenses as unknown as MovementRow[]);
      this.incomes.set(r.incomes as unknown as MovementRow[]);
      this.bills.set(r.bills as unknown as AgendaBill[]);
      this.yearly.set(r.yearly);
      this.pendingRecurring.set(r.pending);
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
  protected movementMeta(m: { category: string; date: string }): string {
    const [, mm, dd] = m.date.split('-').map(Number);
    return `${m.category} · ${dd} ${monthWord(mm).slice(0, 3)}`;
  }
  protected get emptyText(): string {
    if (this.bills().length === 0) return `Aún no hay pagos en ${this.monthLabel()}.`;
    return this.tab() === 'paid' ? 'Aún no has marcado pagos este mes.' : 'Todo al día. No tienes pagos pendientes.';
  }
}
