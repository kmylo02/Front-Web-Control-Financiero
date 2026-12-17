import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Recurring } from '../models';

/** Cuerpo para crear o editar una regla (la categoría va como id). */
export interface RecurringBody {
  name: string;
  amount: number;
  categoryId: string;
  type: Recurring['type'];
  mode: Recurring['mode'];
  dayOfMonth: number;
}

@Injectable({ providedIn: 'root' })
export class RecurringService {
  private base = `${environment.apiUrl}/recurring`;
  constructor(private http: HttpClient) {}

  getAll(): Observable<Recurring[]> {
    return this.http.get<Recurring[]>(this.base);
  }

  getPending(): Observable<Recurring[]> {
    return this.http.get<Recurring[]>(`${this.base}/pending`);
  }

  create(data: RecurringBody): Observable<Recurring> {
    return this.http.post<Recurring>(this.base, data);
  }

  update(id: string, data: RecurringBody): Observable<Recurring> {
    return this.http.put<Recurring>(`${this.base}/${id}`, data);
  }

  /** Pausa o activa la regla. Las reglas no se borran. */
  setStatus(id: string, isActive: boolean): Observable<Recurring> {
    return this.http.patch<Recurring>(`${this.base}/${id}/status`, { isActive });
  }

  activate(id: string, amount?: number): Observable<unknown> {
    return this.http.post(`${this.base}/${id}/activate`, { amount });
  }
}
