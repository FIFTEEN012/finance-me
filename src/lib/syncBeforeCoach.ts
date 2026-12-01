import { getAppSyncEngine } from '@/lib/sync/appEngine'

/** How long the Coach waits for local changes to reach the server before going ahead without them. */
const SYNC_WAIT_MS = 4000

/**
 * Waits for the latest local changes to reach the server so the Coach sees
 * them; gives up quietly after a few seconds. Never throws: the Coach still
 * works from what the server already has.
 */
export async function syncBeforeCoach(): Promise<void> {
  try {
    await Promise.race([getAppSyncEngine().sync(), new Promise((resolve) => setTimeout(resolve, SYNC_WAIT_MS))])
  } catch {
    // Go ahead with what the server has.
  }
}
