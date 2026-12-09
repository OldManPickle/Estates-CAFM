import { useEffect } from 'react';
import { lockBodyScroll, unlockBodyScroll } from '../utils/scrollLock';

/**
 * Hook to lock background window scrolling while a modal or overlay is active.
 * Automatically restores scrolling on modal close or component unmount.
 *
 * @param isLocked Whether background scrolling should be locked
 */
export function useBodyScrollLock(isLocked: boolean): void {
  useEffect(() => {
    if (!isLocked) return;

    lockBodyScroll();
    return () => {
      unlockBodyScroll();
    };
  }, [isLocked]);
}
