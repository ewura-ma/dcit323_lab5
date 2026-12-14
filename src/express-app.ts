import cors from "cors";
import express, {
  type NextFunction,
  type Request,
  type Response,
} from "express";
import { findExpense, filterExpenses, updateExpense } from "./expenses.ts";
import { ALLOWED_ORIGIN } from "./http.ts";
import {
  addExpense,
  currentMonth,
  filterByMonth,
  removeExpense,
  summarize,
  todayDate,
} from "./logic.ts";
import { dataFile, loadExpenses, saveExpenses } from "./store.ts";
import type { AppOptions } from "./types.ts";
import { isMonth, MESSAGES, validateDraft, validatePatch } from "./validate.ts";

export function createExpressApp(options: AppOptions = {}) {
  const file = options.expensesFile ?? dataFile();
  const app = express();

  app.use(
    cors({
      origin: ALLOWED_ORIGIN,
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
      allowedHeaders: ["Content-Type"],
    }),
  );

  app.use((req: Request, res: Response, next: NextFunction) => {
    express.json()(req, res, (err: unknown) => {
      if (err) {
        res.status(400).json({ error: MESSAGES.bodyJson });
        return;
      }
      next();
    });
  });

  app.get("/health", (_req: Request, res: Response) => {
    res.status(200).json({ ok: true });
  });

  app.get("/expenses", async (req: Request, res: Response, next: NextFunction) => {
    try {
      const categoryQuery = req.query.category;
      const monthQuery = req.query.month;

      const validCategories = ["food", "transport", "study", "bills", "other"];
      if (categoryQuery !== undefined) {
        if (typeof categoryQuery !== "string" || !validCategories.includes(categoryQuery)) {
          res.status(400).json({ error: MESSAGES.category });
          return;
        }
      }

      if (monthQuery !== undefined) {
        if (typeof monthQuery !== "string" || !isMonth(monthQuery)) {
          res.status(400).json({ error: MESSAGES.month });
          return;
        }
      }

      const expenses = await loadExpenses(file);
      const result = filterExpenses(expenses, {
        ...(typeof categoryQuery === "string" ? { category: categoryQuery } : {}),
        ...(typeof monthQuery === "string" ? { month: monthQuery } : {}),
      });
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  app.post("/expenses", async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = validateDraft(req.body, todayDate());
      if (!parsed.ok) {
        res.status(400).json({ error: parsed.error });
        return;
      }

      const expenses = await loadExpenses(file);
      const updated = addExpense(expenses, parsed.value);
      await saveExpenses(updated, file);
      res.status(201).json(updated[updated.length - 1]);
    } catch (err) {
      next(err);
    }
  });

  app.get("/expenses/:id", async (req: Request, res: Response, next: NextFunction) => {
    try {
      const expenses = await loadExpenses(file);
      const found = findExpense(expenses, String(req.params.id ?? ""));
      if (!found) {
        res.status(404).json({ error: "Expense not found" });
        return;
      }
      res.status(200).json(found);
    } catch (err) {
      next(err);
    }
  });

  app.patch("/expenses/:id", async (req: Request, res: Response, next: NextFunction) => {
    try {
      const expenses = await loadExpenses(file);
      const existing = findExpense(expenses, String(req.params.id ?? ""));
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
      await saveExpenses(updatedList, file);
      const updatedItem = updatedList.find((item) => item.id === existing.id);
      res.status(200).json(updatedItem);
    } catch (err) {
      next(err);
    }
  });

  app.delete("/expenses/:id", async (req: Request, res: Response, next: NextFunction) => {
    try {
      const expenses = await loadExpenses(file);
      const existing = findExpense(expenses, String(req.params.id ?? ""));
      if (!existing) {
        res.status(404).json({ error: "Expense not found" });
        return;
      }

      const remaining = removeExpense(expenses, existing.id);
      await saveExpenses(remaining, file);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  });

  app.get("/summary", async (req: Request, res: Response, next: NextFunction) => {
    try {
      const monthQuery = req.query.month;
      const expenses = await loadExpenses(file);

      if (monthQuery !== undefined) {
        if (typeof monthQuery !== "string" || !isMonth(monthQuery)) {
          res.status(400).json({ error: MESSAGES.month });
          return;
        }
        res.status(200).json(summarize(filterByMonth(expenses, monthQuery)));
        return;
      }

      res.status(200).json(summarize(expenses));
    } catch (err) {
      next(err);
    }
  });

  app.use((_req: Request, res: Response) => {
    res.status(404).json({ error: "Route not found" });
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error(err);
    if (!res.headersSent) {
      res.status(500).json({ error: "Something went wrong" });
    }
  });

  return app;
}

export { currentMonth };