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
import * as resetRoute from "@/app/api/sync/reset/route";
import { createTestDb, insertUser, integrationDbUrl, type TestDb } from "@/test/pgTestDb";
import { appDevicePool, type DeviceNetwork } from "@/test/syncDevices";
import { APP_SYNC_KINDS } from "@/lib/sync/appKinds";
import { SYNC_RESET_PATH } from "@/lib/sync/contract";
import { resetUserData } from "@/lib/sync/reset";
import { clearLocalUserData } from "@/lib/localOwner";
import { makeWeeklyPlan } from "@/lib/weeklyPlan";
import { useWorkoutPlanStore } from "@/store/useWorkoutPlanStore";
import { useNutritionStore } from "@/store/useNutritionStore";
import type { WeeklyPlanChoices } from "@/types";

const ALICE = "user-alice";
/** Device clocks start a little before the server's clock, so edits made before a Reset are older than it. */
const START = Date.now() - 10 * 60_000;

const network: DeviceNetwork = {
  route: changesRoute,
  routes: { [SYNC_RESET_PATH]: resetRoute },
  signInAs: (userId) => {
    holder.currentUserId = userId;
  },
};

const STORES = [useWorkoutPlanStore, useNutritionStore];

const choices: WeeklyPlanChoices = {
  weekdays: [1, 3, 5],
  minutes: 30,
  equipment: "bodyweight",
  level: "beginner",
  goal: "maintain",
};

const weekly = () => useWorkoutPlanStore.getState().weekly;

describe.skipIf(!integrationDbUrl())("The Weekly Plan across devices", () => {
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

  it("shows a Weekly Plan made on one device on the other, and a replacement replaces it on both", async () => {
    const a = pool.create(ALICE, { startAt: START });
    const b = pool.create(ALICE, { startAt: START });

    pool.use(a);
    a.tick(1_000);
    const first = makeWeeklyPlan(choices, [], "2026-12-07");
    useWorkoutPlanStore.getState().setWeeklyPlan(first);
    await a.engine.sync();

    pool.use(b);
    await b.engine.sync();
    expect(weekly()).toEqual(first);

    b.tick(2_000);
    const second = makeWeeklyPlan({ ...choices, weekdays: [2, 4], goal: "lose" }, [], "2026-12-09");
    useWorkoutPlanStore.getState().setWeeklyPlan(second);
    await b.engine.sync();

    pool.use(a);
    await a.engine.sync();
    expect(weekly()).toEqual(second);
    pool.use(b);
    expect(weekly()).toEqual(second);
  });

  it("marks a day done on every device when its plan is finished on one, linking the Workout Session", async () => {
    const a = pool.create(ALICE, { startAt: START });
    const b = pool.create(ALICE, { startAt: START });

    pool.use(a);
    a.tick(1_000);
    useWorkoutPlanStore.getState().setWeeklyPlan(makeWeeklyPlan(choices, [], "2026-12-07"));
    await a.engine.sync();

    pool.use(b);
    await b.engine.sync();
    b.tick(2_000);
    const store = useWorkoutPlanStore.getState();
    expect(store.openWeeklyDay("2026-12-09")).toBe(true);
    store.startPlan(useWorkoutPlanStore.getState().draft!);
    useWorkoutPlanStore.getState().toggleSet(0, 0);
    useWorkoutPlanStore.getState().finishPlan({ date: "2026-12-09", minutes: 25, kcal: 120 });
    await b.engine.sync();

    pool.use(a);
    await a.engine.sync();
    const [session] = useNutritionStore.getState().exercise;
    expect(session).toBeDefined();
    expect(weekly()?.days.find((d) => d.date === "2026-12-09")?.sessionId).toBe(session.id);
    expect(weekly()?.days.filter((d) => d.sessionId)).toHaveLength(1);
  });

  it("is cleared by Reset on every device", async () => {
    const a = pool.create(ALICE, { startAt: START });
    const b = pool.create(ALICE, { startAt: START });

    pool.use(a);
    useWorkoutPlanStore.getState().setWeeklyPlan(makeWeeklyPlan(choices, [], "2026-12-07"));
    await a.engine.sync();
    pool.use(b);
    await b.engine.sync();
    expect(weekly()).not.toBeNull();

    pool.use(a);
    a.tick(60_000);
    expect(await resetUserData({ fetch: a.fetch, engine: a.engine, clearLocal: clearLocalUserData })).toBe(true);
    expect(weekly()).toBeNull();

    pool.use(b);
    await b.engine.sync();
    expect(weekly()).toBeNull();
  });
});
