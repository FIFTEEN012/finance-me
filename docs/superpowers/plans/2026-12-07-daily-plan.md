# Daily Plan (phase 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A `/today` page that says what to eat per meal and what to exercise, and logs a Food Entry with one tap.

**Architecture:** A dish library computed from ingredient values, pure rule functions (target, week picker, day view), one new zustand store synced through the existing engine, and one Gemini route that only returns dish ids, with the rules as fallback. Eaten state and over-eating adjustments are derived at view time, never stored.

**Tech Stack:** Next.js 16 (read `node_modules/next/dist/docs/` first), React 19, TypeScript, zustand persist, zod, `@google/genai` (`gemini-3.5-flash-lite`), vitest.

**Spec:** `docs/superpowers/specs/2026-12-05-daily-plan-design.md`

## Global Constraints

- Minimum intake: male 1500, female 1200. No target or plan below it.
- AI never invents a dish or a number; it answers dish ids only.
- A dish carrying an avoided tag is never shown as a suggestion.
- The page is never empty because AI failed.
- Tags: pork, beef, chicken, seafood, egg, dairy, nut, gluten.
- Library numbers come only from USDA FoodData Central values. Never type a nutrient value from memory.
- Meal shares: breakfast 30%, lunch 40%, dinner 30%. Snack offered when 150 kcal or more remain. No main-meal suggestion under 250 kcal.
- AI quota: `checkRateLimit('meal-plan:<userId>', 5, 24h)`.
- No database migration. No expense creation.
- Notice, always on `/today`: "ตัวเลขเป็นค่าประมาณ ไม่ใช่คำแนะนำทางการแพทย์ ผู้มีโรคประจำตัว ตั้งครรภ์ หรือให้นมบุตร ควรปรึกษาแพทย์หรือนักกำหนดอาหาร"

## Review Focus

- A stored week holds a dish that is now avoided or deleted: the day view replaces it (Task 4).
- Restrictions leave no dish for a slot: the slot says so; nothing forbidden is filled in (Task 4).
- Small dishes add up below the floor: the picker raises the day, or reports it cannot (Task 4).
- AI answers junk, repeats ids, or omits days: those slots come from the rules (Task 5).
- Reset or account switch leaves plan data in memory: the store is cleared (Task 2).

---

### Task 1: Dish library

**Files:**
- Create: `src/lib/dishes/ingredients.ts`, `src/lib/dishes/recipes.ts`, `src/lib/dishes/library.ts`, `src/lib/dishes/library.test.ts`, `docs/superpowers/specs/2026-12-07-dish-library-review.md`
- Modify: `src/types/index.ts`

**Interfaces:**
- Produces:
  - `DishTag`, `DishSource = 'bought' | 'home'`
  - `Dish { id; name; meals: MealType[]; source: DishSource; kcal; proteinG; carbsG; fatG; tags: DishTag[]; ingredients?: { name: string; grams: number }[] }`
  - `Ingredient { id; name; fdcId: number; tags: DishTag[]; per100g: { kcal; proteinG; carbsG; fatG } }`
  - `Recipe { id; name; meals; source; items: [ingredientId: string, grams: number][] }`
  - `LIBRARY: Dish[]` (nutrition summed from recipes, tags = union of ingredient tags)

- [ ] **Step 1:** Download USDA SR Legacy CSV (`fdc.nal.usda.gov/download-datasets`, 6.7 MB zipped) into its own new folder in the scratchpad. Needs the user's yes. Extract `food.csv` and `food_nutrient.csv`; read energy (nutrient 1008), protein (1003), carbohydrate (1005), fat (1004) per 100 g for each ingredient used.
- [ ] **Step 2:** Write `library.test.ts`:
  - `LIBRARY.length >= 60`, ids unique
  - each dish: `meals.length > 0`, `kcal > 0`, every recipe ingredient exists with `fdcId > 0`
  - `Math.abs(4*proteinG + 4*carbsG + 9*fatG - kcal) / kcal <= 0.2`
  - each of breakfast/lunch/dinner has at least 5 `bought` and 5 `home`; at least 8 snacks
  - main-meal dishes have `kcal >= 250`
  - a recipe using oyster sauce carries `seafood`; one using soy sauce carries `gluten`
- [ ] **Step 3:** Run `npx vitest run src/lib/dishes` — FAIL (module not found).
- [ ] **Step 4:** Write ingredients (values copied from the CSV by script), recipes and `library.ts`. Include sauces and cooking oil in every recipe that uses them. Drop a dish whose main ingredient has no close USDA match.
- [ ] **Step 5:** Run the test — PASS. Generate the review table (name, source, meals, kcal, P/C/F, tags, grams per ingredient).
- [ ] **Step 6:** Commit `feat: add a dish library computed from USDA values`.

### Task 2: Plan data and sync

**Files:**
- Create: `src/store/useDailyPlanStore.ts` (+`.test.ts`), `src/lib/sync/dailyPlan.integration.test.ts`
- Modify: `src/types/index.ts`, `src/lib/sync/contract.ts`, `appKinds.ts`, `settingsKinds.ts`, `src/lib/persistedStores.ts`, `src/lib/localOwner.ts` (+test), `GLOSSARY.md`

**Interfaces:**
- Produces:
  - `MainMeal = 'breakfast' | 'lunch' | 'dinner'`
  - `DailyPlanSettings { avoid: DishTag[]; preference: Record<MainMeal, DishSource | 'any'> }`
  - `WeekMenu { startDate: string; source: 'ai' | 'rules'; days: { date: string; meals: Partial<Record<MealType, string>> }[]; createdAt: string }`
  - `FoodEntry.dishId?: string`, added to `FoodInput`
  - `useDailyPlanStore { dishes: Dish[]; settings; menu: WeekMenu | null; addDish(input: Omit<Dish,'id'>): string; updateDish(id, input); deleteDish(id); setSettings(s); setMenu(m); swapDish(date, meal, dishId) }`, persist key `finance-daily-plan`
  - Sync kinds: `dish` (arrayKind, `dishes`), `daily-plan-settings` and `week-menu` (fieldsKind, `settings` / `menu`)

- [ ] **Step 1:** Tests: default settings are `avoid: []`, every preference `'any'`; `swapDish` changes only that date and meal; `localOwner` empties `dishes`, `settings`, `menu` on account switch; integration: the three kinds and `dishId` reach a second device, and Reset removes them, and a backup restores them (follow `marathonPlan.integration.test.ts`).
- [ ] **Step 2:** Run `npx vitest run src/store/useDailyPlanStore.test.ts src/lib/localOwner.test.ts` — FAIL.
- [ ] **Step 3:** Implement; add GLOSSARY terms **Dish** and **Daily Plan** as worded in the spec.
- [ ] **Step 4:** Run the same command — PASS; `npx tsc --noEmit` clean.
- [ ] **Step 5:** Commit `feat: store and sync dishes, plan settings and the week menu`.

### Task 3: Day target

**Files:**
- Create: `src/lib/dailyTarget.ts` (+`.test.ts`)
- Modify: `src/lib/fitness.ts` (export `MIN_INTAKE`)

**Interfaces:**
- Produces: `dailyTarget(profile: HealthProfile, calorieGoal: number, exercise: ExerciseEntry[], date: string): { base: number; burned: number; total: number; floor: number; protectedReason: 'minor' | 'underweight' | null; suggested: number | null }`

- [ ] **Step 1:** Tests: male goal 1000 → base 1500; female goal 1000 → 1200; `total = base + burnedOn(exercise, date)`; age 17 or BMI 18.4 → base is at least `recommend({...profile, goal: 'maintain'}).calories` with the matching reason; `suggested` is the recommended calories (maintain when protected) if different from `calorieGoal`, else null.
- [ ] **Step 2:** Run `npx vitest run src/lib/dailyTarget.test.ts` — FAIL.
- [ ] **Step 3:** Implement. It never writes `calorieGoal`.
- [ ] **Step 4:** Run — PASS.
- [ ] **Step 5:** Commit `feat: work out the day's calorie target`.

### Task 4: Rules

**Files:**
- Create: `src/lib/mealRules.ts` (+`.test.ts`)

**Interfaces:**
- Consumes: `Dish`, `DailyPlanSettings`, `WeekMenu`
- Produces:
  - `allowedDishes(dishes, avoid): Dish[]`
  - `planWeek(input: { startDate; target: number; floor: number; dishes: Dish[]; settings }): WeekMenu`
  - `alternatives(input: { meal; current: string; target; dishes; settings }): Dish[]` (3 nearest by kcal)
  - `dayView(input: { date; menu: WeekMenu; food: FoodEntry[]; target; floor; dishes; settings }): { slots: { meal: MealType; dish: Dish | null; eaten: FoodEntry[]; adjusted: boolean }[]; eatenKcal: number; overBy: number; belowFloor: boolean }`

- [ ] **Step 1:** Tests:
  - no suggestion carries an avoided tag; preference `home` yields only home dishes
  - each main meal is the dish nearest its share, not the previous day's, none twice in a day
  - target 1500, floor 1500: every day totals >= 1500; with only tiny dishes `belowFloor` is true
  - snack present only when 150 or more remain
  - a stored dish that is now avoided or unknown is replaced by an allowed one
  - no allowed dish for a slot → `dish: null`
  - a meal with any Food Entry that day is eaten and keeps no suggestion
  - after over-eating, uneaten meals get lighter dishes marked `adjusted`, none under 250, none removed; `overBy` reports what is still over
  - removing the over-eaten entry restores the original dishes
- [ ] **Step 2:** Run `npx vitest run src/lib/mealRules.test.ts` — FAIL.
- [ ] **Step 3:** Implement. Deterministic: score `|kcal - share| + 150 * timesUsedThisWeek`, ties by id.
- [ ] **Step 4:** Run — PASS.
- [ ] **Step 5:** Commit `feat: pick and adjust meals by rules`.

### Task 5: AI picks the week

**Files:**
- Create: `src/lib/mealPlanAi.ts` (+test), `src/app/api/nutrition/meal-plan/route.ts` (+test), `src/lib/mealPlanClient.ts` (+test)

**Interfaces:**
- Consumes: `planWeek`, `allowedDishes`
- Produces:
  - request schema `{ startDate; target; floor; preference; dishes: Pick<Dish,'id'|'name'|'meals'|'source'|'kcal'>[] (max 300); recent: string[] (max 60, last 14 days) }`
  - `checkMenuAnswer(text: string, request): WeekMenu`
  - `requestWeekMenu(input: { startDate; target; floor; dishes; settings; food }): Promise<{ menu: WeekMenu; notice: string | null }>`

- [ ] **Step 1:** Tests (follow `coach-plan/route.test.ts`): 401 signed out; 400 bad body; 429 on the sixth call; unknown id, wrong-meal id and wrong-source id replaced by rules; junk answer → full rules week with `source: 'rules'`; a day outside floor..target×1.15 replaced by rules; client sends only allowed dishes; client returns a rules week with a notice on offline, 429 and 5xx; the request carries no profile fields.
- [ ] **Step 2:** Run `npx vitest run src/lib/mealPlan src/app/api/nutrition/meal-plan` — FAIL.
- [ ] **Step 3:** Implement, following `coach-plan/route.ts`.
- [ ] **Step 4:** Run — PASS.
- [ ] **Step 5:** Commit `feat: let AI pick the week from the dish library`.

### Task 6: Today page

**Files:**
- Create: `src/app/today/page.tsx`, `src/components/today/MealRow.tsx`, `src/components/today/ExerciseRow.tsx`, `src/lib/todayActions.ts` (+test)
- Modify: `src/components/nutrition/FoodPhotoButton.tsx` (add `defaultMeal?: MealType`)

**Interfaces:**
- Consumes: Tasks 2–5, `withDayStatus`, `openWeeklyDay`
- Produces: `eatDish(date, meal, dish): void`, `undoDish(date, meal): void`, `exerciseToday(weekly, marathon, sessions, today): { weekly: 'todo' | 'done' | null; run: (ScheduleEntry & { status: DayStatus }) | null; hasAnyPlan: boolean }`

- [ ] **Step 1:** Tests: `eatDish` adds one Food Entry with name, kcal, macros, `dishId`, and a second call adds none; `undoDish` deletes only entries with `dishId`; `exerciseToday` covers weekly day, marathon run day, both, rest day, no plan.
- [ ] **Step 2:** Run `npx vitest run src/lib/todayActions.test.ts` — FAIL.
- [ ] **Step 3:** Implement actions, then the page: header target and progress; rows with [กินแล้ว] [เปลี่ยน] [📷]; "ปรับแล้ว" badge; exercise [เริ่ม] (`openWeeklyDay` then `/workouts#plan-editor`; a run links to `/workouts`); "จัดแผน 7 วัน" when no stored day covers today; profile prompt; protected-reason and suggested-target banners; the notice.
- [ ] **Step 4:** Run — PASS; `npx tsc --noEmit` clean.
- [ ] **Step 5:** Commit `feat: add the today page`.

### Task 7: Settings, own dishes, navigation, verification

**Files:**
- Create: `src/components/today/PlanSettingsDialog.tsx`, `src/components/today/DishDialog.tsx`, `src/lib/dishForm.ts` (+test)
- Modify: `src/components/layout/Sidebar.tsx`, `BottomNav.tsx`

**Interfaces:**
- Produces: `dishFromForm(values): { dish: Omit<Dish,'id'> } | { error: string }`

- [ ] **Step 1:** Tests: name and at least one meal required; kcal must be > 0; macros >= 0; blank macros become 0.
- [ ] **Step 2:** Run `npx vitest run src/lib/dishForm.test.ts` — FAIL.
- [ ] **Step 3:** Implement. Settings dialog includes: "ป้ายส่วนประกอบไม่ใช่การรับประกัน โดยเฉพาะอาหารซื้อ ผู้ที่แพ้อาหารต้องตรวจเอง". Nav label "แผนประจำวัน".
- [ ] **Step 4:** Run `npx vitest run` — PASS; `npx tsc --noEmit` clean.
- [ ] **Step 5:** Browser check at 375x812 and 1280x800, light and dark: generate, eat, undo, change, over-eat, avoid a tag, no profile, AI failing.
- [ ] **Step 6:** Commit `feat: plan settings, own dishes and navigation`.

**Before merge:** the user approves the dish review table.
