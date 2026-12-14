import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import type { Budget, Expense } from "./types.ts";

export function dataFile(env: NodeJS.ProcessEnv = process.env): string {
  const custom = env.DATA_FILE;
  if (custom && custom.trim().length > 0) {
    return resolve(custom.trim());
  }
  return resolve(join("data", "expenses.json"));
}

export function budgetsFile(env: NodeJS.ProcessEnv = process.env): string {
  const custom = env.BUDGETS_FILE;
  if (custom && custom.trim().length > 0) {
    return resolve(custom.trim());
  }
  return resolve(join("data", "budgets.json"));
}

export async function loadExpenses(filePath: string): Promise<Expense[]> {
  try {
    const raw = await readFile(filePath, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Expense[]) : [];
  } catch (err: unknown) {
    if (err instanceof Error && "code" in err && err.code === "ENOENT") {
      return [];
    }
    throw err;
  }
}

export async function saveExpenses(
  expenses: readonly Expense[],
  filePath: string,
): Promise<void> {
  await mkdir(dirname(filePath), { recursive: true });
  await writeFile(filePath, JSON.stringify(expenses, null, 2) + "\n", "utf8");
}

export async function loadBudgets(filePath: string): Promise<Budget[]> {
  try {
    const raw = await readFile(filePath, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Budget[]) : [];
  } catch (err: unknown) {
    if (err instanceof Error && "code" in err && err.code === "ENOENT") {
      return [];
    }
    throw err;
  }
}

export async function saveBudgets(
  budgets: readonly Budget[],
  filePath: string,
): Promise<void> {
  await mkdir(dirname(filePath), { recursive: true });
  await writeFile(filePath, JSON.stringify(budgets, null, 2) + "\n", "utf8");
}