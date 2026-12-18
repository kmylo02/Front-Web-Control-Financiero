import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { Category, MONTH_NAMES, MonthlySummary } from '../../core/models';
import { BudgetsService } from '../../core/services/budgets.service';
import { CategoriesService } from '../../core/services/categories.service';
import { DialogService } from '../../core/services/dialog.service';
import { ReportsService } from '../../core/services/reports.service';
import { dayRef } from '../../core/utils/agenda';
import { apiErrorMessage } from '../../core/utils/api-error';
import {
  BudgetLine,
  BudgetRow,
  budgetHeadline,
  budgetRows,
  daysLeft,
  daysLeftText,
  lineId,
  validateLimit,
} from '../../core/utils/budget';
import { formatAmountInput, formatMoney, parseAmount } from '../../core/utils/movements';
import { DialogComponent } from '../../shared/ui/dialog.component';
import { EmptyStateComponent } from '../../shared/ui/empty-state.component';
import { IconComponent } from '../../shared/ui/icon.component';

/**
 * Presupuesto (§5): límite del mes editable, barra de gastado y proyectado (gastado + pendiente
 * de la agenda) y límites por categoría con su estado en texto, las excedidas primero.
 */
@Component({
  selector: 'app-budgets',
  templateUrl: './budgets.component.html',
  styleUrls: ['./budgets.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DialogComponent, EmptyStateComponent, IconComponent],
})
export class BudgetsComponent implements OnInit {
  private readonly budgetsApi = inject(BudgetsService);
  private readonly reportsApi = inject(ReportsService);
  private readonly categoriesApi = inject(CategoriesService);
  private readonly dialog = inject(DialogService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly formatMoney = formatMoney;

  protected readonly today = signal(dayRef());
  protected readonly monthLabel = computed(() => `${MONTH_NAMES[this.today().month - 1]} ${this.today().year}`);
  protected readonly subtitle = computed(() => {
    const t = this.today();
    const left = daysLeftText(daysLeft(t.year, t.month, t));
    return left ? `${this.monthLabel()} · ${left}` : this.monthLabel();
  });

  protected readonly summary = signal<MonthlySummary | null>(null);
  protected readonly loading = signal(true);
  protected readonly loadFailed = signal(false);
  private loadSeq = 0;

  /** Período del resumen en pantalla: es el mismo al que se guarda. */
  private period(): { year: number; month: number } {
    const s = this.summary();
    return s ? { year: s.year, month: s.month } : this.today();
  }

  // ── Límite total ────────────────────────────────────────────────────
  protected readonly limitText = signal('');
  protected readonly limitError = signal('');
  protected readonly savingLimit = signal(false);
  protected readonly limitSaved = signal(false);

  protected readonly savedLimit = computed(() => this.summary()?.budget.budget?.totalLimit ?? 0);
  protected readonly hasBudget = computed(() => this.summary()?.budget.budget != null);
  /** Con el límite escrito en pantalla: todo se recalcula al instante, sin esperar al guardado. */
  protected readonly headline = computed(() => {
    const s = this.summary();
    const typed = parseAmount(this.limitText());
    const limit = typed > 0 ? typed : this.savedLimit();
    return budgetHeadline(limit, s?.budget.totalSpent ?? 0, s?.budget.totalPending ?? 0);
  });
  protected readonly showHeadline = computed(() => this.hasBudget() || parseAmount(this.limitText()) > 0);
  protected readonly rows = computed<BudgetRow[]>(() =>
    budgetRows((this.summary()?.budget.categoryBreakdown ?? []) as unknown as BudgetLine[]),
  );

  // ── Límite por categoría ────────────────────────────────────────────
  protected readonly categories = signal<Category[]>([]);
  protected readonly formOpen = signal(false);
  protected readonly editing = signal<BudgetRow | null>(null);
  protected readonly fCat = signal('');
  protected readonly fLimit = signal('');
  protected readonly tried = signal(false);
  protected readonly saving = signal(false);
  protected readonly serverError = signal('');
  protected readonly catError = computed(() => (this.fCat() ? '' : 'Elige una categoría.'));
  protected readonly amountError = computed(() => validateLimit(this.fLimit()));
  /** Categorías de gasto activas sin límite todavía (al editar, la propia). */
  protected readonly available = computed(() => {
    const used = new Set(this.rows().map(r => r.id));
    const own = this.editing()?.id;
    return this.categories()
      .filter(c => !used.has(c._id) || c._id === own)
      .sort((a, b) => a.name.localeCompare(b.name, 'es'));
  });

  constructor(title: Title) {
    title.setTitle('Presupuesto · Control Financiero');
    const timer = setInterval(() => {
      const t = dayRef();
      const cur = this.today();
      this.today.set(t);
      // Cambió el mes con la pantalla abierta: se recarga para no guardar datos del mes anterior.
      if (t.year !== cur.year || t.month !== cur.month) this.load(true);
    }, 60_000);
    this.destroyRef.onDestroy(() => clearInterval(timer));
  }

  ngOnInit(): void {
    this.categoriesApi.getActive('expense').subscribe({
      next: list => this.categories.set(list),
      error: () =>
        void this.dialog.error('No pudimos cargar las categorías', 'Recarga la página para agregar límites.'),
    });
    this.load();
  }

  protected load(silent = false): void {
    const seq = ++this.loadSeq;
    const t = dayRef();
    this.today.set(t);
    if (!silent) this.loading.set(true);
    this.loadFailed.set(false);
    this.reportsApi.getMonthly(t.year, t.month).subscribe({
      next: s => {
        if (seq !== this.loadSeq) return;
        this.summary.set(s);
        const saved = s.budget.budget?.totalLimit;
        this.limitText.set(saved ? formatAmountInput(String(Math.round(saved))) : '');
        this.loading.set(false);
      },
      error: () => {
        if (seq !== this.loadSeq) return;
        this.loading.set(false);
        if (silent) void this.dialog.error('No pudimos actualizar el presupuesto', 'Revisa tu conexión e intenta de nuevo.');
        else this.loadFailed.set(true);
      },
    });
  }

  // ── Guardar el límite total ─────────────────────────────────────────
  protected onLimitInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    input.value = formatAmountInput(input.value);
    this.limitText.set(input.value);
    this.limitError.set('');
    this.limitSaved.set(false);
  }

  /** Se guarda al salir del campo o con Enter. */
  protected commitLimit(): void {
    if (this.savingLimit()) return;
    const text = this.limitText();
    if (!text && !this.hasBudget()) return;
    const error = validateLimit(text);
    this.limitError.set(error);
    if (error) return;
    const value = parseAmount(text);
    if (value === this.savedLimit()) return;
    const t = this.period();
    this.savingLimit.set(true);
    this.budgetsApi.upsert({ year: t.year, month: t.month, totalLimit: value }).subscribe({
      next: () => {
        this.savingLimit.set(false);
        this.limitSaved.set(true);
        this.load(true);
      },
      error: (err: unknown) => {
        this.savingLimit.set(false);
        this.limitError.set(apiErrorMessage(err, 'No pudimos guardar el límite. Intenta de nuevo.'));
      },
    });
  }

  // ── Límites por categoría ───────────────────────────────────────────
  protected openNew(): void {
    this.editing.set(null);
    this.fCat.set('');
    this.fLimit.set('');
    this.openForm();
  }

  protected openEdit(row: BudgetRow): void {
    this.editing.set(row);
    this.fCat.set(row.id);
    this.fLimit.set(formatAmountInput(String(Math.round(row.limit))));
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

  protected onCat(event: Event): void {
    this.fCat.set((event.target as HTMLSelectElement).value);
    this.serverError.set('');
  }

  protected onFormLimit(event: Event): void {
    const input = event.target as HTMLInputElement;
    input.value = formatAmountInput(input.value);
    this.fLimit.set(input.value);
    this.serverError.set('');
  }

  protected save(event: Event): void {
    event.preventDefault();
    if (this.saving() || this.savingLimit()) return;
    this.tried.set(true);
    if (this.catError() || this.amountError()) return;
    const editing = this.editing();
    const limit = parseAmount(this.fLimit());
    const others = this.rows().filter(r => r.id && r.id !== (editing?.id ?? this.fCat()));
    this.submit(
      [...others.map(r => ({ categoryId: r.id, limit: r.limit })), { categoryId: this.fCat(), limit }],
      editing ? 'Límite actualizado' : 'Límite agregado',
    );
  }

  protected async removeLimit(): Promise<void> {
    const row = this.editing();
    if (!row || this.saving()) return;
    const ok = await this.dialog.confirm({
      title: '¿Quitar este límite?',
      text: 'La categoría dejará de contar contra tu presupuesto. Tus gastos no se tocan.',
      confirmText: 'Quitar límite',
      tone: 'danger',
      detail: { label: row.name, value: formatMoney(row.limit) },
    });
    if (!ok) return;
    this.submit(
      this.rows().filter(r => r.id && r.id !== row.id).map(r => ({ categoryId: r.id, limit: r.limit })),
      'Límite quitado',
    );
  }

  private submit(categoryLimits: { categoryId: string; limit: number }[], doneTitle: string): void {
    const t = this.period();
    this.saving.set(true);
    this.serverError.set('');
    this.budgetsApi
      .upsert({ year: t.year, month: t.month, totalLimit: this.savedLimit(), categoryLimits })
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.formOpen.set(false);
          void this.dialog.success(doneTitle, 'Tu presupuesto se actualizó.');
          this.load(true);
        },
        error: (err: unknown) => {
          this.saving.set(false);
          this.serverError.set(apiErrorMessage(err, 'No pudimos guardar. Intenta de nuevo.'));
        },
      });
  }

  protected trackRow = (_: number, r: BudgetRow) => r.id;
  protected lineIdOf = lineId;
}
