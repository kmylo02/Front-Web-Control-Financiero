import { ChangeDetectionStrategy, Component, ElementRef, OnInit, computed, inject, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { MonthComparison, YearlySummary } from '../../core/models';
import { DialogService } from '../../core/services/dialog.service';
import { ReportsService } from '../../core/services/reports.service';
import { dayRef } from '../../core/utils/agenda';
import { formatMoney } from '../../core/utils/movements';
import {
  MONTH_FULL,
  ReportMonth,
  ReportYear,
  chartScale,
  compareWithPrevious,
  defaultMonth,
  isCurrentMonth,
  monthsCsv,
  rateText,
  signedMoney,
  tableRows,
} from '../../core/utils/reports';
import { EmptyStateComponent } from '../../shared/ui/empty-state.component';
import { IconComponent } from '../../shared/ui/icon.component';
import { KpiCardComponent } from '../../shared/ui/kpi-card.component';
import { SegmentOption, SegmentedComponent } from '../../shared/ui/segmented.component';

/**
 * Reportes (§5): KPIs del año y tasa de ahorro, gráfico mes a mes que al tocarlo actualiza el
 * detalle y la comparación con el mes anterior, y tabla mensual. Los pagos de agenda pagados
 * cuentan como gastos del mes (§9.2).
 */
@Component({
  selector: 'app-reports',
  templateUrl: './reports.component.html',
  styleUrls: ['./reports.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [EmptyStateComponent, IconComponent, KpiCardComponent, SegmentedComponent],
})
export class ReportsComponent implements OnInit {
  private readonly api = inject(ReportsService);
  private readonly dialog = inject(DialogService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly formatMoney = formatMoney;
  protected readonly signedMoney = signedMoney;
  protected readonly rateText = rateText;
  protected readonly monthNames = MONTH_FULL;

  protected readonly today = dayRef();
  protected readonly year = signal(this.today.year);
  protected readonly yearOptions: SegmentOption[] = [this.today.year - 2, this.today.year - 1, this.today.year].map(y => ({
    value: String(y),
    label: String(y),
  }));

  protected readonly data = signal<ReportYear | null>(null);
  protected readonly loading = signal(true);
  protected readonly loadFailed = signal(false);
  private loadSeq = 0;

  protected readonly sel = signal(this.today.month);
  protected readonly lastYear = signal<MonthComparison | null>(null);
  private compareSeq = 0;

  protected readonly months = computed<ReportMonth[]>(() => this.data()?.months ?? []);
  protected readonly hasData = computed(() => this.months().some(m => m.incomes > 0 || m.expenses > 0));
  protected readonly chart = computed(() => chartScale(this.months()));
  protected readonly rows = computed(() => tableRows(this.months()));
  protected readonly detail = computed(() => this.months()[this.sel() - 1] ?? null);
  protected readonly inProgress = computed(() => isCurrentMonth(this.year(), this.sel(), this.today));
  protected readonly comparison = computed(() => compareWithPrevious(this.months(), this.sel(), this.inProgress()));
  protected readonly selName = computed(() => MONTH_FULL[this.sel() - 1]);
  protected readonly prevName = computed(() => (this.sel() > 1 ? MONTH_FULL[this.sel() - 2] : ''));
  /** Cuántos meses lleva el año: "Enero a octubre". */
  protected readonly span = computed(() => {
    const active = this.months().filter(m => m.incomes > 0 || m.expenses > 0).map(m => m.month);
    if (active.length === 0) return 'Sin datos todavía';
    const first = MONTH_FULL[active[0] - 1];
    const last = MONTH_FULL[active[active.length - 1] - 1];
    return first === last ? first : `${first} a ${last.toLowerCase()}`;
  });
  /** Comparación con el mismo mes del año anterior (la devuelve la API). */
  protected readonly yearAgo = computed(() => {
    const c = this.lastYear();
    if (!c || c.sameMonthLastYear.totalGastado <= 0) return null;
    return { total: c.sameMonthLastYear.totalGastado, change: c.changes.expensesVsLastYear };
  });

  constructor(title: Title) {
    title.setTitle('Reportes · Control Financiero');
  }

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    const seq = ++this.loadSeq;
    this.loading.set(true);
    this.loadFailed.set(false);
    this.api.getYearly(this.year()).subscribe({
      next: (y: YearlySummary) => {
        if (seq !== this.loadSeq) return;
        this.data.set(y as unknown as ReportYear);
        const current = this.year() === this.today.year ? this.today.month : null;
        this.sel.set(defaultMonth(y.months as unknown as ReportMonth[], current));
        this.loading.set(false);
        this.revealSelected();
        this.loadYearAgo();
      },
      error: () => {
        if (seq !== this.loadSeq) return;
        this.loading.set(false);
        this.loadFailed.set(true);
      },
    });
  }

  /** En pantallas angostas el gráfico se desplaza: el mes elegido queda a la vista. */
  private revealSelected(): void {
    setTimeout(() => {
      const chart = this.host.nativeElement.querySelector<HTMLElement>('.chart__scroll');
      const bar = chart?.querySelector<HTMLElement>('.bar--on');
      if (chart && bar) chart.scrollLeft = bar.offsetLeft - chart.clientWidth / 2 + bar.offsetWidth / 2;
    }, 0);
  }

  protected pickYear(value: string): void {
    const year = Number(value);
    if (year === this.year()) return;
    this.year.set(year);
    ++this.compareSeq; // descarta una comparación del año anterior que aún esté en vuelo
    this.lastYear.set(null);
    this.load();
  }

  protected pickMonth(month: number): void {
    this.sel.set(month);
    this.loadYearAgo();
  }

  private loadYearAgo(): void {
    const seq = ++this.compareSeq;
    this.lastYear.set(null);
    this.api.compareMonths(this.year(), this.sel()).subscribe({
      next: c => {
        if (seq === this.compareSeq) this.lastYear.set(c);
      },
      // La comparación anual es un extra: si falla, el resto de la pantalla sigue.
      error: () => undefined,
    });
  }

  protected exportCsv(): void {
    const csv = monthsCsv(this.year(), this.months());
    // BOM para que Excel lea bien las tildes.
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `reportes-${this.year()}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    void this.dialog.success('Reporte exportado', `Se descargó reportes-${this.year()}.csv.`);
  }
}
