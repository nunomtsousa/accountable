/**
 * Global setup and teardown. Starts the API on a temporary database and Vite, both on their own
 * ports, so the specs never touch real data or clash with a running app. A small control server
 * lets a spec restart the API (the persistence spec does).
 */
import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";

import {
  API_ORIGIN,
  API_PORT,
  CONTROL_PORT,
  REAL_DATABASE,
  REPO_ROOT,
  TODAY,
  WEB_ORIGIN,
  WEB_PORT,
} from "./env";

const isWindows = process.platform === "win32";

function chooseDatabase(dir: string): string {
  const requested = process.env.ACCOUNTABLE_E2E_DB;
  const database = requested ? path.resolve(requested) : path.join(dir, "e2e.db");
  if (path.resolve(database) === path.resolve(REAL_DATABASE)) {
    throw new Error(`Refusing to run the end-to-end tests against the real database (${REAL_DATABASE}).`);
  }
  return database;
}

function start(command: string, args: string[], env: NodeJS.ProcessEnv, cwd: string): ChildProcess {
  const child = spawn(command, args, {
    cwd,
    env: { ...process.env, ...env },
    stdio: ["ignore", "pipe", "pipe"],
    detached: !isWindows,
  });
  child.stdout?.on("data", (chunk) => process.env.E2E_VERBOSE && process.stdout.write(chunk));
  child.stderr?.on("data", (chunk) => process.env.E2E_VERBOSE && process.stderr.write(chunk));
  return child;
}

function stop(child: ChildProcess | undefined): Promise<void> {
  return new Promise((resolve) => {
    if (!child || child.exitCode !== null || child.pid === undefined) return resolve();
    child.once("exit", () => resolve());
    if (isWindows) spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"]);
    else process.kill(-child.pid, "SIGTERM");
    setTimeout(() => resolve(), 5000);
  });
}

async function waitFor(url: string, what: string, child?: ChildProcess): Promise<void> {
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    if (child && child.exitCode !== null) throw new Error(`${what} exited early with code ${child.exitCode}. Run with E2E_VERBOSE=1 to see why.`);
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(`${what} did not start within 60 seconds.`);
}

export default async function globalSetup(): Promise<() => Promise<void>> {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "accountable-e2e-"));
  const database = chooseDatabase(dir);

  // Specs that need the database file (to run the seed command) read it from here.
  process.env.E2E_DATABASE_PATH = database;

  const apiEnv = {
    ACCOUNTABLE_DB: database,
    ACCOUNTABLE_ENV: "test",
    ACCOUNTABLE_TODAY: TODAY,
    API_PORT: String(API_PORT),
  };
  const startApi = () =>
    start("uv", ["run", "python", "-m", "uvicorn", "accountable.main:app", "--host", "127.0.0.1", "--port", String(API_PORT)], apiEnv, REPO_ROOT);

  let api = startApi();
  await waitFor(`${API_ORIGIN}/api/health`, "The API", api);

  const viteBin = path.join(REPO_ROOT, "node_modules", "vite", "bin", "vite.js");
  // --bypass-lock: Vite refuses a second dev server for the same project. The tests run their own on their own ports.
  const web = start(
    process.execPath,
    [viteBin, "--bypass-lock"],
    { API_PORT: String(API_PORT), WEB_PORT: String(WEB_PORT), ACCOUNTABLE_VITE_CACHE_DIR: path.join(dir, "vite-cache") },
    path.join(REPO_ROOT, "frontend"),
  );
  await waitFor(`${WEB_ORIGIN}/`, "The web server", web);

  const control = http.createServer(async (request, response) => {
    if (request.method === "POST" && request.url === "/restart-api") {
      await stop(api);
      api = startApi();
      try {
        await waitFor(`${API_ORIGIN}/api/health`, "The API", api);
        response.writeHead(204).end();
      } catch (error) {
        response.writeHead(500).end(String(error));
      }
      return;
    }
    response.writeHead(404).end();
  });
  await new Promise<void>((resolve) => control.listen(CONTROL_PORT, "127.0.0.1", resolve));

  return async () => {
    control.close();
    await stop(web);
    await stop(api);
    fs.rmSync(dir, { recursive: true, force: true });
  };
}
