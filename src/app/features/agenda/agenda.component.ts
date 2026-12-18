import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { Title } from '@angular/platform-browser';
import { BillItem, Category, MONTH_NAMES, PeriodSalary } from '../../core/models';
import { BillItemsService } from '../../core/services/bill-items.service';
import { CategoriesService } from '../../core/services/categories.service';
import { DialogService } from '../../core/services/dialog.service';
import { PayConfigService } from '../../core/services/pay-config.service';
import { PeriodSalariesService } from '../../core/services/period-salaries.service';
import { apiErrorMessage } from '../../core/utils/api-error';
import {
  AgendaBill,
  AgendaTab,
  BillFormErrors,
  MAX_BILL_NAME,
  agendaTotals,
  billCategory,
  billDay,
  billState,
  calendarCells,
  dayAria,
  dayRef,
  defaultBillDate,
  matchesTab,
  hasBillErrors,
  monthBounds,
  monthWord,
  nextPayment,
  stateLabel,
  tabCounts,
  validateBill,
} from '../../core/utils/agenda';
import { formatAmountInput, formatMoney, parseAmount, shiftMonth } from '../../core/utils/movements';
import {
  balanceText,
  effectiveSalaries,
  payConfigLabel,
  periodChoiceLabel,
  periodRange,
  periodSummaryAria,
  periodTitle,
  validateSalary,
} from '../../core/utils/pay-periods-ui';
import { PeriodIndex, PeriodSummary, autoPeriodOf, groupByPeriod, isValidOverride, periodCount } from '../../core/utils/periods';
import { DialogComponent } from '../../shared/ui/dialog.component';
import { EmptyStateComponent } from '../../shared/ui/empty-state.component';
import { IconComponent } from '../../shared/ui/icon.component';
import { KpiCardComponent } from '../../shared/ui/kpi-card.component';
import { ProgressBarComponent } from '../../shared/ui/progress-bar.component';
import { SegmentOption, SegmentedComponent } from '../../shared/ui/segmented.component';
import { PaySettingsComponent } from './pay-settings.component';

const WEEKDAYS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

/**
 * Agenda de pagos (§4, Fase 11): qué pagar con cada sueldo. Una tarjeta por periodo de cobro (mensual
 * o quincenal) con el sueldo, lo que suman los pagos y cuánto sobra o falta; la lista agrupa los pagos
 * por sueldo; calendario que empieza el lunes (tocar un día filtra), próximo pago, "Traer recurrentes"
 * y el formulario de pago en un modal. El estado de cada pago se calcula con la fecha de hoy.
 */
@Component({
  selector: 'app-agenda',
  templateUrl: './agenda.component.html',
  styleUrls: ['./agenda.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DialogComponent,
    EmptyStateComponent,
    IconComponent,
    KpiCardComponent,
    PaySettingsComponent,
    ProgressBarComponent,
    RouterLink,
    SegmentedComponent,
  ],
})
export class AgendaComponent implements OnInit {
  private readonly api = inject(BillItemsService);
  private readonly categoriesApi = inject(CategoriesService);
  private readonly dialog = inject(DialogService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly pay = inject(PayConfigService);
  private readonly salariesApi = inject(PeriodSalariesService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  protected readonly formatMoney = formatMoney;
  protected readonly weekdays = WEEKDAYS;
  protected readonly maxName = MAX_BILL_NAME;

  protected readonly today = signal(dayRef());
  protected readonly year = signal(this.today().year);
  protected readonly month = signal(this.today().month);
  protected readonly monthLabel = computed(() => `${MONTH_NAMES[this.month() - 1]} ${this.year()}`);

  protected readonly config = this.pay.config;
  protected readonly configLabel = computed(() => payConfigLabel(this.config()));
  protected readonly biweekly = computed(() => periodCount(this.config()) === 2);
  protected readonly salaries = signal<PeriodSalary[]>([]);
  protected readonly bills = signal<AgendaBill[]>([]);
  protected readonly categories = signal<Category[]>([]);
  protected readonly loading = signal(true);
  protected readonly loadFailed = signal(false);
  private loadSeq = 0;
  private loadedKey = '';

  protected readonly tab = signal<AgendaTab>('pending');
  protected readonly dayFilter = signal<number | null>(null);
  protected readonly busyId = signal<string | null>(null);
  protected readonly bringing = signal(false);

  protected readonly totals = computed(() => agendaTotals(this.bills(), this.today()));
  protected readonly counts = computed(() => tabCounts(this.bills()));
  protected readonly tabOptions = computed<SegmentOption<AgendaTab>[]>(() => [
    { value: 'pending', label: 'Por pagar', count: this.counts().pending },
    { value: 'paid', label: 'Pagados', count: this.counts().paid },
    { value: 'all', label: 'Todos', count: this.counts().all },
  ]);
  /** Sueldo de cada periodo: el del mes si se registró, si no el que se precarga por defecto. */
  private readonly salaryRows = computed(() => effectiveSalaries(this.salaries(), this.pay.defaultSalaries(), this.config()));
  protected readonly periods = computed<PeriodSummary<AgendaBill>[]>(() =>
    groupByPeriod(this.bills(), this.salaryRows(), this.year(), this.month(), this.config()),
  );
  /** Los pagos de cada sueldo que pasan la pestaña y el día elegidos. Los periodos vacíos se omiten. */
  protected readonly sections = computed(() =>
    this.periods()
      .map(p => {
        const rows = p.bills.filter(b => matchesTab(b, this.tab()) && (this.dayFilter() === null || billDay(b) === this.dayFilter()));
        return { period: p, rows, total: rows.reduce((sum, b) => sum + b.amount, 0) };
      })
      .filter(section => section.rows.length > 0),
  );
  protected readonly visibleCount = computed(() => this.sections().reduce((n, section) => n + section.rows.length, 0));
  protected readonly cells = computed(() => calendarCells(this.year(), this.month(), this.bills(), this.today()));
  protected readonly next = computed(() => nextPayment(this.bills(), this.today()));

  // ── Formulario ──────────────────────────────────────────────────────
  protected readonly formOpen = signal(false);
  protected readonly editing = signal<AgendaBill | null>(null);
  protected readonly fName = signal('');
  protected readonly fAmount = signal('');
  protected readonly fDate = signal('');
  protected readonly fCategory = signal('');
  protected readonly fRepeat = signal(false);
  protected readonly fPaid = signal(false);
  /** 'auto' = según la fecha; '1' o '2' = fijado a un sueldo (solo si cobra quincenal). */
  protected readonly fPeriod = signal<'auto' | '1' | '2'>('auto');
  protected readonly tried = signal(false);
  protected readonly saving = signal(false);
  protected readonly serverError = signal('');

  protected readonly bounds = computed(() => monthBounds(this.year(), this.month()));
  protected readonly errors = computed<BillFormErrors>(() =>
    validateBill(
      {
        name: this.fName(),
        amount: this.fAmount(),
        date: this.fDate(),
        categoryId: this.fCategory(),
        repeat: this.fRepeat(),
        paid: this.fPaid(),
      },
      this.year(),
      this.month(),
    ),
  );
  /** Opciones de "Se paga con": automático (con a qué sueldo cae hoy esa fecha) y cada sueldo. */
  protected readonly periodChoices = computed(() => {
    const day = Number(this.fDate().slice(8, 10)) || 1;
    const auto = autoPeriodOf(day, this.year(), this.month(), this.config());
    return [
      { value: 'auto', label: `Automático · según la fecha (Sueldo ${auto})` },
      { value: '1', label: periodChoiceLabel(1, this.config()) },
      { value: '2', label: periodChoiceLabel(2, this.config()) },
    ];
  });
  /** Categorías de gasto activas, más la actual del pago si ya está inactiva. */
  protected readonly formCategories = computed(() => {
    const list = this.categories().map(c => ({ id: c._id, name: c.name }));
    const current = this.editing() ? billCategory(this.editing()!) : null;
    if (current && !list.some(c => c.id === current._id)) list.push({ id: current._id, name: `${current.name} (inactiva)` });
    return list.sort((a, b) => a.name.localeCompare(b.name, 'es'));
  });

  constructor(title: Title) {
    title.setTitle('Agenda de pagos · Control Financiero');
    // El estado de cada pago depende de "hoy": se reevalúa si cambia el día con la pantalla abierta.
    const timer = setInterval(() => this.refreshToday(), 60_000);
    this.destroyRef.onDestroy(() => clearInterval(timer));
  }

  ngOnInit(): void {
    // La configuración de cobro llega aparte: mientras tanto rige la mensual por defecto.
    this.pay.load().subscribe({
      error: () =>
        void this.dialog.error('No pudimos cargar tu configuración de cobro', 'Mostramos un solo sueldo por mes. Recarga la página.'),
    });
    // El "+" de la barra móvil llega con `?nuevo=1`, también cuando ya estás en esta pantalla.
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(params => {
      if (!params.has('nuevo')) return;
      this.openNew();
      void this.router.navigate([], { queryParams: { nuevo: null }, queryParamsHandling: 'merge', replaceUrl: true });
    });
    this.categoriesApi.getActive('expense').subscribe({
      next: list => this.categories.set(list),
      error: () =>
        void this.dialog.error('No pudimos cargar las categorías', 'Recarga la página para elegir una categoría.'),
    });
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
    const key = `${this.year()}-${this.month()}`;
    if (!silent) this.loading.set(true);
    this.loadFailed.set(false);
    forkJoin({
      rows: this.api.getByMonth(this.year(), this.month()),
      salaries: this.salariesApi.getByMonth(this.year(), this.month()),
    }).subscribe({
      next: ({ rows, salaries }) => {
        if (seq !== this.loadSeq) return;
        this.salaries.set(salaries);
        this.bills.set(rows as unknown as AgendaBill[]);
        this.loadedKey = key;
        this.loading.set(false);
      },
      error: () => {
        if (seq !== this.loadSeq) return;
        this.loading.set(false);
        // Si la lista en pantalla es de otro mes, no se muestra como si fuera este.
        if (silent && this.loadedKey === key) void this.dialog.error('No pudimos actualizar la agenda', 'Revisa tu conexión e intenta de nuevo.');
        else this.loadFailed.set(true);
      },
    });
  }

  protected changeMonth(delta: number): void {
    const next = shiftMonth(this.year(), this.month(), delta);
    this.year.set(next.year);
    this.month.set(next.month);
    this.dayFilter.set(null);
    // El mes nuevo no se muestra con los pagos y sueldos del anterior mientras carga o si falla.
    this.bills.set([]);
    this.salaries.set([]);
    this.load();
  }

  protected pickDay(day: number): void {
    const selecting = this.dayFilter() !== day;
    this.dayFilter.set(selecting ? day : null);
    // Si el día elegido solo tiene pagos de otra pestaña, se muestran todos.
    if (selecting && this.visibleCount() === 0) this.tab.set('all');
  }

  protected day(bill: AgendaBill): number {
    return billDay(bill);
  }

  protected state(bill: AgendaBill) {
    return billState(bill, this.today());
  }
  protected label(bill: AgendaBill): string {
    return stateLabel(bill, this.today());
  }
  protected catName(bill: AgendaBill): string {
    return billCategory(bill)?.name ?? 'Sin categoría';
  }
  protected dayText(bill: AgendaBill): string {
    return `${billDay(bill)} ${monthWord(bill.month).slice(0, 3)}`;
  }
  protected aria(cell: { day: number; count: number; dot: unknown; isToday: boolean }): string {
    return dayAria(cell as never, this.month());
  }

  protected title(p: PeriodSummary<AgendaBill>): string {
    return periodTitle(p.index, p.payDay, this.config());
  }
  protected range(p: PeriodSummary<AgendaBill>): string {
    return periodRange(p.index, this.year(), this.month(), this.config());
  }
  protected balance(p: PeriodSummary<AgendaBill>): string {
    return balanceText(p.status, p.balance);
  }
  protected periodAria(p: PeriodSummary<AgendaBill>): string {
    return periodSummaryAria(p, this.config());
  }
  /** El pago está fijado a mano a un sueldo (solo se nota en quincenal). */
  protected pinned(bill: AgendaBill): boolean {
    return this.biweekly() && isValidOverride(bill.periodOverride, this.config());
  }
  protected salaryIsDefault(index: PeriodIndex): boolean {
    return this.salaryRows().some(r => r.periodIndex === index && r.isDefault);
  }

  protected get nextWhen(): string {
    const n = this.next();
    return n ? `${this.label(n)} · ${this.dayText(n)}` : '';
  }

  protected get emptyText(): string {
    if (this.dayFilter() !== null) return `No hay pagos con este filtro el día ${this.dayFilter()}.`;
    if (this.tab() === 'paid') return 'Aún no has marcado pagos este mes.';
    if (this.tab() === 'pending' && this.bills().length > 0) return 'Todo al día. No tienes pagos pendientes.';
    return `Aún no hay pagos en ${this.monthLabel()}.`;
  }

  // ── Marcar pagado / deshacer ────────────────────────────────────────
  protected togglePaid(bill: AgendaBill): void {
    if (this.busyId()) return;
    this.busyId.set(bill._id);
    this.api.setPaid(bill._id, bill.status !== 'paid').subscribe({
      next: updated => {
        this.busyId.set(null);
        // Se actualiza la fila al instante; la lista completa se recarga en segundo plano.
        this.bills.update(list => list.map(b => (b._id === bill._id ? { ...b, status: updated.status } : b)));
        this.load(true);
      },
      error: (err: unknown) => {
        this.busyId.set(null);
        void this.dialog.error('No se pudo actualizar el pago', apiErrorMessage(err, 'Intenta de nuevo.'));
      },
    });
  }

  // ── Crear / editar ──────────────────────────────────────────────────
  protected openNew(): void {
    this.editing.set(null);
    this.fName.set('');
    this.fAmount.set('');
    this.fDate.set(defaultBillDate(this.year(), this.month(), this.today()));
    this.fCategory.set('');
    this.fRepeat.set(false);
    this.fPaid.set(false);
    this.fPeriod.set('auto');
    this.openForm();
  }

  protected openEdit(bill: AgendaBill): void {
    this.editing.set(bill);
    this.fName.set(bill.name);
    this.fAmount.set(formatAmountInput(String(Math.round(bill.amount))));
    this.fDate.set(`${bill.year}-${String(bill.month).padStart(2, '0')}-${String(bill.dueDay).padStart(2, '0')}`);
    this.fCategory.set(billCategory(bill)?._id ?? '');
    this.fRepeat.set(bill.isRecurring);
    this.fPaid.set(bill.status === 'paid');
    this.fPeriod.set(isValidOverride(bill.periodOverride, this.config()) ? (String(bill.periodOverride) as '1' | '2') : 'auto');
    this.openForm();
  }

  private openForm(): void {
    this.tried.set(false);
    this.serverError.set('');
    this.formOpen.set(true);
  }

  protected closeForm(): void {
    if (!this.saving()) this.formOpen.set(false);
  }

  protected onAmount(event: Event): void {
    const input = event.target as HTMLInputElement;
    input.value = formatAmountInput(input.value);
    this.fAmount.set(input.value);
    this.serverError.set('');
  }
  protected onName(event: Event): void {
    this.fName.set((event.target as HTMLInputElement).value);
    this.serverError.set('');
  }
  protected onDate(event: Event): void {
    this.fDate.set((event.target as HTMLInputElement).value);
  }
  protected onCategory(event: Event): void {
    this.fCategory.set((event.target as HTMLSelectElement).value);
    this.serverError.set('');
  }
  protected onPeriod(event: Event): void {
    this.fPeriod.set((event.target as HTMLSelectElement).value as 'auto' | '1' | '2');
    this.serverError.set('');
  }
  protected onCheck(target: 'repeat' | 'paid', event: Event): void {
    (target === 'repeat' ? this.fRepeat : this.fPaid).set((event.target as HTMLInputElement).checked);
  }

  protected save(event: Event): void {
    event.preventDefault();
    if (this.saving()) return;
    this.tried.set(true);
    if (hasBillErrors(this.errors())) return;

    const body = {
      name: this.fName().trim(),
      amount: parseAmount(this.fAmount()),
      dueDay: Number(this.fDate().slice(8, 10)),
      year: this.year(),
      month: this.month(),
      isRecurring: this.fRepeat(),
      paid: this.fPaid(),
      notes: this.editing()?.notes ?? '',
      // null = "Sin categoría" (al editar, quita la anterior).
      categoryId: this.fCategory() || null,
      // Quincenal: el sueldo elegido, o null para volver al automático. Mensual: no se envía (conserva lo guardado).
      ...(this.biweekly() ? { periodOverride: this.fPeriod() === 'auto' ? null : (Number(this.fPeriod()) as 1 | 2) } : {}),
    };
    const editing = this.editing();
    this.saving.set(true);
    this.serverError.set('');
    const request = editing
      ? this.api.update(editing._id, body as unknown as Partial<BillItem>)
      : this.api.create(body as unknown as Partial<BillItem>);
    request.subscribe({
      next: () => {
        this.saving.set(false);
        this.formOpen.set(false);
        void this.dialog.success(
          editing ? 'Pago actualizado' : 'Pago agregado a la agenda',
          `${body.name} por ${formatMoney(body.amount)}.`,
        );
        this.load(true);
      },
      error: (err: unknown) => {
        this.saving.set(false);
        this.serverError.set(apiErrorMessage(err, 'No pudimos guardar. Intenta de nuevo.'));
      },
    });
  }

  // ── Cobro y sueldo ─────────────────────────────────────────────────
  protected readonly settingsOpen = signal(false);
  protected readonly payLoaded = this.pay.loaded;

  protected onSettingsSaved(): void {
    this.settingsOpen.set(false);
    void this.dialog.success('Cobro actualizado', this.configLabel());
  }

  protected readonly salaryFor = signal<PeriodIndex | null>(null);
  protected readonly salaryText = signal('');
  protected readonly salaryTried = signal(false);
  protected readonly salarySaving = signal(false);
  protected readonly salaryError = signal('');
  protected readonly salaryFieldError = computed(() => (this.salaryTried() ? validateSalary(this.salaryText()) : undefined));
  protected readonly salaryTitle = computed(() => {
    const index = this.salaryFor();
    const p = index ? this.periods().find(x => x.index === index) : null;
    return p ? this.title(p) : '';
  });
  /** Hay un sueldo registrado para este mes (no solo el precargado): se puede quitar. */
  protected readonly salaryRemovable = computed(() => this.salaries().some(s => s.periodIndex === this.salaryFor()));

  protected openSalary(p: PeriodSummary<AgendaBill>): void {
    this.salaryFor.set(p.index);
    this.salaryText.set(p.salary !== null ? formatAmountInput(String(Math.round(p.salary))) : '');
    this.salaryTried.set(false);
    this.salaryError.set('');
  }

  protected closeSalary(): void {
    if (!this.salarySaving()) this.salaryFor.set(null);
  }

  protected onSalary(event: Event): void {
    const input = event.target as HTMLInputElement;
    input.value = formatAmountInput(input.value);
    this.salaryText.set(input.value);
    this.salaryError.set('');
  }

  protected saveSalary(event: Event): void {
    event.preventDefault();
    const index = this.salaryFor();
    if (!index || this.salarySaving()) return;
    this.salaryTried.set(true);
    if (validateSalary(this.salaryText())) return;
    this.salarySaving.set(true);
    this.salaryError.set('');
    this.salariesApi.set(this.year(), this.month(), index, parseAmount(this.salaryText())).subscribe({
      next: saved => {
        this.salarySaving.set(false);
        this.salaryFor.set(null);
        this.salaries.update(list => [...list.filter(s => s.periodIndex !== saved.periodIndex), saved]);
      },
      error: (err: unknown) => {
        this.salarySaving.set(false);
        this.salaryError.set(apiErrorMessage(err, 'No pudimos guardar el sueldo. Intenta de nuevo.'));
      },
    });
  }

  protected removeSalary(): void {
    const index = this.salaryFor();
    if (!index || this.salarySaving()) return;
    this.salarySaving.set(true);
    this.salariesApi.remove(this.year(), this.month(), index).subscribe({
      next: () => {
        this.salarySaving.set(false);
        this.salaryFor.set(null);
        this.salaries.update(list => list.filter(s => s.periodIndex !== index));
      },
      error: (err: unknown) => {
        this.salarySaving.set(false);
        this.salaryError.set(apiErrorMessage(err, 'No pudimos quitar el sueldo. Intenta de nuevo.'));
      },
    });
  }

  // ── Eliminar ────────────────────────────────────────────────────────
  protected async confirmDelete(bill: AgendaBill): Promise<void> {
    const ok = await this.dialog.confirm({
      title: '¿Eliminar este pago?',
      text: 'Se quitará de la agenda de este mes. Si viene de un recurrente, la regla sigue activa para los próximos meses.',
      confirmText: 'Eliminar pago',
      tone: 'danger',
      detail: { label: bill.name, value: `${formatMoney(bill.amount)} · ${this.dayText(bill)}` },
    });
    if (!ok) return;
    this.api.delete(bill._id).subscribe({
      next: () => {
        void this.dialog.success('Pago eliminado de la agenda', bill.name);
        this.load(true);
      },
      error: (err: unknown) =>
        void this.dialog.error('No se pudo eliminar', apiErrorMessage(err, 'Intenta de nuevo en unos segundos.')),
    });
  }

  // ── Traer recurrentes ───────────────────────────────────────────────
  protected bringRecurring(): void {
    if (this.bringing()) return;
    this.bringing.set(true);
    this.api.bringRecurring(this.year(), this.month()).subscribe({
      next: ({ copied }) => {
        this.bringing.set(false);
        void this.dialog.success(
          copied > 0 ? 'Recurrentes traídos' : 'Nada por traer',
          copied > 0
            ? `Se agregaron ${copied} ${copied === 1 ? 'pago' : 'pagos'} del mes anterior.`
            : 'Los pagos recurrentes del mes anterior ya están en esta agenda.',
        );
        if (copied > 0) this.load(true);
      },
      error: (err: unknown) => {
        this.bringing.set(false);
        void this.dialog.error('No se pudieron traer los recurrentes', apiErrorMessage(err, 'Intenta de nuevo.'));
      },
    });
  }
}
