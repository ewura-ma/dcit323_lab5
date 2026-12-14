import { filterByMonth, totalByCategory } from "./logic.ts";
import type { Budget, BudgetStatus, Category, Expense } from "./types.ts";
import { CATEGORIES } from "./types.ts";

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

export function setBudget(
  budgets: readonly Budget[],
  category: Category,
  limit: number,
): Budget[] {
  const cleanLimit = roundMoney(limit);
  let found = false;

  const updated = budgets.map((item) => {
    if (item.category === category) {
      found = true;
      return { category, limit: cleanLimit };
    }
    return item;
  });

  if (!found) {
    updated.push({ category, limit: cleanLimit });
  }

  return updated;
}

export function budgetStatus(
  expenses: readonly Expense[],
  budgets: readonly Budget[],
  month: string,
): BudgetStatus[] {
  const monthExpenses = filterByMonth(expenses, month);
  const spentByCat = totalByCategory(monthExpenses);
  const limitByCat = new Map<Category, number>();

  for (const b of budgets) {
    limitByCat.set(b.category, roundMoney(b.limit));
  }

  const statuses: BudgetStatus[] = [];
  for (const category of CATEGORIES) {
    const limit = limitByCat.get(category) ?? 0;
    const spent = roundMoney(spentByCat[category]);
    const remaining = roundMoney(limit - spent);
    statuses.push({
      category,
      limit,
      spent,
      remaining,
      overBudget: spent > limit,
    });
  }

  return statuses;
}
