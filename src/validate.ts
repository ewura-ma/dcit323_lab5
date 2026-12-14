import { roundMoney, todayDate } from "./logic.ts";
import type {
  Category,
  ExpenseDraft,
  ExpensePatch,
  Result,
} from "./types.ts";
import { CATEGORIES } from "./types.ts";

export const MESSAGES = {
  bodyJson: "Body must be valid JSON",
  notObject: "Body must be a JSON object",
  amount: "Amount must be a positive number with at most 2 decimal places",
  category:
    "Category must be one of: food, transport, study, bills, other",
  note: "Note must be a string of at most 100 characters",
  date: "Date must be a valid YYYY-MM-DD date",
  month: "Month must be a valid YYYY-MM month",
  emptyPatch: "At least one field must be provided for update",
} as const;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isCategory(value: unknown): value is Category {
  return (
    typeof value === "string" &&
    (CATEGORIES as readonly string[]).includes(value)
  );
}

export function isMoney(value: unknown): value is number {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    return false;
  }
  const asString = String(value);
  if (/e/i.test(asString)) {
    const rounded = roundMoney(value);
    return Math.abs(value - rounded) < 1e-9;
  }
  const parts = asString.split(".");
  if (parts.length === 1) {
    return true;
  }
  return parts[1].length <= 2;
}

export function isRealDate(value: unknown): value is string {
  if (typeof value !== "string") {
    return false;
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    return false;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function isMonth(value: unknown): value is string {
  if (typeof value !== "string") {
    return false;
  }
  const match = /^(\d{4})-(\d{2})$/.exec(value);
  if (!match) {
    return false;
  }
  const month = Number(match[2]);
  return month >= 1 && month <= 12;
}

export function parseCategory(value: unknown): Result<Category> {
  if (!isCategory(value)) {
    return { ok: false, error: MESSAGES.category };
  }
  return { ok: true, value };
}

export function validateLimit(body: unknown): Result<{ limit: number }> {
  if (!isPlainObject(body)) {
    return { ok: false, error: MESSAGES.notObject };
  }
  const rawLimit = (body as { limit?: unknown }).limit;
  if (!isMoney(rawLimit)) {
    return { ok: false, error: MESSAGES.amount };
  }
  return { ok: true, value: { limit: roundMoney(rawLimit) } };
}

export function validateDraft(
  body: unknown,
  today: string = todayDate(),
): Result<ExpenseDraft> {
  if (!isPlainObject(body)) {
    return { ok: false, error: MESSAGES.notObject };
  }

  if (!isMoney(body.amount)) {
    return { ok: false, error: MESSAGES.amount };
  }

  if (!isCategory(body.category)) {
    return { ok: false, error: MESSAGES.category };
  }

  let note = "";
  if (body.note !== undefined) {
    if (typeof body.note !== "string") {
      return { ok: false, error: MESSAGES.note };
    }
    const trimmed = body.note.trim();
    if (trimmed.length > 100) {
      return { ok: false, error: MESSAGES.note };
    }
    note = trimmed;
  }

  let date = today;
  if (body.date !== undefined) {
    if (!isRealDate(body.date)) {
      return { ok: false, error: MESSAGES.date };
    }
    date = body.date;
  }

  return {
    ok: true,
    value: {
      amount: roundMoney(body.amount),
      category: body.category,
      note,
      date,
    },
  };
}

export function validatePatch(body: unknown): Result<ExpensePatch> {
  if (!isPlainObject(body)) {
    return { ok: false, error: MESSAGES.notObject };
  }

  const hasAmount = body.amount !== undefined;
  const hasCategory = body.category !== undefined;
  const hasNote = body.note !== undefined;
  const hasDate = body.date !== undefined;

  if (!hasAmount && !hasCategory && !hasNote && !hasDate) {
    return { ok: false, error: MESSAGES.emptyPatch };
  }

  const patch: ExpensePatch = {};

  if (hasAmount) {
    if (!isMoney(body.amount)) {
      return { ok: false, error: MESSAGES.amount };
    }
    patch.amount = roundMoney(body.amount);
  }

  if (hasCategory) {
    if (!isCategory(body.category)) {
      return { ok: false, error: MESSAGES.category };
    }
    patch.category = body.category;
  }

  if (hasNote) {
    if (typeof body.note !== "string") {
      return { ok: false, error: MESSAGES.note };
    }
    const trimmed = body.note.trim();
    if (trimmed.length > 100) {
      return { ok: false, error: MESSAGES.note };
    }
    patch.note = trimmed;
  }

  if (hasDate) {
    if (!isRealDate(body.date)) {
      return { ok: false, error: MESSAGES.date };
    }
    patch.date = body.date;
  }

  return { ok: true, value: patch };
}