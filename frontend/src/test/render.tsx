import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, type RenderResult } from "@testing-library/react";
import type { ReactElement } from "react";
import { MemoryRouter } from "react-router";
import { vi } from "vitest";

/** Renders inside the query client and a router, as the app does. */
export function renderWithProviders(ui: ReactElement, route = "/"): RenderResult {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}

export interface ApiCall {
  method: string;
  path: string;
  body: Record<string, unknown> | undefined;
}

/**
 * Replaces fetch with canned answers, keyed by "METHOD /api/path" or "/api/path".
 * A handler may be a function of the request body. Records every call.
 */
export function stubApi(handlers: Record<string, unknown>) {
  const calls: ApiCall[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? "GET";
      const path = url.replace(/\?.*$/, "");
      const body = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : undefined;
      calls.push({ method, path, body });
      const handler = handlers[`${method} ${path}`] ?? handlers[path];
      if (handler === undefined) {
        return new Response(JSON.stringify({ detail: `No canned answer for ${method} ${path}` }), { status: 500 });
      }
      const result = typeof handler === "function" ? (handler as (b: unknown) => unknown)(body) : handler;
      if (result instanceof Response) return result;
      if (result === undefined) return new Response(null, { status: 204 });
      return new Response(JSON.stringify(result), { status: 200, headers: { "Content-Type": "application/json" } });
    }),
  );
  return {
    calls,
    writes: () => calls.filter((c) => c.method !== "GET"),
  };
}
