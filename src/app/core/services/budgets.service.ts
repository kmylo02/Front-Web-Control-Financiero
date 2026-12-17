import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Budget } from '../models';

/** Cuerpo para guardar el presupuesto del mes. Sin `categoryLimits` se conservan los que ya tiene. */
export interface BudgetBody {
  year: number;
  month: number;
  totalLimit: number;
  categoryLimits?: { categoryId: string; limit: number }[];
}

@Injectable({ providedIn: 'root' })
export class BudgetsService {
  private base = `${environment.apiUrl}/budgets`;
  constructor(private http: HttpClient) {}

  upsert(data: BudgetBody): Observable<Budget> {
    return this.http.post<Budget>(this.base, data);
  }

  getByMonth(year: number, month: number): Observable<Budget> {
    return this.http.get<Budget>(`${this.base}/${year}/${month}`);
  }

  getByYear(year: number): Observable<Budget[]> {
    return this.http.get<Budget[]>(`${this.base}/${year}`);
  }

  delete(year: number, month: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/${year}/${month}`);
  }
}
