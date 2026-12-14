export const CATEGORIES = [
  "food",
  "transport",
  "housing",
  "utilities",
  "other",
] as const;

export type Category = (typeof CATEGORIES)[number];

export interface Expense {
  id: number;
  amount: number;
  category: Category;
  note: string;
  date: string;
}

export interface ExpenseDraft {
  amount: number;
  category: Category;
  note: string;
  date: string;
}

export interface ExpensePatch {
  amount?: number;
  category?: Category;
  note?: string;
  date?: string;
}

export interface Budget {
  category: Category;
  limit: number;
}

export interface BudgetStatus {
  category: Category;
  limit: number;
  spent: number;
  remaining: number;
  overBudget: boolean;
}

export interface ExpenseFilters {
  category?: string;
  month?: string;
  search?: string;
  from?: string;
  to?: string;
}

export type Result<T, E = string> =
  | { ok: true; value: T }
  | { ok: false; error: E };

  export interface AppOptions {
  expensesFile?: string;
  budgetsFile?: string;
}