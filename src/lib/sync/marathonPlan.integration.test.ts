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
import { useMarathonPlanStore, type MarathonPlanInput } from "@/store/useMarathonPlanStore";

/** The user's one Marathon Plan across devices. */

const ALICE = "user-alice";
const KEY = "finance-marathon-plan";
const START = Date.now() - 10 * 60_000;

const network: DeviceNetwork = {
  route: changesRoute,
  routes: { [SYNC_RESET_PATH]: resetRoute },
  signInAs: (userId) => {
    holder.currentUserId = userId;
  },
};

const half: MarathonPlanInput = {
  raceDay: "2027-02-28",
  distance: "half",
  level: "beginner",
  runWeekdays: [2, 4, 0],
  today: "2026-12-07",
};
const tenK: MarathonPlanInput = { ...half, distance: "10k", raceDay: "2027-01-31" };

const plan = () => useMarathonPlanStore.getState().plan;
const create = (input: MarathonPlanInput) => useMarathonPlanStore.getState().createPlan(input, { replace: true });
const remove = () => useMarathonPlanStore.getState().deletePlan();

describe.skipIf(!integrationDbUrl())("Marathon Plan across devices", () => {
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
    pool = appDevicePool(network, [useMarathonPlanStore], APP_SYNC_KINDS);
  });

  afterEach(() => {
    pool.close();
  });

  afterAll(async () => {
    if (t) await t.close();
  });

  const device = () => pool.create(ALICE, { startAt: START });

  it("follows the user to another device, replaced and deleted too", async () => {
    const a = device();
    const b = device();
    pool.use(a);
    await a.engine.sync();
    a.tick(1_000);
    create(half);
    const created = plan();
    await a.engine.sync();

    pool.use(b);
    await b.engine.sync();
    expect(plan()).toEqual(created);
    b.tick(2_000);
    create(tenK);
    await b.engine.sync();

    pool.use(a);
    await a.engine.sync();
    expect(plan()?.distance).toBe("10k");
    a.tick(3_000);
    remove();
    await a.engine.sync();

    pool.use(b);
    await b.engine.sync();
    expect(plan()).toBeNull();
  });

  it("a fresh browser does not wipe the plan", async () => {
    const a = device();
    pool.use(a);
    create(half);
    await a.engine.sync();

    const fresh = device();
    pool.use(fresh);
    fresh.tick(60_000);
    await fresh.engine.sync();
    expect(plan()?.raceDay).toBe("2027-02-28");
  });

  it("Reset removes the plan on every device", async () => {
    const a = device();
    const b = device();
    pool.use(a);
    create(half);
    await a.engine.sync();
    pool.use(b);
    await b.engine.sync();
    expect(plan()).not.toBeNull();

    pool.use(a);
    a.tick(60_000);
    expect(await resetUserData({ fetch: a.fetch, engine: a.engine, clearLocal: clearLocalUserData })).toBe(true);
    expect(plan()).toBeNull();

    pool.use(b);
    await b.engine.sync();
    expect(plan()).toBeNull();
  });

  it("a backup carries the plan, and restoring it reaches every device", async () => {
    expect(PERSISTED_STORE_KEYS).toContain(KEY);

    const a = device();
    const b = device();
    pool.use(a);
    await a.engine.sync();
    a.tick(1_000);
    create(half);
    const backedUp = plan();
    await a.engine.sync();
    const backup = readBackupStores(browser, [KEY]);
    a.tick(1_000);
    remove();
    await a.engine.sync();

    a.tick(1_000);
    await restoreBackup(backup, {
      storage: browser,
      keys: [KEY],
      rehydrate: async () => {
        await useMarathonPlanStore.persist.rehydrate();
      },
      engine: a.engine,
      adapters: APP_SYNC_KINDS.filter((k) => k.kind === "marathon-plan"),
    });
    await a.engine.sync();

    pool.use(b);
    await b.engine.sync();
    expect(plan()).toEqual(backedUp);
  });
});
