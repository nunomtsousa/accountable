import { TriangleAlert } from "lucide-react";

import { Button } from "@/components/ui/Button";

interface ErrorStateProps {
  /** What failed to load, for example "deals". */
  what: string;
  message: string;
  onRetry?: () => void;
}

export function ErrorState({ what, message, onRetry }: ErrorStateProps) {
  return (
    <div role="alert" className="grid justify-items-center gap-1 px-6 py-12 text-center">
      <span className="mb-3 grid size-12 place-items-center rounded-full bg-raspberry-tint text-raspberry-text">
        <TriangleAlert size={22} aria-hidden="true" />
      </span>
      <p className="text-base font-semibold">Couldn’t load {what}</p>
      <p className="max-w-md text-muted">{message}</p>
      {onRetry && (
        <Button variant="secondary" className="mt-4" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}
