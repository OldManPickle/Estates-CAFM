import React, { useEffect, useId, useRef } from 'react';
import { Maximize2, Minimize2, X } from 'lucide-react';
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock';

export type SlideOverDrawerSize =
  | 'sm'
  | 'md'
  | 'lg'
  | 'xl'
  | '2xl'
  | '3xl'
  | '4xl'
  | 'full';

const SIZE_CLASS_MAP: Record<SlideOverDrawerSize, string> = {
  sm: 'sm:w-[440px] max-w-full',
  md: 'max-w-md',
  lg: 'max-w-lg',
  xl: 'max-w-xl',
  '2xl': 'max-w-2xl',
  '3xl': 'max-w-3xl',
  '4xl': 'max-w-4xl',
  full: 'max-w-none',
};

/**
 * Tracks active slide-over drawers in open order so nested drawers
 * only dismiss the topmost panel when Escape is pressed.
 */
const openDrawerStack: string[] = [];

function registerOpenDrawer(drawerId: string) {
  if (!openDrawerStack.includes(drawerId)) {
    openDrawerStack.push(drawerId);
  }
}

function unregisterOpenDrawer(drawerId: string) {
  const idx = openDrawerStack.lastIndexOf(drawerId);
  if (idx !== -1) {
    openDrawerStack.splice(idx, 1);
  }
}

function isTopmostDrawer(drawerId: string): boolean {
  return openDrawerStack.length > 0 && openDrawerStack[openDrawerStack.length - 1] === drawerId;
}

export interface SlideOverDrawerProps {
  /** Controls visibility. Defaults to true so callers can either conditionally render or pass isOpen. */
  isOpen?: boolean;
  /** Called when the user closes via backdrop click, Escape key, or header close control. */
  onClose: () => void;
  /** Standard width preset for the right-hand slide-over panel. */
  size?: SlideOverDrawerSize;
  /** Expands the drawer to full viewport width with a smooth transition when supported. */
  isMaximized?: boolean;
  /** Allows closing by clicking the dimmed backdrop. Defaults to true. */
  closeOnBackdropClick?: boolean;
  /** Allows closing by pressing Escape when this drawer is topmost. Defaults to true. */
  closeOnEscape?: boolean;
  /** Locks background page scroll while open. Defaults to true. */
  lockBodyScroll?: boolean;
  /** Stacking layer utility class. Defaults to 'z-50'; pass 'z-[60]' for nested drawers. */
  zIndexClass?: string;
  /** Optional DOM id on the outer backdrop overlay (e.g. for print CSS hooks). */
  id?: string;
  /** Optional DOM id on the slide-over panel container. */
  panelId?: string;
  /** Accessible label for the dialog when ariaLabelledBy is not provided. */
  ariaLabel?: string;
  /** Accessible labelledby ID referencing the drawer heading element. */
  ariaLabelledBy?: string;
  /** Additional classes merged onto the outer backdrop container (e.g. print utilities). */
  backdropClassName?: string;
  /** Additional classes merged onto the slide-over panel surface. */
  panelClassName?: string;
  /** Drawer contents (header, scrollable body, footer, or custom form layout). */
  children: React.ReactNode;
}

/**
 * Universal right-hand slide-over drawer shell shared across all CAFM modules.
 * Provides consistent backdrop dimming, edge-docked surface, slide-in motion,
 * drag-safe backdrop dismissal, topmost Escape handling, and nested scroll locking.
 */
export const SlideOverDrawer: React.FC<SlideOverDrawerProps> = ({
  isOpen = true,
  onClose,
  size = '2xl',
  isMaximized = false,
  closeOnBackdropClick = true,
  closeOnEscape = true,
  lockBodyScroll = true,
  zIndexClass = 'z-50',
  id,
  panelId,
  ariaLabel,
  ariaLabelledBy,
  backdropClassName = '',
  panelClassName = '',
  children,
}) => {
  const instanceId = useId();
  const pointerStartedOnBackdropRef = useRef(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useBodyScrollLock(isOpen && lockBodyScroll);

  useEffect(() => {
    if (!isOpen) return;
    registerOpenDrawer(instanceId);
    return () => {
      unregisterOpenDrawer(instanceId);
    };
  }, [isOpen, instanceId]);

  useEffect(() => {
    if (!isOpen || !closeOnEscape) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && isTopmostDrawer(instanceId)) {
        event.preventDefault();
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, closeOnEscape, instanceId]);

  if (!isOpen) return null;

  const widthClass = isMaximized ? 'max-w-none' : SIZE_CLASS_MAP[size];

  const handleBackdropMouseDown = (event: React.MouseEvent<HTMLDivElement>) => {
    pointerStartedOnBackdropRef.current = event.target === event.currentTarget;
  };

  const handleBackdropClick = (event: React.MouseEvent<HTMLDivElement>) => {
    if (
      closeOnBackdropClick &&
      event.target === event.currentTarget &&
      pointerStartedOnBackdropRef.current
    ) {
      onClose();
    }
    pointerStartedOnBackdropRef.current = false;
  };

  return (
    <div
      id={id}
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      onMouseDown={handleBackdropMouseDown}
      onClick={handleBackdropClick}
      className={`fixed inset-0 ${zIndexClass} flex justify-end bg-slate-950/50 backdrop-blur-[1px] animate-fadeIn overscroll-contain ${backdropClassName}`.trim()}
    >
      <div
        id={panelId}
        onClick={(event) => event.stopPropagation()}
        className={`w-full ${widthClass} h-full bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden animate-drawer-slide-in transition-[max-width] duration-200 ${panelClassName}`.trim()}
      >
        {children}
      </div>
    </div>
  );
};

export interface SlideOverHeaderProps {
  /** Primary drawer heading. */
  title: React.ReactNode;
  /** Optional secondary line rendered beneath the title. */
  subtitle?: React.ReactNode;
  /** Optional quiet unboxed metadata line rendered above the title (e.g. code · building · location). */
  kicker?: React.ReactNode;
  /** Optional leading icon element. */
  icon?: React.ReactNode;
  /** Optional DOM id on the heading element (pair with SlideOverDrawer ariaLabelledBy). */
  titleId?: string;
  /** Optional right-side action buttons rendered before maximize/close controls. */
  actions?: React.ReactNode;
  /** Optional maximize toggle handler. */
  isMaximized?: boolean;
  onToggleMaximize?: () => void;
  /** Close handler for the built-in close button. */
  onClose?: () => void;
  closeDisabled?: boolean;
  closeLabel?: string;
  /** Visual header tone. Defaults to 'solid' (unified dark slate-900 header). */
  tone?: 'subtle' | 'solid' | 'danger';
  className?: string;
}

const HEADER_TONE_CLASSES: Record<NonNullable<SlideOverHeaderProps['tone']>, string> = {
  subtle:
    'bg-slate-50/70 dark:bg-slate-950/60 text-slate-900 dark:text-white border-b border-slate-200 dark:border-slate-800',
  solid:
    'bg-slate-900 dark:bg-slate-950 text-white border-b border-slate-800',
  danger:
    'bg-slate-900 dark:bg-slate-950 text-white border-b border-slate-800',
};

/**
 * Consistent sticky top header for SlideOverDrawer panels.
 */
export const SlideOverHeader: React.FC<SlideOverHeaderProps> = ({
  title,
  subtitle,
  kicker,
  icon,
  titleId,
  actions,
  isMaximized,
  onToggleMaximize,
  onClose,
  closeDisabled = false,
  closeLabel = 'Close panel',
  tone = 'solid',
  className = '',
}) => {
  const isDarkSurface = tone === 'solid' || tone === 'danger';

  const controlButtonClass = isDarkSurface
    ? 'p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-50'
    : 'p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-50';

  return (
    <header
      className={`px-5 py-4 flex items-start justify-between gap-4 shrink-0 ${HEADER_TONE_CLASSES[tone]} ${className}`.trim()}
    >
      <div className="flex items-start gap-3 min-w-0 flex-1">
        {icon && <div className="shrink-0 mt-0.5">{icon}</div>}
        <div className="min-w-0 flex-1">
          {kicker && (
            <div
              className={`flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono ${
                isDarkSurface ? 'text-slate-400' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {kicker}
            </div>
          )}
          <h2
            id={titleId}
            className={`text-base font-bold tracking-tight leading-snug ${
              kicker ? 'mt-0.5' : ''
            } ${isDarkSurface ? 'text-white' : 'text-slate-900 dark:text-white'}`}
          >
            {title}
          </h2>
          {subtitle && (
            <div
              className={`mt-0.5 text-xs ${
                isDarkSurface ? 'text-slate-400' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {subtitle}
            </div>
          )}
        </div>
      </div>

      {(actions || onToggleMaximize || onClose) && (
        <div className="flex items-center gap-1.5 shrink-0">
          {actions}
          {onToggleMaximize && (
            <button
              type="button"
              onClick={onToggleMaximize}
              title={isMaximized ? 'Restore sidebar width' : 'Expand to full width'}
              aria-label={isMaximized ? 'Restore sidebar width' : 'Expand to full width'}
              className={controlButtonClass}
            >
              {isMaximized ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              disabled={closeDisabled}
              aria-label={closeLabel}
              title="Close (Esc)"
              className={controlButtonClass}
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      )}
    </header>
  );
};

export interface SlideOverBodyProps {
  children: React.ReactNode;
  noPadding?: boolean;
  className?: string;
}

/**
 * Scrollable primary content region for SlideOverDrawer panels.
 */
export const SlideOverBody: React.FC<SlideOverBodyProps> = ({
  children,
  noPadding = false,
  className = '',
}) => (
  <div
    className={`flex-1 overflow-y-auto overscroll-contain ${
      noPadding ? '' : 'p-5 sm:p-6'
    } ${className}`.trim()}
  >
    {children}
  </div>
);

export interface SlideOverFooterProps {
  children: React.ReactNode;
  className?: string;
}

/**
 * Sticky bottom action bar for SlideOverDrawer panels.
 */
export const SlideOverFooter: React.FC<SlideOverFooterProps> = ({
  children,
  className = '',
}) => (
  <footer
    className={`px-5 sm:px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 shrink-0 ${className}`.trim()}
  >
    {children}
  </footer>
);
