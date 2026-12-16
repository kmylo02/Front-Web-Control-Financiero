import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { Category } from '../../core/models';
import { CategoriesService } from '../../core/services/categories.service';
import { DialogService } from '../../core/services/dialog.service';
import {
  CATEGORY_COLORS,
  CATEGORY_TYPE_LABEL,
  CategoryKind,
  StatusTab,
  TypeFilter,
  countByStatus,
  initialOf,
  isActive,
  nameTaken,
  usesText,
  visibleCategories,
} from '../../core/utils/categories';
import { apiErrorMessage } from '../../core/utils/api-error';
import { DialogComponent } from '../../shared/ui/dialog.component';
import { EmptyStateComponent } from '../../shared/ui/empty-state.component';
import { IconComponent } from '../../shared/ui/icon.component';
import { SegmentedComponent, SegmentOption } from '../../shared/ui/segmented.component';

const MAX_NAME = 40;

@Component({
  selector: 'app-categories',
  templateUrl: './categories.component.html',
  styleUrls: ['./categories.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DialogComponent, EmptyStateComponent, IconComponent, SegmentedComponent],
})
export class CategoriesComponent implements OnInit {
  private readonly api = inject(CategoriesService);
  private readonly dialog = inject(DialogService);

  protected readonly maxName = MAX_NAME;
  protected readonly typeLabel = CATEGORY_TYPE_LABEL;
  protected readonly usesText = usesText;
  protected readonly initialOf = initialOf;
  protected readonly isActive = isActive;

  protected readonly categories = signal<Category[]>([]);
  protected readonly loading = signal(true);
  protected readonly loadFailed = signal(false);
  protected readonly status = signal<StatusTab>('active');
  protected readonly typeFilter = signal<TypeFilter>('all');
  protected readonly query = signal('');
  /** Categoría que se está procesando (inactivar/reactivar): evita doble clic. */
  protected readonly busyId = signal<string | null>(null);

  protected readonly counts = computed(() => countByStatus(this.categories()));
  protected readonly tabs = computed<SegmentOption<StatusTab>[]>(() => [
    { value: 'active', label: 'Activas', count: this.counts().active },
    { value: 'inactive', label: 'Inactivas', count: this.counts().inactive },
  ]);
  protected readonly visible = computed(() =>
    visibleCategories(this.categories(), this.status(), this.typeFilter(), this.query()),
  );
  protected readonly typeChips: { value: TypeFilter; label: string }[] = [
    { value: 'all', label: 'Todas' },
    { value: 'expense', label: 'Gastos' },
    { value: 'income', label: 'Ingresos' },
  ];

  // ── Formulario (crear / editar) ───────────────────────────────────────
  protected readonly formOpen = signal(false);
  protected readonly editing = signal<Category | null>(null);
  protected readonly fName = signal('');
  protected readonly fType = signal<CategoryKind>('expense');
  protected readonly fColor = signal(CATEGORY_COLORS[0].hex);
  protected readonly tried = signal(false);
  protected readonly saving = signal(false);
  protected readonly serverError = signal('');

  /** Con movimientos el tipo ya no se puede cambiar (§5.3). */
  protected readonly typeLocked = computed(() => (this.editing()?.usageCount ?? 0) > 0);
  protected readonly nameClean = computed(() => this.fName().trim());
  protected readonly nameError = computed(() => {
    const name = this.nameClean();
    if (!name) return 'Escribe un nombre.';
    if (name.length < 2) return 'El nombre debe tener al menos 2 caracteres.';
    if (name.length > MAX_NAME) return `El nombre no puede pasar de ${MAX_NAME} caracteres.`;
    if (nameTaken(this.categories(), name, this.editing()?._id)) {
      return 'Ya existe una categoría con ese nombre (revisa también las inactivas).';
    }
    return '';
  });
  /** Si la categoría trae un color anterior al rediseño, se ofrece junto a los 8 de la paleta. */
  protected readonly swatches = computed(() => {
    const current = this.fColor().toUpperCase();
    return CATEGORY_COLORS.some(c => c.hex === current)
      ? CATEGORY_COLORS
      : [{ hex: this.fColor(), name: 'Color actual' }, ...CATEGORY_COLORS];
  });
  protected readonly typeOptions: { value: CategoryKind; label: string }[] = [
    { value: 'expense', label: 'Gasto' },
    { value: 'income', label: 'Ingreso' },
    { value: 'both', label: 'Ambos' },
  ];

  constructor() {
    inject(Title).setTitle('Categorías · Control Financiero');
  }

  ngOnInit(): void {
    this.load();
  }

  protected load(silent = false): void {
    // Tras un cambio se recarga sin vaciar la lista: así no se pierde el foco ni parpadea.
    if (!silent) this.loading.set(true);
    this.loadFailed.set(false);
    this.api.getAll().subscribe({
      next: list => {
        this.categories.set(list);
        this.loading.set(false);
      },
      error: () => {
        this.loadFailed.set(true);
        this.loading.set(false);
      },
    });
  }

  protected emptyText(): string {
    if (this.query().trim() || this.typeFilter() !== 'all') return 'No hay categorías con ese filtro.';
    return this.status() === 'inactive' ? 'No tienes categorías inactivas.' : 'Todavía no tienes categorías.';
  }

  protected onQuery(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
  }

  // ── Crear / editar ────────────────────────────────────────────────────
  protected openNew(): void {
    this.editing.set(null);
    this.fName.set('');
    this.fType.set('expense');
    this.fColor.set(CATEGORY_COLORS[0].hex);
    this.openForm();
  }

  protected openEdit(cat: Category): void {
    this.editing.set(cat);
    this.fName.set(cat.name);
    this.fType.set(cat.type);
    this.fColor.set(cat.color);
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

  protected onName(event: Event): void {
    this.fName.set((event.target as HTMLInputElement).value);
    this.serverError.set('');
  }

  protected pickType(type: CategoryKind): void {
    if (!this.typeLocked()) this.fType.set(type);
  }

  protected save(event: Event): void {
    event.preventDefault();
    if (this.saving()) return;
    this.tried.set(true);
    if (this.nameError()) return;

    const body = { name: this.nameClean(), type: this.fType(), color: this.fColor() };
    const editing = this.editing();
    this.saving.set(true);
    this.serverError.set('');
    const request = editing ? this.api.update(editing._id, body) : this.api.create(body);
    request.subscribe({
      next: saved => {
        this.saving.set(false);
        this.formOpen.set(false);
        if (!editing) this.status.set('active');
        void this.dialog.success(editing ? 'Categoría actualizada' : 'Categoría creada', `«${saved.name}»`);
        this.load(true);
      },
      error: (err: unknown) => {
        this.saving.set(false);
        this.serverError.set(apiErrorMessage(err, 'No pudimos guardar la categoría. Intenta de nuevo.'));
      },
    });
  }

  // ── Inactivar / reactivar ─────────────────────────────────────────────
  protected async askInactivate(cat: Category): Promise<void> {
    if (this.busyId()) return;
    const ok = await this.dialog.confirm({
      title: `¿Inactivar «${cat.name}»?`,
      text:
        'Dejará de aparecer al registrar gastos, ingresos y pagos. Los movimientos que ya la usan la ' +
        'conservan y siguen contando en tus reportes. Puedes reactivarla cuando quieras.',
      confirmText: 'Inactivar',
      tone: 'warning',
      icon: 'archive',
      detail: { label: cat.name, value: usesText(cat.usageCount) },
    });
    if (ok) this.changeStatus(cat, false);
  }

  protected reactivate(cat: Category): void {
    if (!this.busyId()) this.changeStatus(cat, true);
  }

  private changeStatus(cat: Category, active: boolean): void {
    this.busyId.set(cat._id);
    this.api.setActive(cat._id, active).subscribe({
      next: () => {
        this.busyId.set(null);
        const text = active
          ? `«${cat.name}» reactivada. Ya aparece de nuevo en los formularios.`
          : `«${cat.name}» inactivada. La encuentras en Inactivas.`;
        void this.dialog.success(active ? 'Categoría reactivada' : 'Categoría inactivada', text);
        this.load(true);
      },
      error: (err: unknown) => {
        this.busyId.set(null);
        void this.dialog.error(
          'No se pudo cambiar la categoría',
          apiErrorMessage(err, 'Intenta de nuevo en unos segundos.'),
        );
      },
    });
  }

}
