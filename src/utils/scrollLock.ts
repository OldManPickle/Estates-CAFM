/**
 * Utility for preventing background window scrolling when modal windows are open.
 * Implements reference-counted locking so nested or sequential modals clean up seamlessly.
 */

let activeModalCount = 0;
let originalBodyOverflow = '';
let originalHtmlOverflow = '';
let originalBodyPaddingRight = '';

export function lockBodyScroll(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  if (activeModalCount === 0) {
    originalBodyOverflow = document.body.style.overflow;
    originalHtmlOverflow = document.documentElement.style.overflow;
    originalBodyPaddingRight = document.body.style.paddingRight;

    // Calculate scrollbar width to prevent horizontal layout shifting
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = `${scrollbarWidth}px`;
    }

    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    document.body.classList.add('modal-open');
  }

  activeModalCount++;
}

export function unlockBodyScroll(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  activeModalCount = Math.max(0, activeModalCount - 1);

  if (activeModalCount === 0) {
    document.body.style.overflow = originalBodyOverflow;
    document.documentElement.style.overflow = originalHtmlOverflow;
    document.body.style.paddingRight = originalBodyPaddingRight;
    document.body.classList.remove('modal-open');
  }
}

export function resetBodyScrollLock(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  activeModalCount = 0;
  document.body.style.overflow = originalBodyOverflow;
  document.documentElement.style.overflow = originalHtmlOverflow;
  document.body.style.paddingRight = originalBodyPaddingRight;
  document.body.classList.remove('modal-open');
}
