import React, { useEffect, useRef, useState } from 'react';
import { Compass, MessageSquareText, X } from 'lucide-react';
import type { ActiveAiSpotlight } from '../../services/aiHelpdeskService';

interface AiSpotlightOverlayProps {
  spotlight: ActiveAiSpotlight | null;
  onDismiss: () => void;
  onReopenAssistant?: () => void;
}

interface TrackedRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

function isVisibleElement(el: Element | null): el is HTMLElement {
  if (!(el instanceof HTMLElement)) return false;
  const style = window.getComputedStyle(el);
  if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') {
    return false;
  }
  const rect = el.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

function queryVisibleTarget(selector: string): HTMLElement | null {
  try {
    const matches = document.querySelectorAll(selector);
    for (let i = 0; i < matches.length; i += 1) {
      const candidate = matches[i];
      if (isVisibleElement(candidate)) {
        return candidate;
      }
    }
  } catch {
    return null;
  }
  return null;
}

export const AiSpotlightOverlay: React.FC<AiSpotlightOverlayProps> = ({
  spotlight,
  onDismiss,
  onReopenAssistant,
}) => {
  const [targetRect, setTargetRect] = useState<TrackedRect | null>(null);
  const [notFound, setNotFound] = useState(false);
  const targetElRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!spotlight) {
      targetElRef.current = null;
      setTargetRect(null);
      setNotFound(false);
      return;
    }

    let cancelled = false;
    let pollTimer: number | null = null;
    let settleInterval: number | null = null;
    let attachedEl: HTMLElement | null = null;
    const startedAt = Date.now();

    const syncRect = () => {
      if (cancelled || !targetElRef.current) return;
      if (!document.body.contains(targetElRef.current)) return;
      const r = targetElRef.current.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) return;
      setTargetRect({
        top: r.top,
        left: r.left,
        width: r.width,
        height: r.height,
      });
    };

    const handleTargetClick = () => {
      if (!attachedEl) return;
      const tag = attachedEl.tagName.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') {
        return;
      }
      window.setTimeout(() => {
        if (!cancelled) onDismiss();
      }, 120);
    };

    const handleTargetInput = () => {
      window.setTimeout(() => {
        if (!cancelled) onDismiss();
      }, 250);
    };

    const attachToElement = (el: HTMLElement) => {
      targetElRef.current = el;
      attachedEl = el;
      setNotFound(false);

      el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
      syncRect();

      el.addEventListener('click', handleTargetClick, true);
      el.addEventListener('input', handleTargetInput, true);

      // Re-sync while smooth scrolling settles
      let ticks = 0;
      settleInterval = window.setInterval(() => {
        ticks += 1;
        syncRect();
        if (ticks >= 14 && settleInterval !== null) {
          window.clearInterval(settleInterval);
          settleInterval = null;
        }
      }, 65);
    };

    const pollForTarget = () => {
      if (cancelled) return;
      const elapsed = Date.now() - startedAt;

      const primary = queryVisibleTarget(spotlight.domSelector);
      if (primary) {
        attachToElement(primary);
        return;
      }

      if (elapsed >= 650 && spotlight.fallbackSelector) {
        const fallback = queryVisibleTarget(spotlight.fallbackSelector);
        if (fallback) {
          attachToElement(fallback);
          return;
        }
      }

      if (elapsed >= 2600) {
        setNotFound(true);
        return;
      }

      pollTimer = window.setTimeout(pollForTarget, 85);
    };

    setTargetRect(null);
    setNotFound(false);
    pollForTarget();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onDismiss();
      }
    };

    window.addEventListener('scroll', syncRect, true);
    window.addEventListener('resize', syncRect);
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      cancelled = true;
      if (pollTimer !== null) window.clearTimeout(pollTimer);
      if (settleInterval !== null) window.clearInterval(settleInterval);
      if (attachedEl) {
        attachedEl.removeEventListener('click', handleTargetClick, true);
        attachedEl.removeEventListener('input', handleTargetInput, true);
      }
      window.removeEventListener('scroll', syncRect, true);
      window.removeEventListener('resize', syncRect);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [spotlight, onDismiss]);

  if (!spotlight) return null;

  const padding = 6;
  const viewportWidth = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const viewportHeight = typeof window !== 'undefined' ? window.innerHeight : 800;

  const cardWidth = Math.min(340, viewportWidth - 24);
  const estimatedCardHeight = 168;

  let cardTop = Math.max(16, viewportHeight - estimatedCardHeight - 24);
  let cardLeft = Math.max(12, Math.round((viewportWidth - cardWidth) / 2));

  if (targetRect) {
    const spaceBelow = viewportHeight - (targetRect.top + targetRect.height + padding);
    const spaceAbove = targetRect.top - padding;
    if (spaceBelow >= estimatedCardHeight + 18) {
      cardTop = targetRect.top + targetRect.height + padding + 14;
    } else if (spaceAbove >= estimatedCardHeight + 18) {
      cardTop = targetRect.top - padding - estimatedCardHeight - 14;
    } else {
      cardTop = Math.max(16, Math.min(viewportHeight - estimatedCardHeight - 16, targetRect.top + 16));
    }

    const centeredLeft = targetRect.left + targetRect.width / 2 - cardWidth / 2;
    cardLeft = Math.max(12, Math.min(viewportWidth - cardWidth - 12, centeredLeft));
  }

  return (
    <>
      {targetRect && (
        <div
          aria-hidden="true"
          className="fixed z-[85] pointer-events-none rounded-lg border-2 border-orange-500 shadow-[0_0_0_9999px_rgba(15,23,42,0.42),0_0_0_6px_rgba(234,88,12,0.22)] transition-all duration-200 ease-out"
          style={{
            top: Math.max(2, targetRect.top - padding),
            left: Math.max(2, targetRect.left - padding),
            width: targetRect.width + padding * 2,
            height: targetRect.height + padding * 2,
          }}
        />
      )}

      {(targetRect || notFound) && (
        <div
          role="dialog"
          aria-label={spotlight.calloutTitle}
          className="fixed z-[86] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden transition-all duration-200"
          style={{
            top: cardTop,
            left: cardLeft,
            width: cardWidth,
          }}
        >
          <div className="h-1 w-full bg-orange-600" />
          <div className="p-4 space-y-2.5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <span className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-orange-50 dark:bg-orange-950/70 text-orange-600 dark:text-orange-400 border border-orange-200 dark:border-orange-900/70 shrink-0">
                  <Compass className="w-3.5 h-3.5" />
                </span>
                <h4 className="text-sm font-semibold text-slate-900 dark:text-white leading-snug">
                  {spotlight.calloutTitle}
                </h4>
              </div>
              <button
                type="button"
                onClick={onDismiss}
                aria-label="Dismiss highlight"
                className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {spotlight.calloutInstruction}
            </p>

            <div className="pt-1 flex items-center justify-between gap-2 border-t border-slate-100 dark:border-slate-800">
              <span className="text-[11px] text-slate-400 dark:text-slate-500">
                {targetRect ? 'Click highlighted control or Esc' : 'Press Esc to dismiss'}
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                {onReopenAssistant && (
                  <button
                    type="button"
                    onClick={() => {
                      onDismiss();
                      onReopenAssistant();
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <MessageSquareText className="w-3.5 h-3.5" />
                    <span>Helpdesk</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onDismiss}
                  className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold hover:bg-slate-800 dark:hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  Got it
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
