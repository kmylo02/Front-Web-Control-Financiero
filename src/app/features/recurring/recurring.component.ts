import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { forkJoin } from 'rxjs';
import { Category, Recurring } from '../../core/models';
import { CategoriesService } from '../../core/services/categories.service';
import { DialogService } from '../../core/services/dialog.service';
import { RecurringBody, RecurringService } from '../../core/services/recurring.service';
import { apiErrorMessage } from '../../core/utils/api-error';
import { formatAmountInput, formatMoney, parseAmount } from '../../core/utils/movements';
import {
  MAX_RULE_NAME,
  RULE_MODES,
  RULE_TYPE_LABEL,
  RuleFormErrors,
  RuleMode,
  RuleRow,
  RuleTab,
  RuleType,
  dayText,
  hasRuleErrors,
  modeLabel,
  ruleCategory,
  ruleCategoryId,
  ruleCounts,
  ruleTotals,
  validateRule,
  visibleRules,
} from '../../core/utils/recurring';
import { DialogComponent } from '../../shared/ui/dialog.component';
import { EmptyStateComponent } from '../../shared/ui/empty-state.component';
import { IconComponent } from '../../shared/ui/icon.component';
import { KpiCardComponent } from '../../shared/ui/kpi-card.component';
import { SegmentOption, SegmentedComponent } from '../../shared/ui/segmented.component';
import { SwitchComponent } from '../../shared/ui/switch.component';

/**
 * Recurrentes (§5.4): las reglas que llenan la agenda cada mes (no la lista de pagos).
 * KPIs de lo fijo, pestañas por tipo, interruptor activo/pausado por regla y formulario
 * de crear/editar en un modal. Las reglas no se borran: se pausan.
 */
@Component({
  selector: 'app-recurring',
  templateUrl: './recurring.component.html',
  styleUrls: ['./recurring.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DialogComponent, EmptyStateComponent, IconComponent, KpiCardComponent, RouterLink, SegmentedComponent, SwitchComponent],
})
export class RecurringComponent implements OnInit {
  private readonly api = inject(RecurringService);
  private readonly categoriesApi = inject(CategoriesService);
  private readonly dialog = inject(DialogService);

  protected readonly formatMoney = formatMoney;
  protected readonly dayText = dayText;
  protected readonly modeLabel = modeLabel;
  protected readonly modes = RULE_MODES;
  protected readonly typeLabel = RULE_TYPE_LABEL;
  protected readonly types: readonly RuleType[] = ['expense', 'income'];
  protected readonly maxName = MAX_RULE_NAME;

  protected readonly rules = signal<RuleRow[]>([]);
  protected readonly expenseCats = signal<Category[]>([]);
  protected readonly incomeCats = signal<Category[]>([]);
  protected readonly loading = signal(true);
  protected readonly loadFailed = signal(false);
  private loadSeq = 0;

  protected readonly tab = signal<RuleTab>('all');
  protected readonly busyId = signal<string | null>(null);

  protected readonly totals = computed(() => ruleTotals(this.rules()));
  protected readonly counts = computed(() => ruleCounts(this.rules()));
  protected readonly tabOptions = computed<SegmentOption<RuleTab>[]>(() => [
    { value: 'all', label: 'Todas', count: this.counts().all },
    { value: 'expense', label: 'Gastos', count: this.counts().expense },
    { value: 'income', label: 'Ingresos', count: this.counts().income },
  ]);
  protected readonly visible = computed(() => visibleRules(this.rules(), this.tab()));

  // ── Formulario ──────────────────────────────────────────────────────
  protected readonly formOpen = signal(false);
  protected readonly editing = signal<RuleRow | null>(null);
  protected readonly fType = signal<RuleType>('expense');
  protected readonly fName = signal('');
  protected readonly fAmount = signal('');
  protected readonly fDay = signal('1');
  protected readonly fCategory = signal('');
  protected readonly fMode = signal<RuleMode>('auto');
  protected readonly tried = signal(false);
  protected readonly saving = signal(false);
  protected readonly serverError = signal('');

  protected readonly errors = computed<RuleFormErrors>(() =>
    validateRule({ name: this.fName(), amount: this.fAmount(), day: this.fDay(), categoryId: this.fCategory() }),
  );
  /** Categorías activas del tipo elegido, más la actual de la regla si ya está inactiva. */
  protected readonly formCategories = computed(() => {
    const source = this.fType() === 'income' ? this.incomeCats() : this.expenseCats();
    const list = source.map(c => ({ id: c._id, name: c.name }));
    const editing = this.editing();
    const current = editing && editing.type === this.fType() ? ruleCategory(editing) : null;
    if (current && !list.some(c => c.id === current._id)) list.push({ id: current._id, name: `${current.name} (inactiva)` });
    return list.sort((a, b) => a.name.localeCompare(b.name, 'es'));
  });

  constructor(title: Title) {
    title.setTitle('Recurrentes · Control Financiero');
  }

  ngOnInit(): void {
    forkJoin({ e: this.categoriesApi.getActive('expense'), i: this.categoriesApi.getActive('income') }).subscribe({
      next: ({ e, i }) => {
        this.expenseCats.set(e);
        this.incomeCats.set(i);
      },
      error: () =>
        void this.dialog.error('No pudimos cargar las categorías', 'Recarga la página para elegir una categoría.'),
    });
    this.load();
  }

  protected load(silent = false): void {
    const seq = ++this.loadSeq;
    if (!silent) this.loading.set(true);
    this.loadFailed.set(false);
    this.api.getAll().subscribe({
      next: rows => {
        if (seq !== this.loadSeq) return;
        this.rules.set(rows as unknown as RuleRow[]);
        this.loading.set(false);
      },
      error: () => {
        if (seq !== this.loadSeq) return;
        this.loading.set(false);
        if (silent) void this.dialog.error('No pudimos actualizar los recurrentes', 'Revisa tu conexión e intenta de nuevo.');
        else this.loadFailed.set(true);
      },
    });
  }

  protected catName(rule: RuleRow): string {
    return ruleCategory(rule)?.name ?? 'Sin categoría';
  }

  protected get emptyHeading(): string {
    if (this.tab() === 'expense') return 'Aún no tienes gastos recurrentes';
    if (this.tab() === 'income') return 'Aún no tienes ingresos recurrentes';
    return 'Aún no tienes recurrentes';
  }

  // ── Pausar / activar ────────────────────────────────────────────────
  protected setActive(rule: RuleRow, isActive: boolean): void {
    if (this.busyId() || rule.isActive === isActive) return;
    this.busyId.set(rule._id);
    this.api.setStatus(rule._id, isActive).subscribe({
      next: () => {
        this.busyId.set(null);
        this.rules.update(list => list.map(r => (r._id === rule._id ? { ...r, isActive } : r)));
      },
      error: (err: unknown) => {
        this.busyId.set(null);
        // El interruptor es controlado: sigue mostrando el estado real porque la lista no cambió.
        void this.dialog.error(
          isActive ? 'No se pudo activar' : 'No se pudo pausar',
          apiErrorMessage(err, 'Intenta de nuevo.'),
        );
      },
    });
  }

  // ── Crear / editar ──────────────────────────────────────────────────
  protected openNew(): void {
    this.editing.set(null);
    this.fType.set(this.tab() === 'income' ? 'income' : 'expense');
    this.fName.set('');
    this.fAmount.set('');
    this.fDay.set('1');
    this.fCategory.set('');
    this.fMode.set('auto');
    this.openForm();
  }

  protected openEdit(rule: RuleRow): void {
    this.editing.set(rule);
    this.fType.set(rule.type);
    this.fName.set(rule.name);
    this.fAmount.set(formatAmountInput(String(Math.round(rule.amount))));
    this.fDay.set(String(rule.dayOfMonth));
    this.fCategory.set(ruleCategoryId(rule));
    this.fMode.set(rule.mode);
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

  protected pickType(type: RuleType): void {
    if (this.fType() === type) return;
    this.fType.set(type);
    // La categoría de un tipo no sirve para el otro.
    this.fCategory.set('');
    this.serverError.set('');
  }

  protected onName(event: Event): void {
    this.fName.set((event.target as HTMLInputElement).value);
    this.serverError.set('');
  }
  protected onAmount(event: Event): void {
    const input = event.target as HTMLInputElement;
    input.value = formatAmountInput(input.value);
    this.fAmount.set(input.value);
    this.serverError.set('');
  }
  protected onDay(event: Event): void {
    this.fDay.set((event.target as HTMLInputElement).value);
  }
  protected onCategory(event: Event): void {
    this.fCategory.set((event.target as HTMLSelectElement).value);
    this.serverError.set('');
  }

  protected save(event: Event): void {
    event.preventDefault();
    if (this.saving()) return;
    this.tried.set(true);
    if (hasRuleErrors(this.errors())) return;

    const body: RecurringBody = {
      name: this.fName().trim(),
      amount: parseAmount(this.fAmount()),
      categoryId: this.fCategory(),
      type: this.fType(),
      mode: this.fMode(),
      dayOfMonth: Number(this.fDay()),
    };
    const editing = this.editing();
    this.saving.set(true);
    this.serverError.set('');
    const request = editing ? this.api.update(editing._id, body) : this.api.create(body);
    request.subscribe({
      next: (saved: Recurring) => {
        this.saving.set(false);
        this.formOpen.set(false);
        void this.dialog.success(
          editing ? 'Recurrente actualizado' : 'Recurrente creado',
          editing
            ? `${saved.name}: los cambios aplican a lo que se genere de aquí en adelante.`
            : `${saved.name} por ${formatMoney(saved.amount)}.`,
        );
        this.load(true);
      },
      error: (err: unknown) => {
        this.saving.set(false);
        this.serverError.set(apiErrorMessage(err, 'No pudimos guardar. Intenta de nuevo.'));
      },
    });
  }
}
