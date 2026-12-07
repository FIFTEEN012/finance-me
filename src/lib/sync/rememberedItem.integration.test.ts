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
import { useRememberedItemStore } from "@/store/useRememberedItemStore";

/** Remembered Items across devices. */

const ALICE = "user-alice";
const KEY = "finance-remembered-items";
const START = Date.now() - 10 * 60_000;

const network: DeviceNetwork = {
  route: changesRoute,
  routes: { [SYNC_RESET_PATH]: resetRoute },
  signInAs: (userId) => {
    holder.currentUserId = userId;
  },
};

const items = () => useRememberedItemStore.getState().items;
const remember = () =>
  useRememberedItemStore.getState().remember({ name: "สบู่", unitPrice: 20, categoryId: "c1", trackSupply: true });

describe.skipIf(!integrationDbUrl())("Remembered Items across devices", () => {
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
    pool = appDevicePool(network, [useRememberedItemStore], APP_SYNC_KINDS);
  });

  afterEach(() => {
    pool.close();
  });

  afterAll(async () => {
    if (t) await t.close();
  });

  const device = () => pool.create(ALICE, { startAt: START });

  it("shows an item remembered on A on B", async () => {
    const a = device();
    const b = device();
    pool.use(a);
    remember();
    const added = items();
    await a.engine.sync();

    pool.use(b);
    await b.engine.sync();
    expect(items()).toEqual(added);
  });

  it("Reset removes remembered items on every device", async () => {
    const a = device();
    const b = device();
    pool.use(a);
    remember();
    await a.engine.sync();
    pool.use(b);
    await b.engine.sync();
    expect(items()).toHaveLength(1);

    pool.use(a);
    a.tick(60_000);
    expect(await resetUserData({ fetch: a.fetch, engine: a.engine, clearLocal: clearLocalUserData })).toBe(true);
    expect(items()).toEqual([]);

    pool.use(b);
    await b.engine.sync();
    expect(items()).toEqual([]);
  });

  it("a backup carries remembered items, and restoring it reaches every device", async () => {
    expect(PERSISTED_STORE_KEYS).toContain(KEY);

    const a = device();
    const b = device();
    pool.use(a);
    await a.engine.sync();
    a.tick(1_000);
    remember();
    const backedUp = items();
    await a.engine.sync();
    const backup = readBackupStores(browser, [KEY]);
    a.tick(1_000);
    useRememberedItemStore.getState().forget(backedUp[0].id);
    await a.engine.sync();

    a.tick(1_000);
    await restoreBackup(backup, {
      storage: browser,
      keys: [KEY],
      rehydrate: async () => {
        await useRememberedItemStore.persist.rehydrate();
      },
      engine: a.engine,
      adapters: APP_SYNC_KINDS.filter((k) => k.kind === "remembered-item"),
    });
    await a.engine.sync();

    pool.use(b);
    await b.engine.sync();
    expect(items()).toEqual(backedUp);
  });
});
