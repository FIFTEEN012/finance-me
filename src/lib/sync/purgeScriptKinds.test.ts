import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { RETIRED_KINDS } from "./contract";

const SCRIPT = fileURLToPath(new URL("../../../scripts/portfolio-export-purge.mjs", import.meta.url));

/**
 * The purge script keeps its own copy of the portfolio kinds (it is plain
 * Node and must outlive the app code). It is read as text, not imported:
 * importing it would run the CLI.
 */
function scriptPortfolioKinds(): string[] {
  const source = readFileSync(SCRIPT, "utf8");
  const match = /export const PORTFOLIO_KINDS = (\[[^\]]*\]);/.exec(source);
  if (!match) throw new Error("PORTFOLIO_KINDS not found in the purge script");
  return JSON.parse(match[1]) as string[];
}

describe("portfolio export/purge script", () => {
  it("purges exactly the kinds the server treats as retired", () => {
    expect([...scriptPortfolioKinds()].sort()).toEqual([...RETIRED_KINDS].sort());
  });
});
