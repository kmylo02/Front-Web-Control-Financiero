import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { Observable } from 'rxjs';
import { Category, MONTH_NAMES } from '../../core/models';
import { CategoriesService } from '../../core/services/categories.service';
import { DialogService } from '../../core/services/dialog.service';
import { ExpensesService } from '../../core/services/expenses.service';
import { IncomesService } from '../../core/services/incomes.service';
import { apiErrorMessage } from '../../core/utils/api-error';
import {
  MAX_DESCRIPTION,
  MAX_NOTES,
  MovementFormErrors,
  MovementFormValue,
  MovementKind,
  MovementRow,
  categoryRef,
  dateKey,
  filterMovements,
  formatAmountInput,
  formatMoney,
  formatSigned,
  groupByDate,
  hasErrors,
  movementKpis,
  parseAmount,
  shiftMonth,
  todayKey,
  validateMovement,
} from '../../core/utils/movements';
import { DialogComponent } from '../../shared/ui/dialog.component';
import { EmptyStateComponent } from '../../shared/ui/empty-state.component';
import { IconComponent } from '../../shared/ui/icon.component';
import { KpiCardComponent } from '../../shared/ui/kpi-card.component';

/** Lo que usan los dos servicios (gastos e ingresos tienen la misma forma). */
interface MovementsApi {
  getAll(year?: number, month?: number): Observable<MovementRow[]>;
  create(data: object): Observable<unknown>;
  update(id: string, data: object): Observable<unknown>;
  delete(id: string): Observable<void>;
}

const COPY = {
  expense: {
    title: 'Gastos',
    subtitle: 'Todo lo que salió de tus cuentas este mes.',
    newLabel: 'Nuevo gasto',
    noun: 'gasto',
    helpNew: 'Registra un gasto del día a día. Los pagos fijos van en la agenda.',
    placeholder: 'Ej: Mercado semanal',
    saveNew: 'Guardar gasto',
    deleteTitle: '¿Eliminar este gasto?',
    totalLabel: 'Total del mes',
  },
  income: {
    title: 'Ingresos',
    subtitle: 'Todo el dinero que entró este mes.',
    newLabel: 'Nuevo ingreso',
    noun: 'ingreso',
    helpNew: 'Registra dinero que recibiste: salario, pagos de clientes, ventas.',
    placeholder: 'Ej: Pago de cliente',
    saveNew: 'Guardar ingreso',
    deleteTitle: '¿Eliminar este ingreso?',
    totalLabel: 'Total del mes',
  },
} as const;

/**
 * Gastos e ingresos (§4): misma pantalla con `data: { kind }` en la ruta. Lista del mes agrupada
 * por día, KPIs, búsqueda, filtro por categoría y formulario en modal / hoja. El selector de
 * categoría solo ofrece las activas (más la actual al editar un movimiento antiguo).
 */
@Component({
  selector: 'app-movements',
  templateUrl: './movements.component.html',
  styleUrls: ['./movements.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DialogComponent, EmptyStateComponent, IconComponent, KpiCardComponent, RouterLink],
})
export class MovementsComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly dialog = inject(DialogService);
  private readonly categoriesApi = inject(CategoriesService);
  private readonly destroyRef = inject(DestroyRef);
  private categoriesReady = false;
  private pendingNew = false;

  protected readonly kind: MovementKind = this.route.snapshot.data['kind'] === 'income' ? 'income' : 'expense';
  protected readonly copy = COPY[this.kind];
  private readonly api: MovementsApi =
    this.kind === 'income' ? inject(IncomesService) : (inject(ExpensesService) as MovementsApi);

  protected readonly maxDescription = MAX_DESCRIPTION;
  protected readonly maxNotes = MAX_NOTES;
  protected readonly formatMoney = formatMoney;
  protected readonly formatSigned = formatSigned;

  private readonly now = new Date();
  protected readonly year = signal(this.now.getFullYear());
  protected readonly month = signal(this.now.getMonth() + 1);
  protected readonly monthLabel = computed(() => `${MONTH_NAMES[this.month() - 1]} ${this.year()}`);

  protected readonly rows = signal<MovementRow[]>([]);
  protected readonly activeCategories = signal<Category[]>([]);
  protected readonly loading = signal(true);
  protected readonly loadFailed = signal(false);
  private loadSeq = 0;

  protected readonly query = signal('');
  protected readonly categoryFilter = signal('');
  protected readonly kpis = computed(() => movementKpis(this.rows(), this.year(), this.month()));
  protected readonly visible = computed(() => filterMovements(this.rows(), this.query(), this.categoryFilter()));
  protected readonly groups = computed(() => groupByDate(this.visible()));
  protected readonly filterOptions = computed(() => {
    const byId = new Map<string, string>();
    for (const c of this.activeCategories()) byId.set(c._id, c.name);
    for (const r of this.rows()) {
      const c = categoryRef(r);
      byId.set(c._id, c.name);
    }
    return [...byId].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name, 'es'));
  });

  // ── Formulario ──────────────────────────────────────────────────────
  protected readonly formOpen = signal(false);
  protected readonly editing = signal<MovementRow | null>(null);
  protected readonly fAmount = signal('');
  protected readonly fDescription = signal('');
  protected readonly fDate = signal(todayKey());
  protected readonly fCategory = signal('');
  protected readonly fNotes = signal('');
  protected readonly tried = signal(false);
  protected readonly saving = signal(false);
  protected readonly serverError = signal('');

  protected readonly errors = computed<MovementFormErrors>(() =>
    validateMovement({
      amount: this.fAmount(),
      description: this.fDescription(),
      date: this.fDate(),
      categoryId: this.fCategory(),
      notes: this.fNotes(),
    }),
  );

  /** Activas, más la categoría actual del movimiento que se edita si ya está inactiva. */
  protected readonly formCategories = computed(() => {
    const list = this.activeCategories().map(c => ({ id: c._id, name: c.name }));
    const current = this.editing() ? categoryRef(this.editing()!) : null;
    if (current && !list.some(c => c.id === current._id)) {
      list.push({ id: current._id, name: `${current.name} (inactiva)` });
    }
    return list.sort((a, b) => a.name.localeCompare(b.name, 'es'));
  });

  constructor() {
    inject(Title).setTitle(`${this.copy.title} · Control Financiero`);
  }

  ngOnInit(): void {
    this.categoriesApi.getActive(this.kind).subscribe({
      next: list => {
        this.activeCategories.set(list);
        this.categoriesReady = true;
        this.flushPendingNew();
      },
      error: () => {
        this.categoriesReady = true;
        void this.dialog.error('No pudimos cargar las categorías', 'Recarga la página para poder registrar movimientos.');
        this.flushPendingNew();
      },
    });
    // El "+" de la barra móvil llega con `?nuevo=1`, también cuando ya estás en esta pantalla.
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(params => {
      if (!params.has('nuevo')) return;
      this.pendingNew = true;
      this.flushPendingNew();
      void this.router.navigate([], { queryParams: { nuevo: null }, queryParamsHandling: 'merge', replaceUrl: true });
    });
    this.load();
  }

  private flushPendingNew(): void {
    if (!this.pendingNew || !this.categoriesReady) return;
    this.pendingNew = false;
    this.openNew();
  }

  protected load(): void {
    const seq = ++this.loadSeq;
    this.loading.set(true);
    this.loadFailed.set(false);
    this.api.getAll(this.year(), this.month()).subscribe({
      next: rows => {
        if (seq !== this.loadSeq) return; // llegó tarde: ya se pidió otro mes
        this.rows.set(rows);
        this.loading.set(false);
      },
      error: () => {
        if (seq !== this.loadSeq) return;
        this.loadFailed.set(true);
        this.loading.set(false);
      },
    });
  }

  /** Recarga sin vaciar la lista (tras guardar o eliminar). */
  private reload(): void {
    const seq = ++this.loadSeq;
    this.api.getAll(this.year(), this.month()).subscribe({
      next: rows => {
        if (seq !== this.loadSeq) return;
        this.rows.set(rows);
        this.loading.set(false);
        this.loadFailed.set(false);
      },
      error: () => {
        if (seq !== this.loadSeq) return;
        this.loading.set(false);
        void this.dialog.error('No pudimos actualizar la lista', 'Revisa tu conexión e intenta de nuevo.');
      },
    });
  }

  protected changeMonth(delta: number): void {
    const next = shiftMonth(this.year(), this.month(), delta);
    this.year.set(next.year);
    this.month.set(next.month);
    this.load();
  }

  protected onQuery(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
  }

  protected onCategoryFilter(event: Event): void {
    this.categoryFilter.set((event.target as HTMLSelectElement).value);
  }

  protected clearFilters(): void {
    this.query.set('');
    this.categoryFilter.set('');
  }

  protected get filtering(): boolean {
    return !!this.query().trim() || !!this.categoryFilter();
  }

  // ── Crear / editar ──────────────────────────────────────────────────
  protected openNew(): void {
    this.editing.set(null);
    this.fAmount.set('');
    this.fDescription.set('');
    // En un mes que no es el actual, la fecha sugerida es el día 1 de ese mes.
    const sameMonth = this.year() === this.now.getFullYear() && this.month() === this.now.getMonth() + 1;
    this.fDate.set(sameMonth ? todayKey() : `${this.year()}-${String(this.month()).padStart(2, '0')}-01`);
    this.fCategory.set(this.activeCategories()[0]?._id ?? '');
    this.fNotes.set('');
    this.openForm();
  }

  protected openEdit(row: MovementRow): void {
    this.editing.set(row);
    this.fAmount.set(formatAmountInput(String(Math.round(row.amount))));
    this.fDescription.set(row.description);
    this.fDate.set(dateKey(row.date));
    this.fCategory.set(categoryRef(row)._id);
    this.fNotes.set(row.notes ?? '');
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
    const formatted = formatAmountInput(input.value);
    input.value = formatted;
    this.fAmount.set(formatted);
    this.serverError.set('');
  }

  protected onText(target: 'description' | 'notes', event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    (target === 'description' ? this.fDescription : this.fNotes).set(value);
    this.serverError.set('');
  }

  protected onDate(event: Event): void {
    this.fDate.set((event.target as HTMLInputElement).value);
  }

  protected onCategory(event: Event): void {
    this.fCategory.set((event.target as HTMLSelectElement).value);
  }

  protected save(event: Event): void {
    event.preventDefault();
    if (this.saving()) return;
    this.tried.set(true);
    if (hasErrors(this.errors())) return;

    const body = {
      amount: parseAmount(this.fAmount()),
      description: this.fDescription().trim(),
      date: this.fDate(),
      categoryId: this.fCategory(),
      notes: this.fNotes().trim(),
    };
    const editing = this.editing();
    this.saving.set(true);
    this.serverError.set('');
    const request = editing ? this.api.update(editing._id, body) : this.api.create(body);
    request.subscribe({
      next: () => {
        this.saving.set(false);
        this.formOpen.set(false);
        const noun = this.copy.noun[0].toUpperCase() + this.copy.noun.slice(1);
        void this.dialog.success(
          `${noun} ${editing ? 'actualizado' : 'guardado'}`,
          `${body.description} por ${formatMoney(body.amount)}.`,
        );
        this.goToMonthOf(body.date);
      },
      error: (err: unknown) => {
        this.saving.set(false);
        this.serverError.set(apiErrorMessage(err, 'No pudimos guardar. Intenta de nuevo.'));
      },
    });
  }

  /** Si el movimiento quedó en otro mes, se muestra ese mes para que la persona lo vea. */
  private goToMonthOf(date: string): void {
    const [y, m] = date.split('-').map(Number);
    if (y === this.year() && m === this.month()) {
      this.reload();
      return;
    }
    this.year.set(y);
    this.month.set(m);
    this.load();
  }

  // ── Eliminar ────────────────────────────────────────────────────────
  protected async confirmDelete(row: MovementRow): Promise<void> {
    const ok = await this.dialog.confirm({
      title: this.copy.deleteTitle,
      text: 'Se quitará de tus registros y de los totales del mes. No se puede deshacer.',
      confirmText: 'Eliminar',
      tone: 'danger',
      detail: { label: row.description, value: formatSigned(row.amount, this.kind) },
    });
    if (!ok) return;
    this.api.delete(row._id).subscribe({
      next: () => {
        void this.dialog.success(
          `${this.copy.noun[0].toUpperCase()}${this.copy.noun.slice(1)} eliminado`,
          row.description,
        );
        this.reload();
      },
      error: (err: unknown) =>
        void this.dialog.error('No se pudo eliminar', apiErrorMessage(err, 'Intenta de nuevo en unos segundos.')),
    });
  }

  protected categoryName(row: MovementRow): string {
    return categoryRef(row).name;
  }

  protected categoryColor(row: MovementRow): string {
    const c = categoryRef(row);
    return c.color ?? '#5B6B65';
  }

  protected initial(row: MovementRow): string {
    return (this.categoryName(row).trim().charAt(0) || '?').toUpperCase();
  }
}
