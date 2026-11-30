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

import { createStore } from "zustand/vanilla";
import * as changesRoute from "@/app/api/sync/changes/route";
import { createTestDb, insertUser, integrationDbUrl, type TestDb } from "@/test/pgTestDb";
import { createAppDevice, type DeviceNetwork } from "@/test/syncDevices";
import { APP_SYNC_KINDS } from "@/lib/sync/appKinds";
import { monthlyExpenseKinds } from "@/lib/sync/monthlyExpenseKinds";
import { useMonthlyExpenseStore } from "@/store/useMonthlyExpenseStore";
import type { MonthlyExpenseLog } from "@/types";

const ALICE = "user-alice";

const network: DeviceNetwork = {
  route: changesRoute,
  signInAs: (userId) => {
    holder.currentUserId = userId;
  },
};

type MonthlyState = { logs: MonthlyExpenseLog[]; trackedCategoryIds: string[] };

/** Another browser of the same user: its own copy of the store, bound by the app's adapters. */
function otherBrowser() {
  const monthly = createStore<MonthlyState>(() => ({ logs: [], trackedCategoryIds: [] }));
  const device = createAppDevice(network, ALICE, monthlyExpenseKinds(monthly));
  return Object.assign(device, { monthly });
}

describe.skipIf(!integrationDbUrl())("Monthly expense logs sync across devices", () => {
  let t: TestDb | undefined;

  beforeAll(() => {
    process.env.DATABASE_URL = integrationDbUrl();
  });

  beforeEach(async () => {
    if (t) await t.close();
    t = await createTestDb();
    holder.db = t.db;
    await insertUser(t.db, ALICE);
    useMonthlyExpenseStore.setState({ logs: [], trackedCategoryIds: [] });
  });

  afterAll(async () => {
    if (t) await t.close();
  });

  it("matches monthly expense logs and tracked categories; untracking removes that category's logs everywhere", async () => {
    const app = createAppDevice(network, ALICE, APP_SYNC_KINDS);
    const other = otherBrowser();
    try {
      const monthly = useMonthlyExpenseStore.getState();
      monthly.trackCategory("cat-electric");
      monthly.trackCategory("cat-water");
      monthly.upsertLog({ categoryId: "cat-electric", year: 2026, month: 10, amount: 1_500 });
      monthly.upsertLog({ categoryId: "cat-water", year: 2026, month: 10, amount: 300 });
      await app.engine.sync();
      await other.engine.sync();

      expect([...other.monthly.getState().trackedCategoryIds].sort()).toEqual(["cat-electric", "cat-water"]);
      expect(other.monthly.getState().logs).toHaveLength(2);

      app.tick(1_000);
      useMonthlyExpenseStore.getState().upsertLog({ categoryId: "cat-electric", year: 2026, month: 10, amount: 1_650 });
      await app.engine.sync();
      await other.engine.sync();
      expect(other.monthly.getState().logs).toContainEqual(
        expect.objectContaining({ categoryId: "cat-electric", month: 10, amount: 1_650 }),
      );

      app.tick(1_000);
      useMonthlyExpenseStore.getState().untrackCategory("cat-electric");
      await app.engine.sync();
      await other.engine.sync();
      expect(other.monthly.getState().trackedCategoryIds).toEqual(["cat-water"]);
      expect(other.monthly.getState().logs).toEqual([
        expect.objectContaining({ categoryId: "cat-water", amount: 300 }),
      ]);

      app.tick(1_000);
      const waterLog = useMonthlyExpenseStore.getState().logs[0];
      useMonthlyExpenseStore.getState().deleteLog(waterLog.id);
      await app.engine.sync();
      await other.engine.sync();
      expect(other.monthly.getState().logs).toEqual([]);
    } finally {
      app.unregister();
      other.unregister();
    }
  });
});
