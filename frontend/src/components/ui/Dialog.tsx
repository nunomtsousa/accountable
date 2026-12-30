import { X } from "lucide-react";
import { Dialog as RadixDialog } from "radix-ui";
import { useLayoutEffect, useRef, type ReactNode } from "react";

import { cn } from "@/lib/cn";

interface DialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  width?: "sm" | "md" | "lg";
  /** Where focus starts. By default Radix focuses the first control. */
  onOpenAutoFocus?: (event: Event) => void;
}

const widths = { sm: "max-w-[440px]", md: "max-w-[540px]", lg: "max-w-[680px]" };

export function Dialog({ open, onOpenChange, title, description, children, footer, width = "md", onOpenAutoFocus }: DialogProps) {
  // Dialogs are mounted when opened, so Radix doesn't see the control that opened them. Remember it here
  // and give focus back to it when the dialog closes (N-4).
  const opener = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    if (!open) return;
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    return () => {
      // Once React has removed the dialog, which holds the focus.
      const target = opener.current;
      setTimeout(() => target?.focus(), 0);
    };
  }, [open]);

  return (
    <RadixDialog.Root open={open} onOpenChange={onOpenChange}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className="dialog-overlay fixed inset-0 z-40 bg-midnight/45" />
        <RadixDialog.Content
          onOpenAutoFocus={(event) => {
            if (onOpenAutoFocus) return onOpenAutoFocus(event);
            // Start on the first field, not on the close button that comes before it in the page.
            const content = event.currentTarget as HTMLElement;
            const field = content.querySelector<HTMLElement>("input:not([type='hidden']), textarea, select, [role='combobox']");
            if (field) {
              event.preventDefault();
              field.focus();
            }
          }}
          // Our own effect above returns focus to the opener. Radix's later return would send it to the body.
          onCloseAutoFocus={(event) => event.preventDefault()}
          {...(description ? {} : { "aria-describedby": undefined })}
          className={cn(
            "dialog-content fixed top-1/2 left-1/2 z-50 flex max-h-[calc(100vh-48px)] w-[calc(100vw-32px)] -translate-x-1/2 -translate-y-1/2 flex-col rounded-panel bg-panel shadow-float",
            widths[width],
          )}
        >
          <header className="flex items-start justify-between gap-4 px-6 pt-6">
            <div className="min-w-0">
              <RadixDialog.Title className="text-xl leading-tight font-semibold tracking-tight">{title}</RadixDialog.Title>
              {description ? (
                <RadixDialog.Description className="mt-1.5 text-sm leading-normal text-muted">{description}</RadixDialog.Description>
              ) : null}
            </div>
            <RadixDialog.Close
              aria-label="Close"
              className="-mt-1 -mr-2 grid size-9 shrink-0 place-items-center rounded-control text-muted hover:bg-well hover:text-midnight"
            >
              <X size={18} aria-hidden="true" />
            </RadixDialog.Close>
          </header>
          <div className="overflow-y-auto px-6 py-5">{children}</div>
          {footer && <footer className="flex items-center justify-end gap-3 px-6 pt-1 pb-6">{footer}</footer>}
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}
