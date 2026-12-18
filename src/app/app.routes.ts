import { Routes } from '@angular/router';
import { AuthGuard } from './core/guards/auth.guard';
import { termsGuard } from './core/guards/terms.guard';
import { LayoutComponent } from './layout/layout.component';

export const APP_ROUTES: Routes = [
  {
    path: 'auth',
    loadChildren: () => import('./features/auth/auth.routes').then(m => m.AUTH_ROUTES),
  },
  // Páginas públicas: se leen antes de registrarse.
  {
    path: 'legal/:doc',
    loadComponent: () => import('./features/legal/legal.component').then(m => m.LegalComponent),
  },
  {
    path: 'aceptar-terminos',
    canActivate: [AuthGuard],
    loadComponent: () =>
      import('./features/auth/accept-terms/accept-terms.component').then(m => m.AcceptTermsComponent),
  },
  {
    path: '',
    component: LayoutComponent,
    canActivate: [AuthGuard, termsGuard],
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      {
        path: 'dashboard',
        loadComponent: () => import('./features/dashboard/dashboard.component').then(m => m.DashboardComponent),
      },
      {
        path: 'expenses',
        data: { kind: 'expense' },
        loadComponent: () => import('./features/movements/movements.component').then(m => m.MovementsComponent),
      },
      {
        path: 'incomes',
        data: { kind: 'income' },
        loadComponent: () => import('./features/movements/movements.component').then(m => m.MovementsComponent),
      },
      {
        path: 'recurring',
        loadComponent: () => import('./features/recurring/recurring.component').then(m => m.RecurringComponent),
      },
      {
        path: 'budgets',
        loadComponent: () => import('./features/budgets/budgets.component').then(m => m.BudgetsComponent),
      },
      {
        path: 'reports',
        loadComponent: () => import('./features/reports/reports.component').then(m => m.ReportsComponent),
      },
      {
        path: 'categories',
        loadComponent: () => import('./features/categories/categories.component').then(m => m.CategoriesComponent),
      },
      {
        path: 'notifications',
        loadComponent: () =>
          import('./features/notifications/notifications.component').then(m => m.NotificationsComponent),
      },
      {
        path: 'agenda',
        loadComponent: () => import('./features/agenda/agenda.component').then(m => m.AgendaComponent),
      },
    ],
  },
  { path: '**', redirectTo: 'dashboard' },
];
