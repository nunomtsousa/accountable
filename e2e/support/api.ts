/** Helpers that set up and read data through the API, so specs don't set it up by clicking. */
import type { APIRequestContext } from "@playwright/test";

import { CONTROL_ORIGIN, WEB_ORIGIN } from "./env";

export async function get<T = unknown>(request: APIRequestContext, path: string): Promise<T> {
  const response = await request.get(`${WEB_ORIGIN}/api${path}`);
  if (!response.ok()) throw new Error(`GET ${path} failed: ${response.status()} ${await response.text()}`);
  return (await response.json()) as T;
}

export async function post<T = unknown>(request: APIRequestContext, path: string, data: unknown = {}): Promise<T> {
  const response = await request.post(`${WEB_ORIGIN}/api${path}`, { data });
  if (!response.ok()) throw new Error(`POST ${path} failed: ${response.status()} ${await response.text()}`);
  return response.status() === 204 ? (undefined as T) : ((await response.json()) as T);
}

/** Restores the sample data. */
export async function resetData(request: APIRequestContext): Promise<void> {
  await post(request, "/test/reset");
}

/** Stops the API process and starts it again on the same database file. */
export async function restartApi(): Promise<void> {
  const response = await fetch(`${CONTROL_ORIGIN}/restart-api`, { method: "POST" });
  if (!response.ok) throw new Error(`Restarting the API failed: ${response.status} ${await response.text()}`);
}
