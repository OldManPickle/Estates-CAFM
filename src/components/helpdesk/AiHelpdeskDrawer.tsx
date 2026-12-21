import React from 'react';
import { LifeBuoy } from 'lucide-react';
import { HelpdeskChatPanel, type HelpdeskChatController } from './HelpdeskChatPanel';

interface AiHelpdeskDrawerProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  controller: HelpdeskChatController;
}

export const AiHelpdeskDrawer: React.FC<AiHelpdeskDrawerProps> = ({
  isOpen,
  onOpenChange,
  controller,
}) => {
  if (!isOpen) {
    return (
      <button
        id="ai-helpdesk-launcher-btn"
        type="button"
        onClick={() => onOpenChange(true)}
        aria-label="Open Helpdesk"
        className="fixed bottom-16 sm:bottom-14 left-4 sm:left-5 z-[75] inline-flex items-center gap-2.5 h-10 pl-2.5 pr-4 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 border border-slate-700/80 dark:border-slate-300 shadow-lg hover:bg-slate-800 dark:hover:bg-white transition-colors cursor-pointer"
      >
        <span className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-orange-600 text-white shrink-0">
          <LifeBuoy className="w-3.5 h-3.5" />
        </span>
        <span className="text-xs font-semibold tracking-tight">Helpdesk</span>
      </button>
    );
  }

  return (
    <aside
      aria-label="Helpdesk"
      className="fixed bottom-16 sm:bottom-14 left-4 sm:left-5 z-[78] w-[420px] max-w-[calc(100vw-2rem)] h-[min(580px,calc(100vh-8rem))] rounded-xl border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden"
    >
      <HelpdeskChatPanel
        controller={controller}
        variant="drawer"
        onClose={() => onOpenChange(false)}
        autoFocusInput
      />
    </aside>
  );
};
