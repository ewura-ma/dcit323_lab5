import { roundMoney } from "./logic.ts";
import type { Expense, ExpenseFilters, ExpensePatch } from "./types.ts";

export function findExpense(
  expenses: readonly Expense[],
  idText: string,
): Expense | undefined {
  if (!/^\d+$/.test(idText)) {
    return undefined;
  }
  const id = Number(idText);
  if (!Number.isSafeInteger(id) || id <= 0) {
    return undefined;
  }
  return expenses.find((item) => item.id === id);
}

export function updateExpense(
  expenses: readonly Expense[],
  id: number,
  patch: ExpensePatch,
): Expense[] {
  return expenses.map((item) => {
    if (item.id !== id) {
      return item;
    }
    return {
      ...item,
      ...(patch.amount !== undefined ? { amount: roundMoney(patch.amount) } : {}),
      ...(patch.category !== undefined ? { category: patch.category } : {}),
      ...(patch.note !== undefined ? { note: patch.note } : {}),
      ...(patch.date !== undefined ? { date: patch.date } : {}),
      id: item.id,
    };
  });
}

export function filterExpenses(
  expenses: readonly Expense[],
  filters: ExpenseFilters,
): Expense[] {
  return expenses.filter((item) => {
    if (filters.category !== undefined && item.category !== filters.category) {
      return false;
    }
    if (filters.month !== undefined && !item.date.startsWith(`${filters.month}-`)) {
      return false;
    }
    return true;
  });
}