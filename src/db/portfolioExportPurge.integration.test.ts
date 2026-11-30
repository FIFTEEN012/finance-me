import { execFile } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { createTestDb, insertUser, integrationDbUrl, type TestDb } from "@/test/pgTestDb";

const run = promisify(execFile);
const SCRIPT = path.resolve(process.cwd(), "scripts", "portfolio-export-purge.mjs");

const OWNER = "portfolio-owner";
const OTHER = "test-account";
const PORTFOLIO = ["investment-holding", "investment-order", "dividend", "portfolio-snapshot"];
const EDITED ="2026-10-01T09:00:00.000Z";

type Script = { code: number; stdout: string; stderr: string };

/** Runs the script the way an operator would: a separate node process, the
 * database URL only in the environment. */
async function script(args: string[], env: Record<string, string> = {}): Promise<Script> {
  try {
    const { stdout, stderr } = await run(process.execPath, [SCRIPT, ...args], {
      env: { ...process.env, DATABASE_URL: integrationDbUrl()!, ...env },
    });
    return { code: 0, stdout, stderr };
  } catch (err) {
    const e = err as { code: number; stdout: string; stderr: string };
    return { code: e.code, stdout: e.stdout, stderr: e.stderr };
  }
}

async function addRecord(t: TestDb, owner: string, kind: string, id: string, data: unknown) {
  await t.sql`INSERT INTO user_records (owner_id, kind, id, data, edited_at)
    VALUES (${owner}, ${kind}, ${id}, ${JSON.stringify(data)}::jsonb,${EDITED})`;
}

describe.skipIf(!integrationDbUrl())("portfolio export and purge script", () => {
  let t: TestDb | undefined;
  let outDir: string;

  beforeEach(async () => {
    if (t) await t.close();
    t = await createTestDb();
    await insertUser(t.db, OWNER);
    await insertUser(t.db, OTHER);
    outDir = mkdtempSync(path.join(tmpdir(), "portfolio-export-"));
  });

  afterAll(async () => {
    if (t) await t.close();
    if (outDir) rmSync(outDir, { recursive: true, force: true });
  });

  it("deletes every account's portfolio records and leaves all other data as it was", async () => {
    await addRecord(t!, OWNER, "investment-holding", "h1", { id: "h1" });
    await addRecord(t!, OWNER, "portfolio-snapshot", "2026-10-01", { date: "2026-10-01" });
    await addRecord(t!, OTHER, "investment-order", "o-other", { id: "o-other" });
    await addRecord(t!, OTHER, "dividend", "d-other", { id: "d-other" });
    await addRecord(t!, OWNER, "food-entry", "f1", { id: "f1" });
    await addRecord(t!, OTHER, "settings", "settings", { theme: "dark" });
    await t!.sql`INSERT INTO finance_transactions (id, owner_id, source, source_message_id, transaction_type, amount, description, linked_investment_order_id)
      VALUES ('00000000-0000-4000-8000-000000000001', ${OWNER}, 'app', 'm1', 'TRANSFER', 500, 'Buy SCB', 'o1')`;
    await t!.sql`INSERT INTO finance_categories (id, owner_id, name, type, icon, color, is_food)
      VALUES ('cat-1', ${OWNER}, 'ย้ายเงินไปลงทุน', 'EXPENSE', 'Folder', '#000000', false)`;
    await t!.sql`INSERT INTO finance_goals (id, owner_id, name, target_amount, saved_amount, target_date, icon, color, linked_portfolio)
      VALUES ('goal-1', ${OWNER}, 'Retire', 100000, 2500, '2030-12-31', 'Plane', '#000000', true)`;
    const others = async () => ({
      records: await t!.sql`SELECT * FROM user_records WHERE kind NOT IN ${t!.sql(PORTFOLIO)} ORDER BY owner_id, kind, id`,
      transactions: await t!.sql`SELECT * FROM finance_transactions`,
      categories: await t!.sql`SELECT * FROM finance_categories`,
      goals: await t!.sql`SELECT * FROM finance_goals`,
    });
    const before = await others();

    const result = await script(["--owner", OWNER, "--out", path.join(outDir, "export.json")]);

    expect(result.code).toBe(0);
    const portfolio = await t!.sql`SELECT owner_id, kind, id, data, deleted_at FROM user_records
      WHERE kind IN ${t!.sql(PORTFOLIO)} ORDER BY owner_id, kind, id`;
    expect(portfolio).toHaveLength(4);
    for (const row of portfolio) {
      expect(row.deleted_at).not.toBeNull();
      expect(row.data).toBeNull();
    }
    expect(await others()).toEqual(before);
  });

  it("in a dry run reports how many records it would export and delete, and changes nothing", async () => {
    await addRecord(t!, OWNER, "investment-holding", "h1", { id: "h1" });
    await addRecord(t!, OWNER, "dividend", "d1", { id: "d1" });
    await addRecord(t!, OTHER, "investment-holding", "h-other", { id: "h-other" });
    await addRecord(t!, OWNER, "food-entry", "f1", { id: "f1" });
    const before = await t!.sql`SELECT * FROM user_records ORDER BY owner_id, kind, id`;
    const out = path.join(outDir, "export.json");

    const result = await script(["--owner", OWNER, "--out", out, "--dry-run"]);

    expect(result.code).toBe(0);
    expect(result.stdout).toMatch(/to export: 2\b/);
    expect(result.stdout).toMatch(/to delete: 3\b/);
    expect(existsSync(out)).toBe(false);
    expect(await t!.sql`SELECT * FROM user_records ORDER BY owner_id, kind, id`).toEqual(before);
  });

  it("changes nothing more when run again, and never overwrites an earlier export", async () => {
    await addRecord(t!, OWNER, "investment-holding", "h1", { id: "h1" });
    await addRecord(t!, OTHER, "dividend", "d-other", { id: "d-other" });
    const first = path.join(outDir, "first.json");
    expect((await script(["--owner", OWNER, "--out", first])).code).toBe(0);
    const firstExport = readFileSync(first, "utf8");
    const afterFirst = await t!.sql`SELECT * FROM user_records ORDER BY owner_id, kind, id`;

    const again = await script(["--owner", OWNER, "--out", path.join(outDir, "second.json")]);
    const sameFile = await script(["--owner", OWNER, "--out", first]);

    expect(again.code).toBe(0);
    expect(again.stdout).toMatch(/Deleted: 0\b/);
    expect(sameFile.code).not.toBe(0);
    expect(readFileSync(first, "utf8")).toBe(firstExport);
    expect(await t!.sql`SELECT * FROM user_records ORDER BY owner_id, kind, id`).toEqual(afterFirst);
  });

  it("names the database host it works on but never prints the connection string or password", async () => {
    await addRecord(t!, OWNER, "investment-holding", "h1", { id: "h1" });
    // Trust auth ignores the password, so the URL still connects.
    const password = "pw-s3cret-xyz";
    const url = integrationDbUrl()!.replace("finance_local@", `finance_local:${password}@`);
    const env = { DATABASE_URL: url };

    const runs = [
      await script(["--owner", OWNER, "--out", path.join(outDir, "a.json"), "--dry-run"], env),
      await script(["--owner", OWNER, "--out", path.join(outDir, "a.json")], env),
      await script(["--owner", "nobody@example.test", "--out", path.join(outDir, "b.json")], env),
    ];

    expect(runs[0].stdout).toContain("127.0.0.1");
    expect(runs[2].code).not.toBe(0);
    for (const r of runs) {
      expect(r.stdout + r.stderr).not.toContain(password);
      expect(r.stdout + r.stderr).not.toContain("postgresql://");
    }
  });

  it("refuses a database whose host lacks the required prefix, or an export path inside the project", async () => {
    await addRecord(t!, OWNER, "investment-holding", "h1", { id: "h1" });
    const before = await t!.sql`SELECT * FROM user_records`;
    const out = path.join(outDir, "export.json");

    const wrongHost = await script(["--owner", OWNER, "--out", out, "--require-host-prefix", "ep-soft-wave"]);
    const inProject = await script(["--owner", OWNER, "--out", path.resolve(process.cwd(), "export.json")]);

    expect(wrongHost.code).not.toBe(0);
    expect(inProject.code).not.toBe(0);
    expect(existsSync(out)).toBe(false);
    expect(existsSync(path.resolve(process.cwd(), "export.json"))).toBe(false);
    expect(await t!.sql`SELECT * FROM user_records`).toEqual(before);
  });

  it("exports every portfolio record of the owner and none of another account", async () => {
    await addRecord(t!, OWNER, "investment-holding", "h1", { id: "h1", symbol: "SCB" });
    await addRecord(t!, OWNER, "investment-order", "o1", { id: "o1", side: "BUY" });
    await addRecord(t!, OWNER, "dividend", "d1", { id: "d1", amount: 120 });
    await addRecord(t!, OWNER, "portfolio-snapshot", "2026-10-01", { date: "2026-10-01", value: 9000 });
    await addRecord(t!, OWNER, "food-entry", "f1", { id: "f1" });
    await addRecord(t!, OTHER, "investment-holding", "h-other", { id: "h-other", symbol: "PTT" });
    const out = path.join(outDir, "export.json");

    const result = await script(["--owner", `${OWNER}@example.test`, "--out", out]);

    expect(result.code).toBe(0);
    const file = JSON.parse(readFileSync(out, "utf8"));
    expect(file.ownerId).toBe(OWNER);
    expect(file.records).toEqual({
      "investment-holding": [{ id: "h1", editedAt: EDITED, data: { id: "h1", symbol: "SCB" } }],
      "investment-order": [{ id: "o1", editedAt: EDITED, data: { id: "o1", side: "BUY" } }],
      dividend: [{ id: "d1", editedAt: EDITED, data: { id: "d1", amount: 120 } }],
      "portfolio-snapshot": [
        { id: "2026-10-01", editedAt: EDITED, data: { date: "2026-10-01", value: 9000 } },
      ],
    });
  });
});
