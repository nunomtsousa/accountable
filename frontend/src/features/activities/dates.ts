import { format } from "date-fns";

/** An ISO moment as the `datetime-local` field wants it, in the browser's time zone. */
export function toLocalInput(iso: string): string {
  return format(new Date(iso), "yyyy-MM-dd'T'HH:mm");
}

/** The `datetime-local` value back to an ISO moment. */
export function fromLocalInput(value: string): string {
  return new Date(value).toISOString();
}

export function nowLocalInput(): string {
  return toLocalInput(new Date().toISOString());
}
