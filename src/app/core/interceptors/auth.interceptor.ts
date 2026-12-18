import { HttpInterceptorFn, HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';

/** Rutas públicas de /auth: un 401 ahí es "credenciales inválidas", no "sesión vencida". */
const PUBLIC_AUTH = /\/auth\/(login|register|forgot-password|reset-password|device-login)/;

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const router = inject(Router);
  const toApi = req.url.startsWith(environment.apiUrl);
  const token = localStorage.getItem('access_token');

  // El token solo viaja a nuestra API: una llamada a un tercero no debe recibirlo.
  const authReq = token && toApi
    ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
    : req;

  return next(authReq).pipe(
    catchError((error: HttpErrorResponse) => {
      if (error.status === 401 && toApi && !PUBLIC_AUTH.test(req.url)) {
        localStorage.removeItem('access_token');
        localStorage.removeItem('user');
        router.navigate(['/auth/login']);
      }
      return throwError(() => error);
    }),
  );
};
