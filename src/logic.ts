import type { Expense, ExpenseDraft } from "./types.ts";

export function todayDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export function currentMonth(): string {
  return todayDate().slice(0, 7);
}

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function filterByMonth(
  expenses: readonly Expense[],
  month: string,
): Expense[] {
  return expenses.filter((item) => item.date.startsWith(`${month}-`));
}

export function addExpense(
  expenses: readonly Expense[],
  draft: ExpenseDraft,
): Expense[] {
  const nextId =
    expenses.reduce((max, item) => Math.max(max, item.id), 0) + 1;
  const created: Expense = {
    id: nextId,
    amount: roundMoney(draft.amount),
    category: draft.category,
    date: draft.date,
    note: draft.note,
  };
  return [...expenses, created];
}

export function removeExpense(
  expenses: readonly Expense[],
  id: number,
): Expense[] {
  return expenses.filter((item) => item.id !== id);
}

export function summarize(expenses: readonly Expense[]): {
  count: number;
  total: number;
} {
  const total = roundMoney(
    expenses.reduce((sum, item) => sum + item.amount, 0),
  );
  return { count: expenses.length, total };
}

export function totalByCategory(
  expenses: readonly Expense[],
): Record<string, number> {
  const totals: Record<string, number> = {};
  for (const item of expenses) {
    totals[item.category] = roundMoney((totals[item.category] ?? 0) + item.amount);
  }
  return totals;
}