export type ThemePreference = 'light' | 'dark' | 'system';

export const THEME_PREFERENCES: readonly ThemePreference[] = ['light', 'dark', 'system'];

export interface User {
  id: string;
  name: string;
  email: string;
  currency: string;
  /** Opcional: sesiones guardadas antes del rediseño no lo traen. */
  themePreference?: ThemePreference;
  /** true si falta aceptar la versión vigente de términos y privacidad. Opcional: sesiones guardadas antes no lo traen. */
  mustAcceptTerms?: boolean;
}

export interface UserPreferences {
  themePreference: ThemePreference;
  /** Cobro (Fase 11). Opcionales: una respuesta anterior a la fase no los trae. */
  payFrequency?: 'monthly' | 'biweekly';
  payDays?: number[];
  defaultSalaries?: number[];
}

/** Sueldo esperado de un periodo de pago de un mes. */
export interface PeriodSalary {
  year: number;
  month: number;
  periodIndex: 1 | 2;
  amount: number;
}

export interface AuthResponse {
  user: User;
  access_token: string;
}

export interface Category {
  _id: string;
  name: string;
  type: 'expense' | 'income' | 'both';
  icon: string;
  color: string;
  isDefault: boolean;
  /** Las categorías no se borran: se inactivan. Ausente en datos anteriores a la migración = activa. */
  isActive?: boolean;
  inactivatedAt?: string | null;
  /** Movimientos que la usan (solo en GET /categories). */
  usageCount?: number;
}

export interface Expense {
  _id: string;
  amount: number;
  description: string;
  date: string;
  categoryId: Category | string;
  mode: 'manual' | 'auto' | 'template';
  isRecurring: boolean;
  notes: string;
  createdAt: string;
}

export interface Income {
  _id: string;
  amount: number;
  description: string;
  date: string;
  categoryId: Category | string;
  isRecurring: boolean;
  bank: string;
  notes: string;
  createdAt: string;
}

export interface Recurring {
  _id: string;
  name: string;
  amount: number;
  categoryId: Category | string;
  mode: 'auto' | 'manual' | 'template';
  type: 'expense' | 'income';
  dayOfMonth: number;
  isActive: boolean;
  lastGeneratedAt: string | null;
  notes: string;
}

export interface CategoryLimit {
  categoryId: Category | string;
  limit: number;
}

export interface Budget {
  _id: string;
  year: number;
  month: number;
  totalLimit: number;
  categoryLimits: CategoryLimit[];
}

export interface BudgetSummary {
  budget: Budget | null;
  /** Todo lo gastado: movimientos más pagos de agenda pagados. */
  totalSpent: number;
  /** Lo que falta por pagar en la agenda del mes. */
  totalPending: number;
  projected: number;
  remaining: number | null;
  usagePercent: number | null;
  projectedPercent: number | null;
  categoryBreakdown: {
    categoryId: Category | null;
    limit: number;
    spent: number;
    pending: number;
    remaining: number;
    usagePercent: number;
    projectedPercent: number;
  }[];
}

export interface MonthlySummary {
  year: number;
  month: number;
  totalExpenses: number;
  agendaTotalPaid: number;
  agendaTotalPending: number;
  totalGastado: number;
  totalIncomes: number;
  balance: number;
  byCategory: { category: Category; total: number; count: number }[];
  budget: BudgetSummary;
}

export interface MonthData {
  month: number;
  /** Gastos totales del mes: movimientos más pagos de agenda pagados. */
  expenses: number;
  movementExpenses: number;
  agendaPaid: number;
  incomes: number;
  balance: number;
  savingsRate: number | null;
}

export interface YearlySummary {
  year: number;
  months: MonthData[];
  totalExpenses: number;
  totalIncomes: number;
  balance: number;
  savingsRate: number | null;
  activeMonths: number;
  averageMonthlyExpense: number;
  averageMonthlyIncome: number;
}

export interface MonthComparison {
  current: { year: number; month: number; expenses: number; agendaTotalPaid: number; totalGastado: number; incomes: number; balance: number };
  previousMonth: { year: number; month: number; expenses: number; agendaTotalPaid: number; totalGastado: number; incomes: number };
  sameMonthLastYear: { year: number; month: number; expenses: number; agendaTotalPaid: number; totalGastado: number; incomes: number };
  changes: { expensesVsPreviousMonth: number | null; expensesVsLastYear: number | null };
}

export type { AppNotification as Notification, NotificationPrefs } from '../utils/notifications';

export interface BillItem {
  _id: string;
  name: string;
  amount: number;
  categoryId?: Category | string;
  dueDay: number;
  year: number;
  month: number;
  status: 'pending' | 'paid';
  paidAt?: string;
  isRecurring: boolean;
  notes: string;
  /** Sueldo (1 o 2) con el que se paga, fijado a mano. Ausente = automático. */
  periodOverride?: 1 | 2;
}

export const MONTH_NAMES = [
  'Enero','Febrero','Marzo','Abril','Mayo','Junio',
  'Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'
];

export const COLOMBIAN_BANKS = [
  'Bancolombia', 'Banco de Bogotá', 'Davivienda', 'BBVA Colombia',
  'Banco Popular', 'Banco de Occidente', 'Scotiabank Colpatria',
  'Banco Caja Social', 'Nequi', 'Daviplata', 'Lulo Bank', 'Nu Colombia',
  'Pibank', 'Movii', 'Rappipay', 'Efectivo / Otro',
];
