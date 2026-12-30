import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
export const REAL_DATABASE = path.join(REPO_ROOT, "data", "accountable.db");

// Separate from `npm run dev` (8000 and 5173). Parallel runs set their own, so they don't collide.
export const API_PORT = Number(process.env.E2E_API_PORT ?? 8210);
export const WEB_PORT = Number(process.env.E2E_WEB_PORT ?? 5210);
export const CONTROL_PORT = Number(process.env.E2E_CONTROL_PORT ?? 8290);

export const WEB_ORIGIN = `http://127.0.0.1:${WEB_PORT}`;
export const API_ORIGIN = `http://127.0.0.1:${API_PORT}`;
export const CONTROL_ORIGIN = `http://127.0.0.1:${CONTROL_PORT}`;

/** The date every spec runs on, and the moment the browser's clock is fixed at (10:30 in New York). */
export const TODAY = "2026-12-29";
export const NOW = new Date("2026-12-29T15:30:00Z");
export const TIME_ZONE = "America/New_York";

export const TEMP_DIR_FILE = path.join(os.tmpdir(), "accountable-e2e-dir.txt");
