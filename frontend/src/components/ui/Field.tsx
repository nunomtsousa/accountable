import { cloneElement, isValidElement, useId, type ReactElement, type ReactNode } from "react";

import { cn } from "@/lib/cn";

export interface FieldAria {
  id: string;
  "aria-invalid"?: true;
  "aria-describedby"?: string;
  "aria-required"?: true;
}

interface FieldProps {
  label: string;
  required?: boolean;
  error?: string;
  hint?: ReactNode;
  className?: string;
  /**
   * One form control, which receives the id and aria attributes that tie it to the label and the
   * error. Use the function form when the control is wrapped (for example by a react-hook-form Controller).
   */
  children: ReactElement<Record<string, unknown>> | ((aria: FieldAria) => ReactNode);
}

export function Field({ label, required, error, hint, className, children }: FieldProps) {
  const id = useId();
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const aria: FieldAria = {
    id,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(" ") || undefined,
    "aria-required": required || undefined,
  };
  const control = typeof children === "function" ? children(aria) : isValidElement(children) ? cloneElement(children, { ...aria }) : children;
  return (
    <div className={cn("grid gap-1.5", className)}>
      <label htmlFor={id} className="text-[13px] font-medium">
        {label}
        {required && (
          <span className="ml-0.5 text-raspberry-text" aria-hidden="true">
            *
          </span>
        )}
        {required && <span className="sr-only"> (required)</span>}
      </label>
      {control}
      {hint && (
        <p id={hintId} className="text-[13px] text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="text-[13px] font-medium text-raspberry-text">
          {error}
        </p>
      )}
    </div>
  );
}
