import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const holder = vi.hoisted(() => ({
  db: undefined as unknown,
  currentUserId: null as string | null,
}));

vi.mock("@/db/client", () => ({
  getDatabase: () => holder.db,
}));

vi.mock("@/lib/server-auth", () => ({
  getCurrentUser: async () =>
    holder.currentUserId
      ? {
          id: holder.currentUserId,
          email: `${holder.currentUserId}@example.test`,
          name: holder.currentUserId,
          emailVerified: false,
          createdAt: new Date(),
          updatedAt: new Date(),
        }
      : null,
}));

import * as changesRoute from "@/app/api/sync/changes/route";
import { createTestDb, insertUser, integrationDbUrl, type TestDb } from "@/test/pgTestDb";
import { createDevice, type DeviceNetwork } from "@/test/syncDevices";
import type { PullResponse, PushResponse, RecordKind } from "@/lib/sync/contract";

const ALICE = "user-alice";

const network: DeviceNetwork = {
  route: changesRoute,
  signInAs: (userId) => {
    holder.currentUserId = userId;
  },
};

/** Record kinds of the removed portfolio, which a device still on the old app keeps sending. */
const PORTFOLIO_KINDS = ["investment-holding", "investment-order", "dividend", "portfolio-snapshot"];

const holding = { id: "h-1", name: "SCB", units: 10, currentPricePerUnit: 120 };
const soap = { id: "11111111-1111-4111-8111-111111111111", name: "สบู่", startDate: "2026-11-01" };

async function pullAll(userId: string): Promise<PullResponse> {
  holder.currentUserId = userId;
  const res = await changesRoute.GET(new Request("http://test/api/sync/changes"));
  return (await res.json()) as PullResponse;
}

describe.skipIf(!integrationDbUrl())("Portfolio records from a device still on the old app", () => {
  let t: TestDb | undefined;

  beforeAll(() => {
    process.env.DATABASE_URL = integrationDbUrl();
  });

  beforeEach(async () => {
    if (t) await t.close();
    t = await createTestDb();
    holder.db = t.db;
    await insertUser(t.db, ALICE);
  });

  afterAll(async () => {
    if (t) await t.close();
  });

  it("are not stored, and the old device's sync status stays synced", async () => {
    const old = createDevice(network, ALICE, { kind: "investment-holding" as RecordKind });
    old.add(holding);
    await old.engine.sync();

    expect(old.engine.getStatus()).toMatchObject({ state: "synced", pending: 0, refused: 0 });

    const other = createDevice(network, ALICE, { kind: "investment-holding" as RecordKind });
    await other.engine.sync();
    expect(other.items()).toEqual([]);
    expect((await pullAll(ALICE)).records).toEqual([]);
  });

  it("are dropped without holding up the other changes sent with them", async () => {
    holder.currentUserId = ALICE;
    const editedAt = "2026-11-30T00:00:00.000Z";
    const res = await changesRoute.POST(
      new Request("http://test/api/sync/changes", {
        method: "POST",
        body: JSON.stringify({
          changes: [
            ...PORTFOLIO_KINDS.map((kind) => ({ kind, id: `${kind}-1`, editedAt, data: { id: `${kind}-1` } })),
            { kind: "investment-holding", id: "h-gone", editedAt, data: null },
            { kind: "supply", id: soap.id, editedAt, data: soap },
          ],
        }),
      }),
    );

    expect(res.status).toBe(200);
    const { results } = (await res.json()) as PushResponse;
    expect(results).toHaveLength(PORTFOLIO_KINDS.length + 2);
    expect(results.every((r) => r.status === "accepted" && !r.current)).toBe(true);

    const { records } = await pullAll(ALICE);
    expect(records.map((r) => [r.kind, r.id])).toEqual([["supply", soap.id]]);
  });
});
