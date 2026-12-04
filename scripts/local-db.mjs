#!/usr/bin/env node
// Starts or stops the local PostgreSQL cluster used by development.
//
// The cluster lives outside the project (and outside %TEMP%), so it survives
// reboots and is never synced by OneDrive:
//   Windows: %LOCALAPPDATA%\finance-app\pgdata
//   macOS:   ~/Library/Application Support/finance-app/pgdata
//   Linux:   $XDG_DATA_HOME/finance-app/pgdata (default ~/.local/share/...)
//
// Overrides: LOCAL_PG_DATA (data directory), LOCAL_PG_PORT (default 55433),
// PG_BIN (directory holding pg_ctl).
//
// Usage: node scripts/local-db.mjs start|stop|status

import { spawnSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { homedir, platform } from "node:os";
import { join } from "node:path";

const PORT = Number(process.env.LOCAL_PG_PORT ?? 55433);
const DEFAULTS = {
  user: "finance_local",
  password: "finance_local_dev_only",
  database: "finance_local",
};

function dataDir() {
  if (process.env.LOCAL_PG_DATA) return process.env.LOCAL_PG_DATA;
  if (platform() === "win32") {
    return join(process.env.LOCALAPPDATA ?? homedir(), "finance-app", "pgdata");
  }
  if (platform() === "darwin") {
    return join(homedir(), "Library", "Application Support", "finance-app", "pgdata");
  }
  return join(
    process.env.XDG_DATA_HOME ?? join(homedir(), ".local", "share"),
    "finance-app",
    "pgdata",
  );
}

/** Finds a PostgreSQL binary in PG_BIN, the usual install roots, or PATH. */
function pgBin(name) {
  const exe = platform() === "win32" ? `${name}.exe` : name;
  const roots =
    platform() === "win32"
      ? ["C:\\Program Files\\PostgreSQL", "C:\\Program Files (x86)\\PostgreSQL"]
      : ["/usr/lib/postgresql", "/opt/homebrew/opt", "/usr/local/opt"];
  const candidates = process.env.PG_BIN
    ? [join(process.env.PG_BIN, exe)]
    : [];
  for (const root of roots) {
    if (!existsSync(root)) continue;
    const versions = readdirSync(root)
      .filter((entry) => /^\d/.test(entry))
      .sort((a, b) => Number.parseFloat(b) - Number.parseFloat(a));
    for (const version of versions) candidates.push(join(root, version, "bin", exe));
  }
  return candidates.find(existsSync) ?? exe; // fall back to PATH
}

function databaseUrl() {
  return (
    `postgresql://${DEFAULTS.user}:${DEFAULTS.password}` +
    `@127.0.0.1:${PORT}/${DEFAULTS.database}`
  );
}

const data = dataDir();
const action = process.argv[2] ?? "start";

if (!existsSync(join(data, "PG_VERSION"))) {
  console.error(`No PostgreSQL cluster at ${data}`);
  console.error("Create one with initdb, or set LOCAL_PG_DATA to an existing data directory.");
  process.exit(1);
}

const pgCtl = pgBin("pg_ctl");
const running = () => spawnSync(pgCtl, ["-D", data, "status"], { stdio: "ignore" }).status === 0;

if (action === "status") {
  console.log(`data directory: ${data}`);
  console.log(`running: ${running() ? `yes (port ${PORT})` : "no"}`);
  process.exit(0);
}

if (action === "stop") {
  if (!running()) {
    console.log(`PostgreSQL is not running (${data}).`);
    process.exit(0);
  }
  const stop = spawnSync(pgCtl, ["-D", data, "stop", "-m", "fast", "-w", "-t", "60"], {
    stdio: "inherit",
  });
  process.exit(stop.status ?? 1);
}

if (action !== "start") {
  console.error(`Unknown action "${action}". Use start, stop or status.`);
  process.exit(1);
}

if (running()) {
  console.log(`PostgreSQL is already running on port ${PORT}.`);
  console.log(`DATABASE_URL=${databaseUrl()}`);
  process.exit(0);
}

const start = spawnSync(
  pgCtl,
  [
    "-D", data,
    "-o", `-p ${PORT} -c listen_addresses=127.0.0.1`,
    "-l", join(data, "server.log"),
    "-w", "-t", "60",
    "start",
  ],
  { stdio: "inherit" },
);

if (start.status !== 0 || !running()) {
  console.error(`PostgreSQL did not start. See the log: ${join(data, "server.log")}`);
  process.exit(start.status || 1);
}

console.log(`PostgreSQL is running on port ${PORT}.`);
console.log(`DATABASE_URL=${databaseUrl()}`);
