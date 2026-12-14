import cors from "cors";
import express, { type NextFunction, type Request, type Response } from "express";
import type { AppOptions, Category, Expense } from "./types.ts";
import { budgetStatus, setBudget } from "./budgets.ts";
import { findExpense, filterExpenses, updateExpense } from "./expenses.ts";
import { addExpense, currentMonth, filterByMonth, removeExpense, summarize } from "./logic.ts";
import { budgetsFile, dataFile, loadBudgets, loadExpenses, saveBudgets, saveExpenses } from "./store.ts";
import { MESSAGES, isMonth, parseCategory, validateDraft, validateLimit, validatePatch } from "./validate.ts";

export const ALLOWED_ORIGIN = "http://localhost:5173";

function methodNotAllowed(_req: Request, res: Response): void {
  res.status(405).json({ error: "Method not allowed" });
}

export function createExpressApp(options: AppOptions = {}) {
  const expensesPath = options.expensesFile ?? dataFile();
  const budgetsPath = options.budgetsFile ?? budgetsFile();

  const app = express();
  app.use(cors({ origin: ALLOWED_ORIGIN }));
  app.use(express.json());

  app.get("/health", (_req, res) => {
    res.status(200).json({ ok: true });
  });
  app.all("/health", methodNotAllowed);

  app.get("/expenses", async (req, res, next) => {
    try {
      const rawMonth = typeof req.query.month === "string" ? req.query.month : undefined;
      const rawCategory = typeof req.query.category === "string" ? req.query.category : undefined;

      if (rawMonth !== undefined && !isMonth(rawMonth)) {
        res.status(400).json({ error: MESSAGES.month });
        return;
      }

      let category: Category | undefined;
      if (rawCategory !== undefined) {
        const parsedCat = parseCategory(rawCategory);
        if (!parsedCat.ok) {
          res.status(400).json({ error: parsedCat.error });
          return;
        }
        category = parsedCat.value;
      }

      const expenses = await loadExpenses(expensesPath);
      const filtered = filterExpenses(expenses, {
        ...(category !== undefined ? { category } : {}),
        ...(rawMonth !== undefined ? { month: rawMonth } : {}),
      });
      res.status(200).json(filtered);
    } catch (err) {
      next(err);
    }
  });

  app.post("/expenses", async (req, res, next) => {
    try {
      const checked = validateDraft(req.body);
      if (!checked.ok) {
        res.status(400).json({ error: checked.error });
        return;
      }

      const expenses = await loadExpenses(expensesPath);
      const nextList = addExpense(expenses, checked.value);
      const created = nextList[nextList.length - 1];
      await saveExpenses(nextList, expensesPath);
      res.status(201).json(created);
    } catch (err) {
      next(err);
    }
  });
  app.all("/expenses", methodNotAllowed);

  app
    .route("/expenses/:id")
    .get(async (req, res, next) => {
      try {
        const expenses = await loadExpenses(expensesPath);
        const found = findExpense(expenses, req.params.id);
        if (!found) {
          res.status(404).json({ error: "Expense not found" });
          return;
        }
        res.status(200).json(found);
      } catch (err) {
        next(err);
      }
    })
    .patch(async (req, res, next) => {
      try {
        const expenses = await loadExpenses(expensesPath);
        const existing = findExpense(expenses, req.params.id);
        if (!existing) {
          res.status(404).json({ error: "Expense not found" });
          return;
        }

        const checked = validatePatch(req.body);
        if (!checked.ok) {
          res.status(400).json({ error: checked.error });
          return;
        }

        const updatedList = updateExpense(expenses, existing.id, checked.value);
        const updated = updatedList.find((item) => item.id === existing.id) as Expense;
        await saveExpenses(updatedList, expensesPath);
        res.status(200).json(updated);
      } catch (err) {
        next(err);
      }
    })
    .delete(async (req, res, next) => {
      try {
        const expenses = await loadExpenses(expensesPath);
        const existing = findExpense(expenses, req.params.id);
        if (!existing) {
          res.status(404).json({ error: "Expense not found" });
          return;
        }

        const remaining = removeExpense(expenses, existing.id);
        await saveExpenses(remaining, expensesPath);
        res.sendStatus(204);
      } catch (err) {
        next(err);
      }
    })
    .all(methodNotAllowed);

  app.get("/summary", async (req, res, next) => {
    try {
      const rawMonth = typeof req.query.month === "string" ? req.query.month : undefined;
      if (rawMonth !== undefined && !isMonth(rawMonth)) {
        res.status(400).json({ error: MESSAGES.month });
        return;
      }

      const expenses = await loadExpenses(expensesPath);
      const target = rawMonth !== undefined ? filterByMonth(expenses, rawMonth) : expenses;
      res.status(200).json(summarize(target));
    } catch (err) {
      next(err);
    }
  });
  app.all("/summary", methodNotAllowed);

  app.get("/budgets", async (_req, res, next) => {
    try {
      const budgets = await loadBudgets(budgetsPath);
      res.status(200).json(budgets);
    } catch (err) {
      next(err);
    }
  });
  app.all("/budgets", methodNotAllowed);

  app.get("/budgets/status", async (req, res, next) => {
    try {
      const rawMonth = typeof req.query.month === "string" ? req.query.month : undefined;
      if (rawMonth !== undefined && !isMonth(rawMonth)) {
        res.status(400).json({ error: MESSAGES.month });
        return;
      }
      const month = rawMonth ?? currentMonth();
      const [expenses, budgets] = await Promise.all([
        loadExpenses(expensesPath),
        loadBudgets(budgetsPath),
      ]);
      res.status(200).json(budgetStatus(expenses, budgets, month));
    } catch (err) {
      next(err);
    }
  });
  app.all("/budgets/status", methodNotAllowed);

  app
    .route("/budgets/:category")
    .get(async (req, res, next) => {
      try {
        const parsedCat = parseCategory(req.params.category);
        if (!parsedCat.ok) {
          res.status(400).json({ error: parsedCat.error });
          return;
        }
        const budgets = await loadBudgets(budgetsPath);
        const found = budgets.find((b) => b.category === parsedCat.value);
        if (!found) {
          res.status(404).json({ error: "Budget not found" });
          return;
        }
        res.status(200).json(found);
      } catch (err) {
        next(err);
      }
    })
    .put(async (req, res, next) => {
      try {
        const parsedCat = parseCategory(req.params.category);
        if (!parsedCat.ok) {
          res.status(400).json({ error: parsedCat.error });
          return;
        }
        const checkedLimit = validateLimit(req.body);
        if (!checkedLimit.ok) {
          res.status(400).json({ error: checkedLimit.error });
          return;
        }
        const current = await loadBudgets(budgetsPath);
        const nextList = setBudget(current, parsedCat.value, checkedLimit.value.limit);
        await saveBudgets(nextList, budgetsPath);
        const saved = nextList.find((b) => b.category === parsedCat.value);
        res.status(200).json(saved);
      } catch (err) {
        next(err);
      }
    })
    .delete(async (req, res, next) => {
      try {
        const parsedCat = parseCategory(req.params.category);
        if (!parsedCat.ok) {
          res.status(400).json({ error: parsedCat.error });
          return;
        }
        const current = await loadBudgets(budgetsPath);
        const exists = current.some((b) => b.category === parsedCat.value);
        if (!exists) {
          res.status(404).json({ error: "Budget not found" });
          return;
        }
        const filtered = current.filter((b) => b.category !== parsedCat.value);
        await saveBudgets(filtered, budgetsPath);
        res.sendStatus(204);
      } catch (err) {
        next(err);
      }
    })
    .all(methodNotAllowed);

  app.use((_req, res) => {
    res.status(404).json({ error: "Route not found" });
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (
      typeof err === "object" &&
      err !== null &&
      "type" in err &&
      (err as { type?: unknown }).type === "entity.parse.failed"
    ) {
      res.status(400).json({ error: MESSAGES.bodyJson });
      return;
    }
    console.error(err);
    res.status(500).json({ error: "Something went wrong" });
  });

  return app;
}