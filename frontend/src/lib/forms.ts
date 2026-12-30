import type { FieldPath, FieldValues, UseFormSetError } from "react-hook-form";

import { ApiError } from "@/api/client";

/**
 * Puts the server's field errors next to their fields. Returns what is left to say at the
 * bottom of the dialog: the reason for a failure that isn't about a single field.
 */
export function showApiError<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fields: readonly string[],
): string | null {
  if (!(error instanceof ApiError)) return "Something went wrong. Try again.";
  let placed = 0;
  for (const [field, message] of Object.entries(error.fieldErrors)) {
    if (fields.includes(field)) {
      setError(field as FieldPath<T>, { type: "server", message });
      placed += 1;
    }
  }
  return placed > 0 && Object.keys(error.fieldErrors).length === placed ? null : error.message;
}

/** Only the entries whose value differs from the original: an edit sends what changed and nothing else. */
export function changedFields<T extends Record<string, unknown>>(initial: T, current: T): Partial<T> {
  const changes: Partial<T> = {};
  for (const key of Object.keys(current) as (keyof T)[]) {
    if (current[key] !== initial[key]) changes[key] = current[key];
  }
  return changes;
}

/** Empty text means no value. */
export function textOrNull(value: string): string | null {
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}
