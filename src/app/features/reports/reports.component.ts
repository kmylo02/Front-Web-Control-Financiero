import { ChangeDetectionStrategy, Component, ElementRef, OnInit, computed, inject, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { YearlySummary } from '../../core/models';
import { DialogService } from '../../core/services/dialog.service';
import { ReportsService } from '../../core/services/reports.service';
import { dayRef } from '../../core/utils/agenda';
import { formatMoney } from '../../core/utils/movements';
import {
  MONTH_FULL,
  ReportMonth,
  chartScale,
  compareWithPrevious,
  defaultMonth,
  hasActivity,
  isCurrentMonth,
  monthsCsv,
  tableRows,
  yearTotals,
} from '../../core/utils/reports';
import { EmptyStateComponent } from '../../shared/ui/empty-state.component';
import { IconComponent } from '../../shared/ui/icon.component';
import { KpiCardComponent } from '../../shared/ui/kpi-card.component';
import { SegmentOption, SegmentedComponent } from '../../shared/ui/segmented.component';

/**
 * Reportes (§5, Fase 11): cuánto se pagó de la agenda en el año, gráfico mes a mes que al tocarlo
 * actualiza el detalle y la comparación con el mes anterior, y tabla mensual. Los ingresos y los
 * gastos del día a día están ocultos, así que no aparecen.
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
  protected readonly monthNames = MONTH_FULL;

  protected readonly today = dayRef();
  protected readonly year = signal(this.today.year);
  protected readonly yearOptions: SegmentOption[] = [this.today.year - 2, this.today.year - 1, this.today.year].map(y => ({
    value: String(y),
    label: String(y),
  }));

  protected readonly months = signal<ReportMonth[]>([]);
  protected readonly loading = signal(true);
  protected readonly loadFailed = signal(false);
  private loadSeq = 0;

  protected readonly sel = signal(this.today.month);

  protected readonly hasData = computed(() => this.months().some(hasActivity));
  protected readonly totals = computed(() => yearTotals(this.months()));
  protected readonly chart = computed(() => chartScale(this.months()));
  protected readonly rows = computed(() => tableRows(this.months()));
  protected readonly detail = computed(() => this.months()[this.sel() - 1] ?? null);
  protected readonly inProgress = computed(() => isCurrentMonth(this.year(), this.sel(), this.today));
  protected readonly comparison = computed(() => compareWithPrevious(this.months(), this.sel(), this.inProgress()));
  protected readonly selName = computed(() => MONTH_FULL[this.sel() - 1]);
  protected readonly prevName = computed(() => (this.sel() > 1 ? MONTH_FULL[this.sel() - 2] : ''));
  protected readonly topMonthName = computed(() => {
    const top = this.totals().topMonth;
    return top === null ? '—' : MONTH_FULL[top - 1];
  });
  /** Cuántos meses lleva el año: "Enero a octubre". */
  protected readonly span = computed(() => {
    const active = this.rows().map(m => m.month);
    if (active.length === 0) return 'Sin pagos todavía';
    const first = MONTH_FULL[active[0] - 1];
    const last = MONTH_FULL[active[active.length - 1] - 1];
    return first === last ? first : `${first} a ${last.toLowerCase()}`;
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
        // Siempre 12 entradas, por número de mes: si la API omite uno, no se corre el resto.
        const months = Array.from({ length: 12 }, (_, i) => ({
          month: i + 1,
          agendaPaid: y.months.find(m => m.month === i + 1)?.agendaPaid ?? 0,
        }));
        this.months.set(months);
        const current = this.year() === this.today.year ? this.today.month : null;
        this.sel.set(defaultMonth(months, current));
        this.loading.set(false);
        this.revealSelected();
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
    this.load();
  }

  protected pickMonth(month: number): void {
    this.sel.set(month);
  }

  protected exportCsv(): void {
    const csv = monthsCsv(this.year(), this.months());
    // BOM para que Excel lea bien las tildes.
    const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' });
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
