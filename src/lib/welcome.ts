import { tokenStorage } from '@/api/client';

/* Whether this phone has seen the first-open welcome (app/welcome.tsx). Kept on the phone only. */

const KEY = 'ac.welcomed';

export async function hasWelcomed(): Promise<boolean> {
  try {
    return (await tokenStorage.getItem(KEY)) === '1';
  } catch {
    return true; // If storage fails, don't trap the student on the welcome screen.
  }
}

export async function markWelcomed(): Promise<void> {
  try {
    await tokenStorage.setItem(KEY, '1');
  } catch {
    // Worst case, they see the welcome again next time.
  }
}
