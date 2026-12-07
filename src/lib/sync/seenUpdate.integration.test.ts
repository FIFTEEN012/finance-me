import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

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
import { appDevicePool, type DeviceNetwork } from "@/test/syncDevices";
import { APP_SYNC_KINDS } from "@/lib/sync/appKinds";
import { useSeenUpdateStore } from "@/store/useSeenUpdateStore";

const ALICE = "user-alice";
const START = Date.now() - 10 * 60_000;

const network: DeviceNetwork = {
  route: changesRoute,
  signInAs: (userId) => {
    holder.currentUserId = userId;
  },
};

describe.skipIf(!integrationDbUrl())("the seen update across devices", () => {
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
    pool = appDevicePool(network, [useSeenUpdateStore], APP_SYNC_KINDS);
  });

  afterEach(() => {
    pool.close();
  });

  afterAll(async () => {
    if (t) await t.close();
  });

  it("dismissing on one device keeps the bar gone on another, even a fresh browser", async () => {
    const a = pool.create(ALICE, { startAt: START });
    pool.use(a);
    await a.engine.sync();
    a.tick(1_000);
    useSeenUpdateStore.getState().markSeen("2026-12-07");
    await a.engine.sync();

    const b = pool.create(ALICE, { startAt: START });
    pool.use(b);
    await b.engine.sync();
    expect(useSeenUpdateStore.getState().seenId).toBe("2026-12-07");

    pool.use(a);
    await a.engine.sync();
    expect(useSeenUpdateStore.getState().seenId).toBe("2026-12-07");
  });
});
