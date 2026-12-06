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
import { useCharacterStore } from "@/store/useCharacterStore";

const ALICE = "user-alice";
const KEY = "finance-character";
const START = Date.now() - 10 * 60_000;

const network: DeviceNetwork = {
  route: changesRoute,
  routes: { [SYNC_RESET_PATH]: resetRoute },
  signInAs: (userId) => {
    holder.currentUserId = userId;
  },
};

const character = () => useCharacterStore.getState().character;
const choose = useCharacterStore.getState().choose;

describe.skipIf(!integrationDbUrl())("the Character across devices", () => {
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
    pool = appDevicePool(network, [useCharacterStore], APP_SYNC_KINDS);
  });

  afterEach(() => {
    pool.close();
  });

  afterAll(async () => {
    if (t) await t.close();
  });

  const device = () => pool.create(ALICE, { startAt: START });

  it("follows the user to another device, and a fresh browser cannot overwrite it", async () => {
    const a = device();
    const b = device();
    pool.use(a);
    a.tick(1_000);
    choose("hair", "pony");
    choose("skin", 2);
    await a.engine.sync();

    pool.use(b);
    await b.engine.sync();
    expect(character()).toEqual({ hair: "pony", skin: 2 });
    b.tick(2_000);
    choose("hat", "cap");
    await b.engine.sync();

    pool.use(a);
    await a.engine.sync();
    expect(character()).toEqual({ hair: "pony", skin: 2, hat: "cap" });
  });

  it("keeps the highest Level reached on every device, and Reset starts it over", async () => {
    const a = device();
    const b = device();
    pool.use(a);
    a.tick(1_000);
    useCharacterStore.getState().reachLevel(5);
    await a.engine.sync();

    pool.use(b);
    await b.engine.sync();
    expect(character()).toEqual({ highestLevel: 5 });
    b.tick(2_000);
    choose("hat", "crown");
    await b.engine.sync();

    pool.use(a);
    await a.engine.sync();
    expect(character()).toEqual({ highestLevel: 5, hat: "crown" });

    a.tick(60_000);
    expect(await resetUserData({ fetch: a.fetch, engine: a.engine, clearLocal: clearLocalUserData })).toBe(true);
    pool.use(b);
    await b.engine.sync();
    expect(character()).toEqual({});
  });

  it("is forgotten on every device after Reset", async () => {
    const a = device();
    const b = device();
    pool.use(a);
    a.tick(1_000);
    choose("hair", "pony");
    await a.engine.sync();
    pool.use(b);
    await b.engine.sync();

    pool.use(a);
    a.tick(60_000);
    expect(await resetUserData({ fetch: a.fetch, engine: a.engine, clearLocal: clearLocalUserData })).toBe(true);
    expect(character()).toEqual({});

    pool.use(b);
    await b.engine.sync();
    expect(character()).toEqual({});
  });

  it("is carried by a backup, and restoring it reaches every device", async () => {
    expect(PERSISTED_STORE_KEYS).toContain(KEY);

    const a = device();
    const b = device();
    pool.use(a);
    a.tick(1_000);
    choose("hair", "pony");
    await a.engine.sync();
    const backup = readBackupStores(browser, [KEY]);
    a.tick(1_000);
    choose("hair", "short");
    await a.engine.sync();

    a.tick(1_000);
    await restoreBackup(backup, {
      storage: browser,
      keys: [KEY],
      rehydrate: async () => {
        await useCharacterStore.persist.rehydrate();
      },
      engine: a.engine,
      adapters: APP_SYNC_KINDS.filter((k) => k.kind === "character"),
    });
    await a.engine.sync();

    pool.use(b);
    await b.engine.sync();
    expect(character()).toEqual({ hair: "pony" });
  });
});
