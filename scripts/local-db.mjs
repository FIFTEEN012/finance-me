#!/usr/bin/env node
// Start, stop or inspect the local PostgreSQL cluster used by development.
//
// The data directory sits outside the project and outside %TEMP%, so the database
// survives reboots and is never synced by OneDrive:
//   Windows: %LOCALAPPDATA%\finance-app\pgdata
//   other:   $XDG_DATA_HOME/finance-app/pgdata (default ~/.local/share/...)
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
const WAIT_SECONDS = "60";
const isWindows = platform() === "win32";

const dataDir =
  process.env.LOCAL_PG_DATA ??
  (isWindows
    ? join(process.env.LOCALAPPDATA ?? homedir(), "finance-app", "pgdata")
    : join(process.env.XDG_DATA_HOME ?? join(homedir(), ".local", "share"), "finance-app", "pgdata"));
const serverLog = join(dataDir, "server.log");
const databaseUrl = `postgresql://finance_local:finance_local_dev_only@127.0.0.1:${PORT}/finance_local`;

/** pg_ctl from PG_BIN, the usual install roots (newest version first), or PATH. */
function pgCtlPath() {
  const exe = isWindows ? "pg_ctl.exe" : "pg_ctl";
  const roots = isWindows
    ? ["C:\\Program Files\\PostgreSQL", "C:\\Program Files (x86)\\PostgreSQL"]
    : ["/usr/lib/postgresql", "/opt/homebrew/opt", "/usr/local/opt"];
  const candidates = [
    ...(process.env.PG_BIN ? [join(process.env.PG_BIN, exe)] : []),
    ...roots.filter(existsSync).flatMap((root) =>
      readdirSync(root)
        .filter((entry) => /^\d/.test(entry))
        .sort((a, b) => Number.parseFloat(b) - Number.parseFloat(a))
        .map((version) => join(root, version, "bin", exe)),
    ),
  ];
  return candidates.find(existsSync) ?? exe;
}

const action = process.argv[2] ?? "start";
const pgCtl = pgCtlPath();
const run = (...args) => spawnSync(pgCtl, ["-D", dataDir, ...args], { stdio: "inherit" });
const running = () => spawnSync(pgCtl, ["-D", dataDir, "status"], { stdio: "ignore" }).status === 0;

if (action === "status") {
  console.log(`data directory: ${dataDir}`);
  console.log(`running: ${running() ? `yes (port ${PORT})` : "no"}`);
  process.exit(0);
}

if (action === "stop") {
  if (!running()) console.log(`PostgreSQL is not running (${dataDir}).`);
  else process.exit(run("stop", "-m", "fast", "-w", "-t", WAIT_SECONDS).status ?? 1);
  process.exit(0);
}

if (action !== "start") {
  console.error(`Unknown action "${action}". Use start, stop or status.`);
  process.exit(1);
}

if (!existsSync(join(dataDir, "PG_VERSION"))) {
  console.error(`No PostgreSQL cluster at ${dataDir}`);
  console.error("Create one with initdb, or set LOCAL_PG_DATA to an existing data directory.");
  process.exit(1);
}

if (!running()) {
  // -w waits for readiness (and for crash recovery after an unclean shutdown).
  const started = run(
    "-o", `-p ${PORT} -c listen_addresses=127.0.0.1`,
    "-l", serverLog,
    "-w", "-t", WAIT_SECONDS,
    "start",
  );
  if (started.status !== 0) {
    console.error(`PostgreSQL did not start. See the log: ${serverLog}`);
    process.exit(started.status || 1);
  }
}

console.log(`PostgreSQL is running on port ${PORT}.`);
console.log(`DATABASE_URL=${databaseUrl}`);
