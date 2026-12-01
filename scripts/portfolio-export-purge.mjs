#!/usr/bin/env node
/**
 * One-time: export one account's portfolio records to a JSON file, then
 * tombstone every portfolio record of every account (#43, spec #38).
 * See docs/runbooks/portfolio-export-purge.md.
 */

import { writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import postgres from "postgres";

/** The portfolio kinds in the shared user_records table (ADR-0003). Listed
 * here, not imported, so the script outlives their removal from the app. */
export const PORTFOLIO_KINDS = ["investment-holding", "investment-order", "dividend", "portfolio-snapshot"];

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const USAGE = `Usage: node --env-file=<env file> scripts/portfolio-export-purge.mjs \\
  --owner <email or user id> --out <export.json outside the project> [--dry-run] [--require-host-prefix <prefix>]`;

function parseArgs(argv) {
  const args = { owner: undefined, out: undefined, dryRun: false, requireHostPrefix: undefined };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--owner") args.owner = argv[++i];
    else if (a === "--out") args.out = argv[++i];
    else if (a === "--dry-run") args.dryRun = true;
    else if (a === "--require-host-prefix") args.requireHostPrefix = argv[++i];
    else throw new Error(`Unknown argument: ${a}\n${USAGE}`);
  }
  if (!args.owner) throw new Error(`--owner is required\n${USAGE}`);
  if (!args.out && !args.dryRun) throw new Error(`--out is required\n${USAGE}`);
  if (args.out) {
    args.out = path.resolve(args.out);
    const rel = path.relative(REPO_ROOT, args.out);
    if (!rel.startsWith("..") && !path.isAbsolute(rel)) {
      throw new Error("Refusing to write the export inside the project: choose a path outside it");
    }
  }
  return args;
}

const countAll = (records) => Object.values(records).reduce((n, list) => n + list.length, 0);
const countByKind = (records) => Object.entries(records).map(([k, list]) => `${k} ${list.length}`).join(", ");

async function resolveOwner(sql, owner) {
  const rows = owner.includes("@")
    ? await sql`SELECT id FROM "user" WHERE lower(email) = lower(${owner})`
    : await sql`SELECT id FROM "user" WHERE id = ${owner}`;
  if (rows.length !== 1) throw new Error("Owner not found");
  return rows[0].id;
}

async function exportOwner(sql, ownerId) {
  const rows = await sql`
    SELECT kind, id, data, edited_at FROM user_records
    WHERE owner_id = ${ownerId} AND kind IN ${sql(PORTFOLIO_KINDS)} AND deleted_at IS NULL
    ORDER BY kind, id`;
  const records = Object.fromEntries(PORTFOLIO_KINDS.map((k) => [k, []]));
  for (const row of rows) {
    records[row.kind].push({ id: row.id, editedAt: row.edited_at.toISOString(), data: row.data });
  }
  return { ownerId, exportedAt: new Date().toISOString(), records };
}

/** Tombstones the live portfolio records of every account the way a sync
 * delete or Reset does: data cleared, deleted at the edit time, pull cursor
 * bumped so devices drop them. The edit time never goes backwards, so the
 * tombstone beats the last edit even if a device clock ran ahead. */
async function purgeAll(sql) {
  const rows = await sql`
    UPDATE user_records
    SET data = NULL,
        edited_at = GREATEST(now(), edited_at),
        deleted_at = GREATEST(now(), edited_at),
        updated_at = now()
    WHERE kind IN ${sql(PORTFOLIO_KINDS)} AND deleted_at IS NULL
    RETURNING kind`;
  return rows.length;
}

async function main(argv) {
  const args = parseArgs(argv);
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  const host = databaseHost(url);
  console.log(`Database host: ${host}`);
  if (args.requireHostPrefix !== undefined && !host.startsWith(args.requireHostPrefix)) {
    throw new Error(`Refusing to run: database host does not start with "${args.requireHostPrefix}"`);
  }

  const sql = postgres(url, { max: 1, onnotice: () => {} });
  try {
    // One transaction: whatever is exported is exactly what gets deleted,
    // even if a device syncs meanwhile; a failed write deletes nothing.
    await sql.begin(async (tx) => {
      const ownerId = await resolveOwner(tx, args.owner);
      await tx`LOCK TABLE user_records IN SHARE ROW EXCLUSIVE MODE`;
      const file = await exportOwner(tx, ownerId);
      const [{ live }] = await tx`
        SELECT count(*)::int AS live FROM user_records
        WHERE kind IN ${tx(PORTFOLIO_KINDS)} AND deleted_at IS NULL`;
      console.log(args.dryRun ? "DRY RUN: nothing will be written or deleted." : "Exporting, then deleting.");
      console.log(`Owner's portfolio records to export: ${countAll(file.records)} (${countByKind(file.records)})`);
      console.log(`Portfolio records of all accounts to delete: ${live}`);
      if (args.dryRun) return;

      // "wx": an earlier export (perhaps the only copy) is never overwritten.
      writeFileSync(args.out, JSON.stringify(file, null, 2), { flag: "wx" });
      console.log(`Export written: ${countAll(file.records)} records.`);
      const deleted = await purgeAll(tx);
      console.log(`Deleted: ${deleted} records.`);
    });
  } finally {
    await sql.end({ timeout: 5 });
  }
}

/** The host name only: never the user, password or query string. */
function databaseHost(url) {
  try {
    return new URL(url).hostname;
  } catch {
    throw new Error("DATABASE_URL is not a valid URL");
  }
}

/** Error text with anything from DATABASE_URL that could be secret removed. */
function redact(message) {
  let text = String(message);
  const url = process.env.DATABASE_URL;
  if (url) {
    const secrets = [url];
    try {
      const parsed = new URL(url);
      if (parsed.password) secrets.push(parsed.password, decodeURIComponent(parsed.password));
    } catch {}
    for (const s of secrets) if (s) text = text.split(s).join("***");
  }
  return text.replace(/postgres(ql)?:\/\/\S+/gi, "***");
}

try {
  await main(process.argv.slice(2));
} catch (err) {
  console.error(`Failed: ${redact(err instanceof Error ? err.message : err)}`);
  process.exitCode = 1;
}
