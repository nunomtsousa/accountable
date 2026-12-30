import { useRef, type ReactNode } from "react";

import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";

interface ConfirmDeleteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  /** What will happen to the linked records, with counts. */
  children: ReactNode;
  confirmLabel: string;
  onConfirm: () => void;
  isPending?: boolean;
  error?: string | null;
}

/** Delete always asks first, and focus starts on Cancel. */
export function ConfirmDelete({ open, onOpenChange, title, children, confirmLabel, onConfirm, isPending, error }: ConfirmDeleteProps) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      width="sm"
      onOpenAutoFocus={(event) => {
        event.preventDefault();
        cancelRef.current?.focus();
      }}
    >
      <div className="grid gap-4">
        <div className="leading-normal">{children}</div>
        {error && (
          <p role="alert" className="rounded-control bg-raspberry-tint px-3 py-2.5 text-sm font-medium text-raspberry-text">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-3 pt-2">
          <Button ref={cancelRef} variant="secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button variant="danger" onClick={onConfirm} disabled={isPending}>
            {isPending ? "Deleting…" : confirmLabel}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
