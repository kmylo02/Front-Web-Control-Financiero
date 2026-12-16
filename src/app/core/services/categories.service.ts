import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Category } from '../models';

export interface CategoryInput {
  name: string;
  type?: Category['type'];
  icon?: string;
  color?: string;
}

@Injectable({ providedIn: 'root' })
export class CategoriesService {
  private base = `${environment.apiUrl}/categories`;
  constructor(private http: HttpClient) {}

  /** Todas (activas e inactivas) con `usageCount`: para la pantalla de categorías. */
  getAll(type?: string): Observable<Category[]> {
    return this.list(type);
  }

  /** Solo las activas: para los selectores de gastos, ingresos, recurrentes y agenda. */
  getActive(type?: string): Observable<Category[]> {
    return this.list(type, true);
  }

  private list(type?: string, active?: boolean): Observable<Category[]> {
    let params = new HttpParams();
    if (type) params = params.set('type', type);
    if (active !== undefined) params = params.set('active', String(active));
    return this.http.get<Category[]>(this.base, { params });
  }

  create(data: CategoryInput): Observable<Category> {
    return this.http.post<Category>(this.base, data);
  }

  update(id: string, data: Partial<CategoryInput>): Observable<Category> {
    return this.http.put<Category>(`${this.base}/${id}`, data);
  }

  /** Inactivar (`false`) o reactivar (`true`). Las categorías nunca se borran. */
  setActive(id: string, isActive: boolean): Observable<Category> {
    return this.http.patch<Category>(`${this.base}/${id}/status`, { isActive });
  }
}
