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
import { appDevicePool, createDevice, type DeviceNetwork, type Item } from "@/test/syncDevices";
import { APP_SYNC_KINDS } from "@/lib/sync/appKinds";
import { readBackupStores, restoreBackup } from "@/lib/sync/backup";
import { SYNC_RESET_PATH } from "@/lib/sync/contract";
import { resetUserData } from "@/lib/sync/reset";
import { defaultCategories } from "@/lib/defaultCategories";
import { clearLocalUserData } from "@/lib/localOwner";
import { PERSISTED_STORE_KEYS } from "@/lib/persistedStores";
import { useCategoryStore } from "@/store/useCategoryStore";
import { useSupplyCategoryStore } from "@/store/useSupplyCategoryStore";
import { useSupplyStore } from "@/store/useSupplyStore";
import { useTransactionStore } from "@/store/useTransactionStore";

/** Supply Categories, the default "ของใช้" Category and the Supply Expense link, across devices. */

const ALICE = "user-alice";
const KEY = "finance-supply-categories";
const START = Date.now() - 10 * 60_000;

const network: DeviceNetwork = {
  route: changesRoute,
  routes: { [SYNC_RESET_PATH]: resetRoute },
  signInAs: (userId) => {
    holder.currentUserId = userId;
  },
};

const STORES = [useCategoryStore, useSupplyCategoryStore, useSupplyStore, useTransactionStore];

const marked = () => useSupplyCategoryStore.getState().markedIds;
const mark = (id: string, on: boolean) => useSupplyCategoryStore.getState().setMarked(id, on);
const namedSupplies = () => useCategoryStore.getState().categories.filter((c) => c.name === "ของใช้").map((c) => c.id);

/** The 14 categories an account had before "ของใช้" became a default. */
const oldDefaults = defaultCategories.filter((c) => c.id !== "cat-expense-10") as unknown as Item[];

/** Puts categories on the server the way a device on the old app did. */
async function existingAccount(categories: Item[]) {
  const old = createDevice(network, ALICE, { kind: "category", items: categories, startAt: START });
  await old.engine.sync();
  return old;
}

describe.skipIf(!integrationDbUrl())("Supply Categories across devices", () => {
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
    pool = appDevicePool(network, STORES, APP_SYNC_KINDS);
  });

  afterEach(() => {
    pool.close();
  });

  afterAll(async () => {
    if (t) await t.close();
  });

  const device = () => pool.create(ALICE, { startAt: START });

  /** A browser that holds no categories of its own yet. */
  function emptyDevice() {
    const d = device();
    d.saved[STORES.indexOf(useCategoryStore)] = { ...useCategoryStore.getInitialState(), categories: [] };
    return d;
  }

  it("marks made on one device follow the user to another, unmarking too", async () => {
    const a = device();
    const b = device();
    pool.use(a);
    await a.engine.sync();
    a.tick(1_000);
    mark("cat-expense-5", true);
    await a.engine.sync();

    pool.use(b);
    await b.engine.sync();
    expect(marked()).toEqual(["cat-expense-10", "cat-expense-5"]);
    b.tick(2_000);
    mark("cat-expense-10", false);
    await b.engine.sync();

    pool.use(a);
    await a.engine.sync();
    expect(marked()).toEqual(["cat-expense-5"]);
  });

  it("Reset forgets the marks on every device and brings back ของใช้", async () => {
    const a = device();
    const b = device();
    pool.use(a);
    await a.engine.sync();
    a.tick(1_000);
    mark("cat-expense-5", true);
    useCategoryStore.getState().deleteCategory("cat-expense-10");
    await a.engine.sync();
    pool.use(b);
    await b.engine.sync();
    expect(namedSupplies()).toEqual([]);

    pool.use(a);
    a.tick(60_000);
    expect(await resetUserData({ fetch: a.fetch, engine: a.engine, clearLocal: clearLocalUserData })).toBe(true);
    expect(marked()).toBeNull();
    expect(namedSupplies()).toEqual(["cat-expense-10"]);

    pool.use(b);
    await b.engine.sync();
    expect(marked()).toBeNull();
    expect(namedSupplies()).toEqual(["cat-expense-10"]);
  });

  it("a backup carries the marks, and restoring it reaches every device", async () => {
    expect(PERSISTED_STORE_KEYS).toContain(KEY);

    const a = device();
    const b = device();
    pool.use(a);
    await a.engine.sync();
    a.tick(1_000);
    mark("cat-expense-5", true);
    await a.engine.sync();
    const backup = readBackupStores(browser, [KEY]);
    a.tick(1_000);
    mark("cat-expense-5", false);
    await a.engine.sync();

    a.tick(1_000);
    await restoreBackup(backup, {
      storage: browser,
      keys: [KEY],
      rehydrate: async () => {
        await useSupplyCategoryStore.persist.rehydrate();
      },
      engine: a.engine,
      adapters: APP_SYNC_KINDS.filter((k) => k.kind === "supply-categories"),
    });
    await a.engine.sync();

    pool.use(b);
    await b.engine.sync();
    expect(marked()).toEqual(["cat-expense-10", "cat-expense-5"]);
  });

  describe('the default "ของใช้" Category', () => {
    it("a new user has it once", async () => {
      const a = device();
      const b = device();
      pool.use(a);
      await a.engine.sync();
      pool.use(b);
      await b.engine.sync();
      expect(namedSupplies()).toEqual(["cat-expense-10"]);
    });

    it("an existing user gets it once, and deleting it does not bring it back", async () => {
      const old = await existingAccount(oldDefaults);

      const a = emptyDevice();
      pool.use(a);
      await a.engine.sync();
      expect(namedSupplies()).toEqual(["cat-expense-10"]);
      await old.engine.sync();
      expect(old.items().map((c) => c.id)).toContain("cat-expense-10");

      a.tick(60_000);
      useCategoryStore.getState().deleteCategory("cat-expense-10");
      await a.engine.sync();
      await a.engine.sync();
      expect(namedSupplies()).toEqual([]);

      // A browser whose store still starts with every default cannot revive it.
      const b = device();
      pool.use(b);
      await b.engine.sync();
      expect(namedSupplies()).toEqual([]);
    });

    it("an existing user with their own ของใช้ gets no second one, even from a fresh browser", async () => {
      await existingAccount([...oldDefaults, { id: "own-supplies", name: "ของใช้", type: "EXPENSE", icon: "X", color: "#000000" }]);

      const fresh = device();
      pool.use(fresh);
      await fresh.engine.sync();
      expect(namedSupplies()).toEqual(["own-supplies"]);
    });
  });

  it("deleting a Supply Expense keeps its Supplies and drops the link on every device", async () => {
    const a = device();
    const b = device();
    pool.use(a);
    const expenseId = useTransactionStore.getState().addTransaction({
      type: "EXPENSE",
      categoryId: "cat-expense-10",
      amount: 89,
      description: "ของใช้",
      date: "2026-12-05",
    });
    useSupplyStore.getState().addItemForExpense(expenseId, { name: "ยาสีฟัน", startDate: "2026-12-05" });
    await a.engine.sync();

    pool.use(b);
    await b.engine.sync();
    expect(useSupplyStore.getState().items).toMatchObject([{ name: "ยาสีฟัน", supplyExpenseId: expenseId }]);
    b.tick(60_000);
    useTransactionStore.getState().deleteTransaction(expenseId);
    await b.engine.sync();

    pool.use(a);
    await a.engine.sync();
    expect(useSupplyStore.getState().items).toMatchObject([{ name: "ยาสีฟัน" }]);
    expect(useSupplyStore.getState().items[0].supplyExpenseId).toBeUndefined();
  });
});
