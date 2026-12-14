import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { budgetStatus, setBudget } from "./budgets.ts";
import { findExpense, filterExpenses, updateExpense } from "./expenses.ts";
import { addCors, readBody } from "./http.ts";
import {
  addExpense,
  currentMonth,
  filterByMonth,
  removeExpense,
  summarize,
  todayDate,
} from "./logic.ts";
import {
  budgetsFile,
  dataFile,
  loadBudgets,
  loadExpenses,
  saveBudgets,
  saveExpenses,
} from "./store.ts";
import type { AppOptions, Category } from "./types.ts";
import { CATEGORIES } from "./types.ts";
import { isMonth, MESSAGES, validateDraft, validatePatch } from "./validate.ts";

function isCategory(value: string): value is Category {
  return (CATEGORIES as readonly string[]).includes(value);
}

function parseJsonBody(rawBody: string): unknown {
  if (!rawBody.trim()) {
    throw new Error("EMPTY_OR_INVALID_JSON");
  }
  try {
    return JSON.parse(rawBody);
  } catch {
    throw new Error("EMPTY_OR_INVALID_JSON");
  }
}

export function createHttpApp(options: AppOptions = {}): Server {
  const file = options.expensesFile ?? dataFile();
  const bFile = options.budgetsFile ?? budgetsFile();

    async function handle(
    req: IncomingMessage,
    res: ServerResponse,
  ): Promise<void> {
    const method = (req.method ?? "").toUpperCase();
    if (method === "OPTIONS") {
      res.writeHead(204);
      res.end();
      return;
    }

    const url = new URL(req.url ?? "/", "http://localhost");
    const parts = url.pathname.split("/").filter(Boolean);

    // GET /health
    if (parts.length === 1 && parts[0] === "health") {
      if (method !== "GET") {
        sendJson(res, 405, { error: "Method not allowed" });
        return;
      }
      sendJson(res, 200, { ok: true });
      return;
    }

    // /expenses
    if (parts.length === 1 && parts[0] === "expenses") {
      if (method === "GET") {
        const categoryParam = url.searchParams.get("category");
        const monthParam = url.searchParams.get("month");

        if (categoryParam !== null && !isCategory(categoryParam)) {
          sendJson(res, 400, { error: MESSAGES.category });
          return;
        }
        if (monthParam !== null && !isMonth(monthParam)) {
          sendJson(res, 400, { error: "Month must be in YYYY-MM format" });
          return;
        }

        const expenses = await loadExpenses(file);
        const filtered = filterExpenses(expenses, {
          ...(categoryParam !== null ? { category: categoryParam } : {}),
          ...(monthParam !== null ? { month: monthParam } : {}),
        });
        sendJson(res, 200, filtered);
        return;
      }

      if (method === "POST") {
        const rawBody = await readBody(req);
        const parsedJson = parseJsonBody(rawBody);
        const parsed = validateDraft(parsedJson, todayDate());
        if (!parsed.ok) {
          sendJson(res, 400, { error: parsed.error });
          return;
        }
        const expenses = await loadExpenses(file);
        const updated = addExpense(expenses, parsed.value);
        await saveExpenses(updated, file);
        sendJson(res, 201, updated[updated.length - 1]);
        return;
      }

      sendJson(res, 405, { error: "Method not allowed" });
      return;
    }

    // /expenses/:id
    if (parts.length === 2 && parts[0] === "expenses") {
      const idText = parts[1];

      if (method === "GET") {
        const expenses = await loadExpenses(file);
        const found = findExpense(expenses, idText);
        if (!found) {
          sendJson(res, 404, { error: "Expense not found" });
          return;
        }
        sendJson(res, 200, found);
        return;
      }

      if (method === "PATCH") {
        const expenses = await loadExpenses(file);
        const existing = findExpense(expenses, idText);
        if (!existing) {
          sendJson(res, 404, { error: "Expense not found" });
          return;
        }
        const rawBody = await readBody(req);
        const parsedJson = parseJsonBody(rawBody);
        const checked = validatePatch(parsedJson);
        if (!checked.ok) {
          sendJson(res, 400, { error: checked.error });
          return;
        }
        const updatedList = updateExpense(expenses, existing.id, checked.value);
        await saveExpenses(updatedList, file);
        const updatedItem = updatedList.find((item) => item.id === existing.id);
        sendJson(res, 200, updatedItem);
        return;
      }

      if (method === "DELETE") {
        const expenses = await loadExpenses(file);
        const existing = findExpense(expenses, idText);
        if (!existing) {
          sendJson(res, 404, { error: "Expense not found" });
          return;
        }
        const remaining = removeExpense(expenses, existing.id);
        await saveExpenses(remaining, file);
        res.writeHead(204);
        res.end();
        return;
      }

      sendJson(res, 405, { error: "Method not allowed" });
      return;
    }

    // GET /budgets
    if (parts.length === 1 && parts[0] === "budgets") {
      if (method !== "GET") {
        sendJson(res, 405, { error: "Method not allowed" });
        return;
      }
      const budgets = await loadBudgets(bFile);
      sendJson(res, 200, budgets);
      return;
    }

    // GET /budgets/status
    if (parts.length === 2 && parts[0] === "budgets" && parts[1] === "status") {
      if (method !== "GET") {
        sendJson(res, 405, { error: "Method not allowed" });
        return;
      }
      const monthParam = url.searchParams.get("month") ?? currentMonth();
      if (!isMonth(monthParam)) {
        sendJson(res, 400, { error: "Month must be in YYYY-MM format" });
        return;
      }
      const expenses = await loadExpenses(file);
      const budgets = await loadBudgets(bFile);
      sendJson(res, 200, budgetStatus(expenses, budgets, monthParam));
      return;
    }

    // PUT /budgets/:category
    if (parts.length === 2 && parts[0] === "budgets") {
      if (method !== "PUT") {
        sendJson(res, 405, { error: "Method not allowed" });
        return;
      }
      const categoryParam = parts[1];
      if (!isCategory(categoryParam)) {
        sendJson(res, 400, { error: MESSAGES.category });
        return;
      }
      const rawBody = await readBody(req);
      const parsedBody = parseJsonBody(rawBody);
      if (
        typeof parsedBody !== "object" ||
        parsedBody === null ||
        Array.isArray(parsedBody)
      ) {
        sendJson(res, 400, { error: MESSAGES.notObject });
        return;
      }
      const limitValue = (parsedBody as Record<string, unknown>).limit;
      if (
        typeof limitValue !== "number" ||
        !Number.isFinite(limitValue) ||
        limitValue < 0
      ) {
        sendJson(res, 400, { error: "Budget limit must be a non-negative number" });
        return;
      }
      const budgets = await loadBudgets(bFile);
      const updated = setBudget(budgets, categoryParam, limitValue);
      await saveBudgets(updated, bFile);
      sendJson(res, 200, {
        category: categoryParam,
        limit: updated.find((b) => b.category === categoryParam)?.limit,
      });
      return;
    }

    // GET /summary
    if (parts.length === 1 && parts[0] === "summary") {
      if (method !== "GET") {
        sendJson(res, 405, { error: "Method not allowed" });
        return;
      }
      const monthParam = url.searchParams.get("month");
      const expenses = await loadExpenses(file);

      if (monthParam !== null) {
        if (!isMonth(monthParam)) {
          sendJson(res, 400, { error: "Month must be in YYYY-MM format" });
          return;
        }
        sendJson(res, 200, summarize(filterByMonth(expenses, monthParam)));
        return;
      }

      sendJson(res, 200, summarize(expenses));
      return;
    }

    sendJson(res, 404, { error: "Route not found" });
  }

  return createServer((req, res) => {
    void handle(req, res).catch((err: unknown) => {
      if (err instanceof Error && err.message === "EMPTY_OR_INVALID_JSON") {
        sendJson(res, 400, { error: MESSAGES.bodyJson });
        return;
      }
      console.error(err);
      if (!res.headersSent) {
        sendJson(res, 500, { error: "Something went wrong" });
      }
    });
  });
}

export function sendJson(
  res: ServerResponse,
  statusCode: number,
  payload: unknown,
): void {
  res.statusCode = statusCode;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(payload));
}