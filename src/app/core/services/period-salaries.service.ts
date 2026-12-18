import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { PeriodSalary } from '../models';

/** Sueldo esperado de cada periodo de pago (Fase 11). */
@Injectable({ providedIn: 'root' })
export class PeriodSalariesService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/period-salaries`;

  getByMonth(year: number, month: number): Observable<PeriodSalary[]> {
    return this.http.get<PeriodSalary[]>(this.base, {
      params: { year: year.toString(), month: month.toString() },
    });
  }

  /** Crea o reemplaza el sueldo del periodo. */
  set(year: number, month: number, periodIndex: 1 | 2, amount: number): Observable<PeriodSalary> {
    return this.http.put<PeriodSalary>(this.base, { year, month, periodIndex, amount });
  }

  remove(year: number, month: number, periodIndex: 1 | 2): Observable<void> {
    return this.http.delete<void>(this.base, {
      params: { year: year.toString(), month: month.toString(), periodIndex: periodIndex.toString() },
    });
  }
}
