import { usePathname } from 'expo-router';
import { useCallback, useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { clearQueryCache } from '@/api/queryClient';
import { useSession } from '@/features/auth/store';

import { useCounterStore } from '@/features/counter/counterStore';

import { idleLimitMs, isHardLocked, isIdle, isMoneyRoute, normalizeLockAfterSeconds, shouldLock } from './lockPolicy';
import { isLockSuspended, readLastActive, useLockStore } from './lockStore';

const IDLE_CHECK_MS = 10 * 1000;

/**
 * P-14: owns every way the app locks. Mount once in the signed-in layout.
 *  1. Cold start of a restored session: lock if the app was away for the configured time.
 *  2. Foreground after `lockAfterSeconds` in the background.
 *  3. Idle on a money screen for 5 minutes.
 * Also clears the query cache once the app has been locked for 30 minutes.
 *
 * Returns `onTouch`, which the layout attaches to a wrapping View so touches reset the idle clock.
 */
export function useAppLock(): { onTouch: () => void } {
  const lockAfterSeconds = normalizeLockAfterSeconds(useSession((s) => s.limits?.lockAfterSeconds));
  const pathname = usePathname();
  const lockAfterRef = useRef(lockAfterSeconds);
  const pathRef = useRef(pathname);
  const lastTouch = useRef(0);
  useEffect(() => {
    lockAfterRef.current = lockAfterSeconds;
    pathRef.current = pathname;
  }, [lockAfterSeconds, pathname]);
  useEffect(() => {
    lastTouch.current = Date.now();
  }, []);
  const onTouch = useCallback(() => {
    lastTouch.current = Date.now();
  }, []);

  // 1. Cold start: the store starts locked; decide whether it stays locked.
  useEffect(() => {
    if (!useLockStore.getState().locked) return; // fresh sign-in already began the session
    let cancelled = false;
    void (async () => {
      const last = await readLastActive();
      if (cancelled) return;
      const now = Date.now();
      if (shouldLock(last, now, lockAfterRef.current)) {
        useLockStore.getState().lock(last ?? now);
        if (isHardLocked(last, now)) void clearQueryCache();
      } else {
        useLockStore.getState().unlock();
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // 2. Background / foreground.
  useEffect(() => {
    let leftAt: number | null = null;
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') {
        if (leftAt == null && !isLockSuspended() && !useLockStore.getState().locked) {
          leftAt = Date.now();
          useLockStore.getState().stampActive(leftAt);
        }
        return;
      }
      const left = leftAt;
      leftAt = null;
      lastTouch.current = Date.now();
      const store = useLockStore.getState();
      if (store.locked) {
        // Already locked: a long absence makes it a hard lock, so drop cached data.
        if (isHardLocked(store.lockedAt, Date.now())) void clearQueryCache();
        return;
      }
      if (left == null) return;
      const now = Date.now();
      if (shouldLock(left, now, lockAfterRef.current)) store.lock(left);
    });
    return () => sub.remove();
  }, []);

  // 3. Idle on a money screen.
  useEffect(() => {
    const timer = setInterval(() => {
      if (useLockStore.getState().locked || isLockSuspended()) return;
      if (!isMoneyRoute(pathRef.current)) return;
      const counter = useCounterStore.getState().enabled;
      if (!isIdle(lastTouch.current, Date.now(), idleLimitMs(counter))) return;
      // P-15: on a shared till an idle money screen hands the counter back to the picker, not to this person's PIN pad.
      if (counter) void useSession.getState().signOut();
      else useLockStore.getState().lock();
    }, IDLE_CHECK_MS);
    return () => clearInterval(timer);
  }, []);

  return { onTouch };
}
