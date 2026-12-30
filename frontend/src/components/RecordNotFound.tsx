import { SearchX } from "lucide-react";
import { Link } from "react-router";

import { EmptyState } from "@/components/EmptyState";
import { ErrorState } from "@/components/ErrorState";

/** A page for an id that doesn't exist, or the failure to load one. */
export function RecordLoadFailure({ what, error, onRetry }: { what: string; error: { status?: number; message: string }; onRetry: () => void }) {
  if (error.status === 404) {
    return (
      <section className="rounded-panel bg-panel">
        <EmptyState icon={SearchX} title={`That ${what} no longer exists`}>
          It may have been deleted. <Link to="/" className="text-cerulean-text underline">Go to the dashboard</Link>.
        </EmptyState>
      </section>
    );
  }
  return (
    <section className="rounded-panel bg-panel">
      <ErrorState what={`this ${what}`} message={error.message} onRetry={onRetry} />
    </section>
  );
}
