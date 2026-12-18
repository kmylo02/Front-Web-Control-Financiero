import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { BehaviorSubject, Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Notification, NotificationPrefs } from '../models';

@Injectable({ providedIn: 'root' })
export class NotificationsService {
  private base = `${environment.apiUrl}/notifications`;
  unreadCount$ = new BehaviorSubject<number>(0);

  constructor(private http: HttpClient) {}

  getAll(filter: 'all' | 'unread' = 'all'): Observable<Notification[]> {
    return this.http.get<Notification[]>(this.base, { params: new HttpParams().set('filter', filter) });
  }

  getUnreadCount(): Observable<{ count: number }> {
    return this.http.get<{ count: number }>(`${this.base}/unread-count`).pipe(
      tap(res => this.unreadCount$.next(res.count)),
    );
  }

  /** Marca una como leída y renueva el contador de la campana con el valor del servidor. */
  markRead(id: string): Observable<void> {
    return this.http.patch<void>(`${this.base}/${id}/read`, {}).pipe(tap(() => this.refreshCount()));
  }

  markAllRead(): Observable<{ updated: number }> {
    return this.http.post<{ updated: number }>(`${this.base}/read-all`, {}).pipe(
      tap(() => this.unreadCount$.next(0)),
    );
  }

  getPreferences(): Observable<NotificationPrefs> {
    return this.http.get<NotificationPrefs>(`${this.base}/preferences`);
  }

  updatePreferences(changes: Partial<NotificationPrefs>): Observable<NotificationPrefs> {
    return this.http.put<NotificationPrefs>(`${this.base}/preferences`, changes);
  }

  private refreshCount(): void {
    this.getUnreadCount().subscribe({ error: () => undefined });
  }
}
