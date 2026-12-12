# ถ่ายสลิป/ใบเสร็จ — design

Approved in chat on 2026-12-07.

**Why:** record money from a transfer slip or receipt without typing it.

**What the user sees**
1. A "ถ่ายสลิป/ใบเสร็จ" button in Quick Entry, on the expense and income tabs.
2. Gemini reads the amount, date, shop or counterparty, and guesses a category.
3. A **Slip Draft** with every field editable. The type starts as the tab it was opened from, because a slip does not say which side the user is.
4. Nothing is saved until the user confirms.

**Rules**
- One photo is one transaction; a receipt uses its total, not its lines.
- Warn, without blocking, when a transaction with the same amount, date and name exists.
- The app does not store the photo and does not record account numbers.
- Photo reads share one rate limit with the other photo features.

**Approaches considered:** send the whole photo to Gemini (chosen: same path as the other photo features, best reading of Thai slips); crop first (extra step for the user); read on the device (poor Thai accuracy, large download).

**Not included:** line items, several slips at once, bank accounts or balances.
