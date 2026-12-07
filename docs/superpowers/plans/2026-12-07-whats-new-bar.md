# What's New Bar Implementation Plan

**Spec:** docs/superpowers/specs/2026-12-07-whats-new-bar-design.md
**Execution:** native, in this session.

1. `src/lib/updates.ts` (test first): `AppUpdate { id, date, title, items }`, `UPDATES` newest first,
   `hasUnseen(updates, seenId): boolean` (newest id > seenId; null = unseen).
2. `src/store/useSeenUpdateStore.ts`: `seenId: string | null`, `markSeen(id)` (never goes backwards),
   persisted as `finance-seen-update`; `open`/`setOpen` for the list dialog (not persisted).
   Register: `SHARED_TABLE_KINDS`, `settingsKinds.ts`, `appKinds.ts`, `persistedStores.ts`, `localOwner.ts`.
3. `src/components/layout/WhatsNew.tsx`: `WhatsNewBar` (under Topbar) and `WhatsNewDialog`; menu item in `UserMenu`.
4. `AGENTS.md`: one line asking user-visible features to add an entry.
