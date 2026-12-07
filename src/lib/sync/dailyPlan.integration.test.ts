import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const holder = vi.hoisted(() => ({
  db: undefined as unknown,
  currentUserId: null as string | null,
}));

/** The browser storage the persisted stores write to, so a backup can be read from it. */
const browser = vi.hoisted(() => {
  const data = new Map<string, string>();
  const storage = {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  };
  // zustand's persist reads window.localStorage.
  vi.stubGlobal("window", { localStorage: storage });
  vi.stubGlobal("localStorage", storage);
  return storage;
});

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
import * as resetRoute from "@/app/api/sync/reset/route";
import { createTestDb, insertUser, integrationDbUrl, type TestDb } from "@/test/pgTestDb";
import { appDevicePool, type DeviceNetwork } from "@/test/syncDevices";
import { APP_SYNC_KINDS } from "@/lib/sync/appKinds";
import { readBackupStores, restoreBackup } from "@/lib/sync/backup";
import { SYNC_RESET_PATH } from "@/lib/sync/contract";
import { resetUserData } from "@/lib/sync/reset";
import { clearLocalUserData } from "@/lib/localOwner";
import { PERSISTED_STORE_KEYS } from "@/lib/persistedStores";
import { useDailyPlanStore } from "@/store/useDailyPlanStore";
import { useNutritionStore } from "@/store/useNutritionStore";

/** Dishes, plan settings and the week menu across devices. */

const ALICE = "user-alice";
const KEY = "finance-daily-plan";
const START = Date.now() - 10 * 60_000;

const network: DeviceNetwork = {
  route: changesRoute,
  routes: { [SYNC_RESET_PATH]: resetRoute },
  signInAs: (userId) => {
    holder.currentUserId = userId;
  },
};

const plan = () => {
  const { dishes, settings, menu } = useDailyPlanStore.getState();
  return { dishes, settings, menu };
};

const fill = () => {
  const store = useDailyPlanStore.getState();
  store.addDish({ name: "ไข่ตุ๋น", meals: ["breakfast"], source: "home", kcal: 200, proteinG: 12, carbsG: 2, fatG: 14, tags: ["egg"] });
  store.setSettings({ avoid: ["nut"], preference: { breakfast: "home", lunch: "bought", dinner: "any" } });
  store.setMenu({
    startDate: "2026-12-07",
    source: "ai",
    createdAt: "2026-12-07T00:00:00.000Z",
    days: [{ date: "2026-12-07", meals: { breakfast: "dish-jok-pork-egg" } }],
  });
};

describe.skipIf(!integrationDbUrl())("Daily Plan data across devices", () => {
  let t: TestDb | undefined;
  let pool: ReturnType<typeof appDevicePool>;

  beforeAll(() => {
    process.env.DATABASE_URL = integrationDbUrl();
  });

  beforeEach(async () => {
    if (t) await t.close();
    t = await createTestDb();
    holder.db = t.db;
    await insertUser(t.db, ALICE);
    pool = appDevicePool(network, [useDailyPlanStore, useNutritionStore], APP_SYNC_KINDS);
  });

  afterEach(() => {
    pool.close();
  });

  afterAll(async () => {
    if (t) await t.close();
  });

  const device = () => pool.create(ALICE, { startAt: START });

  it("shows dishes, settings, the menu and a Food Entry's dish on another device", async () => {
    const a = device();
    const b = device();
    pool.use(a);
    fill();
    useNutritionStore.getState().addFood({ date: "2026-12-07", meal: "breakfast", name: "โจ๊ก", kcal: 480, dishId: "dish-jok-pork-egg" });
    const sent = plan();
    await a.engine.sync();

    pool.use(b);
    await b.engine.sync();
    expect(plan()).toEqual(sent);
    expect(useNutritionStore.getState().food[0].dishId).toBe("dish-jok-pork-egg");
  });

  it("Reset removes the plan data on every device", async () => {
    const a = device();
    const b = device();
    pool.use(a);
    fill();
    await a.engine.sync();
    pool.use(b);
    await b.engine.sync();

    pool.use(a);
    a.tick(60_000);
    expect(await resetUserData({ fetch: a.fetch, engine: a.engine, clearLocal: clearLocalUserData })).toBe(true);
    expect(plan().menu).toBeNull();

    pool.use(b);
    await b.engine.sync();
    expect(plan().dishes).toEqual([]);
    expect(plan().menu).toBeNull();
    expect(plan().settings.avoid).toEqual([]);
  });

  it("a backup carries the plan data, and restoring it reaches every device", async () => {
    expect(PERSISTED_STORE_KEYS).toContain(KEY);

    const a = device();
    const b = device();
    pool.use(a);
    await a.engine.sync();
    a.tick(1_000);
    fill();
    const backedUp = plan();
    await a.engine.sync();
    const backup = readBackupStores(browser, [KEY]);
    a.tick(1_000);
    useDailyPlanStore.getState().deleteDish(backedUp.dishes[0].id);
    useDailyPlanStore.getState().setMenu(null);
    await a.engine.sync();

    a.tick(1_000);
    await restoreBackup(backup, {
      storage: browser,
      keys: [KEY],
      rehydrate: async () => {
        await useDailyPlanStore.persist.rehydrate();
      },
      engine: a.engine,
      adapters: APP_SYNC_KINDS.filter((k) => ["dish", "daily-plan-settings", "week-menu"].includes(k.kind)),
    });
    await a.engine.sync();

    pool.use(b);
    await b.engine.sync();
    expect(plan()).toEqual(backedUp);
  });
});
