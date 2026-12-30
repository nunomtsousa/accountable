import type { FormEvent, ReactNode } from "react";

import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";

interface RecordDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  submitLabel: string;
  onSubmit: () => void;
  isSubmitting?: boolean;
  /** A reason the save failed that isn't about one field. The dialog stays open. */
  error?: string | null;
  width?: "sm" | "md" | "lg";
  children: ReactNode;
}

/** The shell around an add or edit form: Enter saves, Escape cancels, and a failed save keeps it open. */
export function RecordDialog({ open, onOpenChange, title, submitLabel, onSubmit, isSubmitting, error, width, children }: RecordDialogProps) {
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSubmit();
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={title} width={width}>
      <form onSubmit={submit} noValidate className="grid gap-4">
        {children}
        {error && (
          <p role="alert" className="rounded-control bg-raspberry-tint px-3 py-2.5 text-sm font-medium text-raspberry-text">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-3 pt-2">
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Saving…" : submitLabel}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
