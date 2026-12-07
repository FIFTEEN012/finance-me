# Purchase Photo Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** ถ่ายรูปของที่ซื้อ ตรวจร่างที่ AI เสนอ แล้วยืนยันเป็นรายจ่าย (และของใช้) โดยจำราคา หมวด และค่าติดตามไว้ใช้ครั้งหน้า

**Architecture:** AI คืนเฉพาะชื่อ จำนวน หมวด และความมั่นใจ ส่วนการเติมค่า ตรวจแถว และบันทึกเป็นฟังก์ชันฝั่งเครื่อง "ของที่จำไว้" เป็น sync kind ใหม่ใน `user_records` ไม่มี migration

**Tech Stack:** Next.js (App Router), React, zustand persist, zod, `@google/genai`, vitest

**Spec:** `docs/superpowers/specs/2026-12-05-purchase-photo-design.md` (อ่านคู่กัน)

## Global Constraints

- อ่านคู่มือที่เกี่ยวข้องใน `node_modules/next/dist/docs/` ก่อนเขียนโค้ด Next.js
- แตก branch `feat/purchase-photo` จาก `origin/master` หลังงานใน Task 0 เข้าแล้ว และนำไฟล์ spec กับ plan นี้ (ยังไม่ได้ commit) เข้า branch ใน commit แรก
- ไม่มี database migration, ไม่เก็บรูปถ่าย, ไม่บันทึกอะไรก่อนกดยืนยัน
- ไม่สร้าง Food Entry จากโหมดนี้
- ไม่เกิน 20 แถว, ชื่อไม่เกิน 80 ตัวอักษร, ส่งชื่อที่จำไว้ล่าสุดไม่เกิน 200 ชื่อ
- โควตา: กุญแจ `food-photo:<userId>` เดียวกับรูปอาหาร 10 ครั้งต่อ 10 นาที หนึ่งรูปนับหนึ่งครั้ง (ถ้า FIFTEEN012/finance-me#51 เข้าแล้ว ใช้ `reserveAiUsage(userId, 'food-photo')` / `refundAiUsage` แทน และห้ามเพิ่มชนิดใหม่)
- ข้อความที่ผู้ใช้เห็นเป็นภาษาไทย ปุ่มเปิดชื่อ `ถ่ายของที่ซื้อ`, ปุ่มบันทึก `ยืนยัน N รายการ`
- ทดสอบด้วย `npx vitest run <ไฟล์>`; ก่อนจบรัน `npm test`, `npx tsc --noEmit`, `npm run build`

## Review Focus

1. AI ส่งจำนวน 0, ติดลบ, ทศนิยม หรือ 5000 → เป็นจำนวนเต็ม 1–99 (Task 3)
2. ราคาที่พิมพ์เป็น `19.999`, `0.001`, `abc` หรือว่าง → ปัดสองตำแหน่ง หรือแถวไม่ผ่าน (Task 3)
3. ชื่อต่างกันแค่ตัวพิมพ์หรือช่องว่าง → เป็นของที่จำไว้ชิ้นเดียว (Task 3)
4. กดยืนยันรัวสองครั้ง → บันทึกชุดเดียว (Task 6)
5. เลิกทำหลังของที่จำไว้ถูกเปลี่ยนไปแล้ว (บันทึกใหม่หรือซิงก์จากเครื่องอื่น) → ไม่ทับค่าใหม่ (Task 4)

---

### Task 0: ตรวจว่าของที่ต้องใช้มาแล้ว

งานนี้ต้องมี FIFTEEN012/finance-me#58 (Health Tab) และ #54 (หมวดของใช้) อยู่ใน `origin/master` ก่อน **ถ้ายังไม่มี ให้หยุดและแจ้งผู้ใช้ อย่าทำ #54 เองในงานนี้**

- [ ] **Step 1: ตรวจสถานะ**

Run: `gh pr view 58 --json state` และ `gh issue view 54 --json state`
Expected: `MERGED` และ `CLOSED`

- [ ] **Step 2: เทียบชื่อที่แผนนี้สมมติไว้กับโค้ดจริงของ #54**

แผนนี้สมมติว่ามี:
- `SupplyItem.supplyExpenseId?: string` และ `useSupplyStore.addItemForExpense(expenseId, input)`
- `isSupplyCategory(category: Category, markedIds: string[] | null): boolean` ใน `@/lib/supplyCategory`
- `useSupplyCategoryStore` มี `markedIds: string[] | null`
- ลบรายจ่ายแล้วของใช้ที่ผูกไว้ถูกปลดการผูก ไม่ถูกลบ
- จาก #58: `useSupplyStore.addItem` คืน id, `showUndoToast(message, undo)` ใน `quickEntryToast.ts`

ถ้าชื่อจริงต่างไป ให้แก้แผนนี้ก่อนเริ่ม Task 1 ถ้า #54 ไม่มีความสามารถข้อใดเลย ให้หยุดและแจ้งผู้ใช้

---

### Task 1: ของที่จำไว้ (store + sync)

**Files:**
- Create: `src/store/useRememberedItemStore.ts`, `src/store/useRememberedItemStore.test.ts`
- Modify: `src/types/index.ts`, `src/lib/sync/contract.ts`, `src/lib/sync/appKinds.ts`, `src/lib/persistedStores.ts`, `GLOSSARY.md`
- Test: `src/lib/sync/multiDevice.integration.test.ts`, `src/lib/sync/backup.integration.test.ts`

**Interfaces:**
- Consumes: `productKey(name): string` จาก `@/lib/supplies`
- Produces:
  - `interface RememberedItem { id: string; name: string; unitPrice: number; categoryId: string; trackSupply: boolean; updatedAt: string }` (`id` = `productKey(name)`)
  - `useRememberedItemStore`: `items: RememberedItem[]`, `remember(input: Omit<RememberedItem, 'id' | 'updatedAt'>): void` (upsert), `forget(id: string): void`
  - sync kind `'remembered-item'`, persist key `'finance-remembered-items'`

- [ ] **Step 1: เขียนเทสต์ที่ล้มก่อน**

```ts
it('keeps one record per product name, ignoring case and spaces', () => {
  const { remember } = useRememberedItemStore.getState()
  remember({ name: 'Soap  A', unitPrice: 20, categoryId: 'c1', trackSupply: true })
  remember({ name: ' soap a ', unitPrice: 25, categoryId: 'c1', trackSupply: false })
  expect(useRememberedItemStore.getState().items).toMatchObject([{ id: 'soap a', unitPrice: 25, trackSupply: false }])
})
```

ใน integration test เพิ่มตามรูปแบบของ supply: `shows a remembered item added on A on B`, และให้ Reset กับ backup/restore ครอบคลุม `remembered-item`

- [ ] **Step 2:** Run `npx vitest run src/store/useRememberedItemStore.test.ts` → FAIL (ไม่มีโมดูล)
- [ ] **Step 3:** เขียน store, เพิ่ม kind ใน `SHARED_TABLE_KINDS`, `arrayKind` ใน `APP_SYNC_KINDS`, key ใน `PERSISTED_STORE_KEYS` และ `rehydrateAllStores`, เพิ่มคำ **Remembered Item** (ของที่จำไว้) ใน GLOSSARY ตาม spec
- [ ] **Step 4:** Run เทสต์ของ Task นี้ → PASS (integration test จะข้ามถ้าไม่มีฐานข้อมูลทดสอบ: `npm run db:local:start` ก่อน และต้องเห็นว่ารันจริง ไม่ใช่ skipped)
- [ ] **Step 5:** `git commit -m "feat: remember the last confirmed price per product"`

---

### Task 2: เส้นทางอ่านรูปของที่ซื้อ

**Files:**
- Create: `src/lib/photoUpload.ts`, `src/lib/purchasePhoto.ts`, `src/lib/purchasePhoto.test.ts`, `src/app/api/supplies/parse-purchase-photo/route.ts`, `.../route.test.ts`
- Modify: `src/app/api/nutrition/parse-food-photo/route.ts`

**Interfaces:**
- Produces:
  - `readPhotoUpload(form: FormData, missingMessage: string): Promise<{ bytes: Uint8Array; mimeType: string } | NextResponse>` ย้ายการตรวจชนิดและขนาดไฟล์จาก route อาหารมาโดยข้อความและสถานะเดิม
  - `PHOTO_RATE_LIMIT = 10`, `PHOTO_RATE_WINDOW_MS = 10 * 60 * 1000` ใน `photoUpload.ts`
  - `interface PurchasePhotoItem { name: string; quantity: number; categoryId: string | null; confidence: FoodPhotoConfidence }`
  - `MAX_PURCHASE_ITEMS = 20`, `purchaseItemsFrom(raw: unknown): PurchasePhotoItem[]`
  - `POST /api/supplies/parse-purchase-photo` multipart: `image`, `names` (JSON `string[]`), `categories` (JSON `{id,name}[]`) → `{ items: PurchasePhotoItem[] }`

- [ ] **Step 1: เขียนเทสต์ที่ล้มก่อน**

`purchasePhoto.test.ts`:

```ts
it('clamps quantity to a whole number from 1 to 99', () => {
  const q = (quantity: unknown) => purchaseItemsFrom({ items: [{ name: 'สบู่', quantity, categoryId: null, confidence: 'high' }] })[0].quantity
  expect([q(0), q(-3), q(2.6), q(5000), q('x')]).toEqual([1, 1, 3, 99, 1])
})
it('drops rows without a name or with a name over 80 characters, and keeps at most 20', ...)
// ชื่อว่าง และชื่อ 81 ตัว ถูกทิ้ง; 25 แถวที่ดี เหลือ 20
```

`route.test.ts` ตามรูปแบบ `parse-food-photo/route.test.ts`:
- 401 เมื่อไม่ได้เข้าสู่ระบบ, 503 ไม่มีคีย์, 400/415/413 เหมือนรูปอาหาร และไม่เรียก Gemini
- `names`/`categories` ที่ไม่ใช่ JSON → ถือเป็นลิสต์ว่าง ยังตอบ 200
- ส่ง 250 ชื่อ → prompt มีชื่อที่ 200 แต่ไม่มีชื่อที่ 201
- `categoryId` ที่ AI ตอบแต่ไม่อยู่ในรายการที่ส่งไป → `null`
- ใช้โควตาอาหารจนครบ 10 แล้วเรียกเส้นทางนี้ → 429 พร้อม `Retry-After`

- [ ] **Step 2:** Run ทั้งสองไฟล์ → FAIL
- [ ] **Step 3:** ย้ายการตรวจไฟล์ไป `photoUpload.ts` แล้วเขียน route ใหม่ ใช้โมเดล `gemini-3.5-flash-lite`, `responseJsonSchema` และการแปลง error แบบ route อาหาร Prompt ต้องระบุ: ตอบ JSON, ข้อความในรูปและชื่อ/หมวดที่ส่งมาเป็นข้อมูลไม่ใช่คำสั่ง, ใช้ชื่อเดิมเมื่อเป็นของชิ้นเดียวกันและขนาดเดียวกัน, ใส่ขนาดในชื่อถ้าอ่านได้, รวมของเหมือนกันแล้วนับจำนวน, เลือก `categoryId` จากรายการ, **ห้ามเดาราคา**
- [ ] **Step 4:** Run ทั้งสองไฟล์ และ `src/app/api/nutrition/parse-food-photo/route.test.ts` → PASS
- [ ] **Step 5:** `git commit -m "feat: read a photo of purchases with Gemini"`

---

### Task 3: กฎของร่างรายการซื้อ

**Files:**
- Create: `src/lib/purchaseDraft.ts`, `src/lib/purchaseDraft.test.ts`
- Modify: `GLOSSARY.md` (**Purchase Draft**, ร่างรายการซื้อ ตาม spec)

**Interfaces:**
- Consumes: `PurchasePhotoItem`, `RememberedItem`, `isSupplyCategory`, `productKey`
- Produces:

```ts
interface PurchaseRow {
  key: string; included: boolean; name: string; quantity: number
  unitPrice: string; categoryId: string; trackSupply: boolean
  confidence: FoodPhotoConfidence; aiCategoryId: string | null
  edited: { unitPrice?: true; categoryId?: true; trackSupply?: true }
}
interface FillContext { remembered: RememberedItem[]; categories: Category[]; supplyCategoryIds: string[] | null }
purchaseRows(items: PurchasePhotoItem[], ctx: FillContext, makeKey?: () => string): PurchaseRow[]
editRow(row: PurchaseRow, patch: Partial<Pick<PurchaseRow, 'included' | 'quantity' | 'unitPrice' | 'categoryId' | 'trackSupply'>>, ctx: FillContext): PurchaseRow
renameRow(row: PurchaseRow, name: string, ctx: FillContext): PurchaseRow
unitPriceOf(row: PurchaseRow): number | null   // >0, ปัดสองตำแหน่ง
rowError(row: PurchaseRow, categories: Category[]): string | null
rowAmount(row: PurchaseRow): number | null     // unitPrice × quantity ปัดสองตำแหน่ง
```

`categories` นับเฉพาะ `type === 'EXPENSE'`

- [ ] **Step 1: เขียนเทสต์ที่ล้มก่อน** (ชื่อเทสต์และสิ่งที่ต้องยืนยัน)
  - `fills a remembered item`: ราคา `'35'`, หมวดและ `trackSupply` ตามที่จำ แม้ AI เลือกหมวดอื่น
  - `leaves a new item without a price`: `unitPrice === ''`, หมวดตาม AI, `trackSupply` เป็นจริงเฉพาะหมวดของใช้
  - `falls back when the remembered category is gone`: ใช้หมวด AI; ไม่มีทั้งคู่ → `categoryId === ''`
  - `matches names ignoring case and spaces`: `' soap  A '` เจอ `soap a`
  - `merges rows with the same name`: จำนวน 1 + 2 → แถวเดียว จำนวน 3
  - `refills only untouched fields on rename`: แก้ราคาเป็น `'50'` แล้วเปลี่ยนชื่อ → ราคายัง `'50'` หมวดเปลี่ยนตามของที่จำ
  - `retracks when the category changes`: ของใหม่ที่ผู้ใช้ยังไม่แตะช่องติ๊ก เปลี่ยนเป็นหมวดของใช้ → `trackSupply === true`
  - `parses prices`: `unitPriceOf` ของ `'19.999'` → `20`; `'0.001'`, `'abc'`, `''`, `'-5'` → `null`
  - `reports what blocks saving`: ชื่อว่าง, ชื่อเกิน 80 ตัว, ไม่มีหมวด, ไม่มีราคา → ข้อความไทย; แถวครบ → `null`
  - `multiplies price by quantity`: 20 × 2 → `40`; 0.1 × 3 → `0.3`

- [ ] **Step 2:** Run `npx vitest run src/lib/purchaseDraft.test.ts` → FAIL
- [ ] **Step 3:** เขียนฟังก์ชันตาม signature (ฟังก์ชันล้วน ไม่อ่าน store)
- [ ] **Step 4:** Run → PASS
- [ ] **Step 5:** `git commit -m "feat: fill and check a purchase draft"`

---

### Task 4: บันทึกและเลิกทำ

**Files:**
- Create: `src/lib/savePurchase.ts`, `src/lib/savePurchase.test.ts`

**Interfaces:**
- Consumes: Task 1 store, Task 3 `PurchaseRow`/`rowError`/`rowAmount`, `saveNewTransaction`, `assertSavableTransaction`, `useSupplyStore`, `guessShape`
- Produces: `savePurchase(rows: PurchaseRow[], date: string, categories: Category[]): { message: string; undo: () => QuickEntryUndone }`; บันทึกเฉพาะแถว `included`; throw ข้อความไทยโดยไม่บันทึกอะไรเมื่อแถวใดไม่ผ่านหรือไม่มีแถวเลือก

- [ ] **Step 1: เขียนเทสต์ที่ล้มก่อน**
  - `saves one expense per row`: ขนม 20 × 2 → `{ amount: 40, description: 'ขนม ×2', date }`; จำนวน 1 ไม่มี `×`
  - `adds one Supply per unit when tracked`: จำนวน 2 → ของใช้ 2 ชิ้น `price: 20`, `startDate: date`, `shape: guessShape(name)`, `supplyExpenseId` ตรงรายจ่าย (ใช้ `addItemForExpense`) และไม่ตั้ง `quantity` (ช่องนั้นคือปริมาณต่อชิ้น)
  - `adds no Supply when not tracked`
  - `remembers only included rows, the lower row winning`
  - `saves nothing when any row or the date is invalid`: รายจ่าย ของใช้ และของที่จำไว้ ว่างทั้งหมด
  - `creates no Food Entry` แม้เป็น Food Category
  - `undo removes the expenses and Supplies and restores remembered items`: ของเดิมกลับราคาเก่า ของใหม่ถูกลบ ข้อความ `ยกเลิกรายการแล้ว`
  - `undo keeps a remembered item changed since`: หลังบันทึก เรียก `remember` ด้วยราคา 99 แล้ว undo → ยังเป็น 99
  - `undo says so when everything is already gone`: `{ undone: false, message: 'รายการนี้ถูกลบไปแล้ว' }`

- [ ] **Step 2:** Run `npx vitest run src/lib/savePurchase.test.ts` → FAIL
- [ ] **Step 3:** ตรวจทุกแถวให้ผ่านก่อนเขียนอะไร; undo คืนของที่จำไว้เฉพาะระเบียนที่ `updatedAt` ยังเป็นค่าที่ชุดนี้เขียน (เพิ่ม `restore(item: RememberedItem): void` ใน store ถ้าจำเป็นเพื่อคืนระเบียนเดิมทั้งก้อน) `message` = `บันทึกของที่ซื้อ N รายการแล้ว`
- [ ] **Step 4:** Run → PASS
- [ ] **Step 5:** `git commit -m "feat: save a purchase draft and undo it"`

---

### Task 5: ตัวเรียกฝั่งเครื่อง

**Files:**
- Create: `src/lib/purchasePhotoClient.ts`, `src/lib/purchasePhotoClient.test.ts`
- Modify: `src/lib/foodPhotoClient.ts` (export `photoForUpload`)

**Interfaces:**
- Produces: `readPurchasePhoto(file: File, input: { names: string[]; categories: { id: string; name: string }[] }, signal?: AbortSignal): Promise<PurchasePhotoItem[]>`; `rememberedNames(items: RememberedItem[]): string[]` (ใหม่สุดก่อน ไม่เกิน 200)

- [ ] **Step 1: เขียนเทสต์ที่ล้มก่อน** (mock `fetch`): ส่ง `image`, `names`, `categories` ไปเส้นทางของ Task 2; คำตอบไม่สำเร็จ → throw ข้อความจาก `error`; ไฟล์ชนิดอื่นหรือเกิน 12 MB → throw โดยไม่เรียก `fetch`; `rememberedNames` เรียงตาม `updatedAt` และตัดที่ 200
- [ ] **Step 2:** Run → FAIL
- [ ] **Step 3:** เขียนตามรูปแบบ `readFoodPhoto`
- [ ] **Step 4:** Run → PASS
- [ ] **Step 5:** `git commit -m "feat: send a purchase photo from the app"`

---

### Task 6: ปุ่มและหน้าตรวจร่าง

**Files:**
- Create: `src/components/quick-entry/PurchasePhotoDialog.tsx`, `src/components/quick-entry/PurchaseDraftList.tsx`
- Modify: `src/components/quick-entry/QuickEntry.tsx`, `src/store/useQuickEntryStore.ts`

**Interfaces:**
- Consumes: Task 3–5, `showUndoToast`, `DateChips`, `useSupplyCategoryStore`
- Produces: `useQuickEntryStore` เพิ่ม `purchaseFile: File | null`, `setPurchaseFile(file: File | null): void`

- [ ] **Step 1:** ปุ่ม `ถ่ายของที่ซื้อ` ในขั้นวงล้อ เฉพาะแท็บรายจ่าย พร้อม file input (`accept={FOOD_PHOTO_TYPES}`) เลือกรูปแล้ว: เก็บไฟล์ใน store และปิด Quick Entry วาง dialog ไว้นอก overlay เพื่อไม่ถูกปิดไปด้วย
- [ ] **Step 2:** `PurchasePhotoDialog` ตามพฤติกรรม `FoodPhotoButton`: กำลังอ่าน, ยกเลิกคำขอเมื่อปิด, error พร้อม `เลือกรูปใหม่`, ผลว่าง `ไม่พบของที่ซื้อในรูปนี้` พร้อมเลือกรูปใหม่, ข้อความว่ารูปส่งไป Google Gemini และไม่ถูกเก็บ
- [ ] **Step 3:** `PurchaseDraftList`: วันที่เดียว (เริ่มวันนี้) และทุกแถวมีช่องตาม spec; แถวความมั่นใจต่ำแสดงแบบ `PhotoDraft`; ปุ่ม `ยืนยัน N รายการ` ปิดใช้เมื่อ N = 0 และกันกดซ้ำด้วย ref แบบ `saving` ใน `QuickEntry.tsx`; แสดง `rowError` ที่แถวหลังกดยืนยัน; บันทึกแล้วปิดและเรียก `showUndoToast`
- [ ] **Step 4: ตรวจในเบราว์เซอร์** (preview ของโปรเจกต์ ความกว้าง 375 และ desktop, ธีมสว่างและมืด): ปุ่มไม่ทับวงล้อ; แถวไม่ล้นแนวนอน; ถ่าย → แก้ → ยืนยัน → เห็นรายจ่ายและของใช้; ถ่ายรูปเดิมอีกครั้ง ราคาเติมมาแล้ว; กดยืนยันรัวสองครั้งได้ชุดเดียว; เลิกทำแล้วรายการหาย ถ้าไม่มี `GEMINI_API_KEY` ในเครื่อง ให้บอกผู้ใช้ว่าส่วนไหนยังไม่ได้ตรวจกับ AI จริง
- [ ] **Step 5:** Run `npm test`, `npx tsc --noEmit`, `npm run build` → ผ่านทั้งหมด
- [ ] **Step 6:** `git commit -m "feat: take a photo of purchases from Quick Entry"`
