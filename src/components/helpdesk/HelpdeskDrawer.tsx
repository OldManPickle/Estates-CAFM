import React, { useEffect } from 'react';
import {
  BookOpen,
  Clock,
  HelpCircle,
  Maximize2,
  MessageSquarePlus,
  MessageSquareText,
  Trash2,
  X,
} from 'lucide-react';
import { HelpdeskActionId } from '../../types/helpdesk';
import { HelpdeskController } from '../../hooks/useHelpdesk';
import { getCategoryById, getViewFriendlyName } from '../../data/helpdeskKnowledgeBase';
import { HelpdeskChatPanel } from './HelpdeskChatPanel';
import { HelpdeskKnowledgeBase } from './HelpdeskKnowledgeBase';

interface HelpdeskDrawerProps {
  helpdesk: HelpdeskController;
  activeView: string;
  onExecuteAction: (actionId: HelpdeskActionId) => void;
  onOpenFullHelpdesk: () => void;
}

function formatShortDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export const HelpdeskDrawer: React.FC<HelpdeskDrawerProps> = ({
  helpdesk,
  activeView,
  onExecuteAction,
  onOpenFullHelpdesk,
}) => {
  // Close on Escape when drawer is open
  useEffect(() => {
    if (!helpdesk.isDrawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        helpdesk.closeDrawer();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [helpdesk]);

  // Hide floating launcher when already on the dedicated full Helpdesk tab
  const showLauncher = activeView !== 'helpdesk' && !helpdesk.isDrawerOpen;
  const viewLabel = getViewFriendlyName(activeView);

  return (
    <>
      {/* Floating Helpdesk Launcher Button */}
      {showLauncher && (
        <button
          id="floating-helpdesk-launcher"
          type="button"
          onClick={() => helpdesk.openDrawer('chat')}
          aria-label="Open AI Helpdesk and Knowledge Base"
          className="no-print fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 h-10 px-4 rounded-full bg-slate-900 dark:bg-white text-white dark:text-slate-950 hover:bg-slate-800 dark:hover:bg-slate-200 border border-slate-700/60 dark:border-slate-300 shadow-lg transition-colors duration-150 cursor-pointer"
        >
          <HelpCircle className="w-4 h-4 text-[#EA580C] dark:text-orange-600 shrink-0" />
          <span className="text-xs font-semibold tracking-tight">AI Helpdesk</span>
        </button>
      )}

      {/* Slide-over Floating Drawer */}
      {helpdesk.isDrawerOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="AI Helpdesk & Knowledge Base"
        >
          {/* Subtle backdrop */}
          <div
            className="fixed inset-0 bg-slate-950/30 dark:bg-slate-950/60 backdrop-blur-[1px]"
            onClick={helpdesk.closeDrawer}
          />

          {/* Drawer surface */}
          <aside className="relative z-10 w-full sm:w-[440px] max-w-full h-full bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col">
            {/* Top Bar */}
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <HelpCircle className="w-4 h-4 text-[#EA580C] dark:text-orange-400 shrink-0" />
                  <h2 className="text-sm font-bold text-slate-950 dark:text-white truncate">
                    AI Helpdesk
                  </h2>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                  Context: {viewLabel}
                </p>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => helpdesk.startNewConversation()}
                  title="New conversation"
                  className="p-1.5 rounded-md text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <MessageSquarePlus className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    helpdesk.closeDrawer();
                    onOpenFullHelpdesk();
                  }}
                  title="Open full Helpdesk workspace"
                  className="p-1.5 rounded-md text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <Maximize2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={helpdesk.closeDrawer}
                  aria-label="Close Helpdesk drawer"
                  className="p-1.5 rounded-md text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Segmented Mode Switcher */}
            <div className="px-3.5 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
              <div className="grid grid-cols-3 gap-1 p-0.5 rounded-lg bg-slate-200/70 dark:bg-slate-800/80 text-xs font-medium">
                <button
                  type="button"
                  onClick={() => helpdesk.setDrawerTab('chat')}
                  className={`flex items-center justify-center gap-1.5 py-1.5 rounded-md transition-colors cursor-pointer ${
                    helpdesk.drawerTab === 'chat'
                      ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-white font-semibold shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  <MessageSquareText className="w-3.5 h-3.5" />
                  <span>Ask AI</span>
                </button>
                <button
                  type="button"
                  onClick={() => helpdesk.setDrawerTab('kb')}
                  className={`flex items-center justify-center gap-1.5 py-1.5 rounded-md transition-colors cursor-pointer ${
                    helpdesk.drawerTab === 'kb'
                      ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-white font-semibold shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>Guides</span>
                </button>
                <button
                  type="button"
                  onClick={() => helpdesk.setDrawerTab('history')}
                  className={`flex items-center justify-center gap-1.5 py-1.5 rounded-md transition-colors cursor-pointer ${
                    helpdesk.drawerTab === 'history'
                      ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-white font-semibold shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span>History</span>
                  {helpdesk.sessions.length > 0 && (
                    <span className="font-mono tabular-nums text-[10px] text-slate-400 dark:text-slate-500">
                      {helpdesk.sessions.length}
                    </span>
                  )}
                </button>
              </div>
            </div>

            {/* Active Panel Body */}
            <div className="flex-1 min-h-0 overflow-hidden">
              {helpdesk.drawerTab === 'chat' && (
                <HelpdeskChatPanel
                  messages={helpdesk.messages}
                  activeView={activeView}
                  draftInput={helpdesk.draftInput}
                  onDraftChange={helpdesk.setDraftInput}
                  onSendMessage={(text) => void helpdesk.sendMessage(text)}
                  onConfirmIntent={(id) => void helpdesk.confirmIntent(id)}
                  onRefineIntent={(id) => void helpdesk.refineIntent(id)}
                  onExecuteAction={onExecuteAction}
                  onOpenArticle={helpdesk.openArticle}
                  onRetry={helpdesk.retryLastMessage}
                  isLoadingMessages={helpdesk.isLoadingMessages}
                  isSending={helpdesk.isSending}
                  error={helpdesk.error}
                  canRetry={helpdesk.canRetry}
                  compact
                />
              )}

              {helpdesk.drawerTab === 'kb' && (
                <HelpdeskKnowledgeBase
                  selectedCategory={helpdesk.selectedCategory}
                  onSelectCategory={helpdesk.setSelectedCategory}
                  selectedArticleId={helpdesk.selectedArticleId}
                  onSelectArticle={helpdesk.setSelectedArticleId}
                  searchQuery={helpdesk.kbSearchQuery}
                  onSearchChange={helpdesk.setKbSearchQuery}
                  onExecuteAction={onExecuteAction}
                  onAskAboutArticle={helpdesk.askAboutArticle}
                  compact
                />
              )}

              {helpdesk.drawerTab === 'history' && (
                <div className="h-full overflow-y-auto p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Saved conversations
                    </span>
                    <button
                      type="button"
                      onClick={() => helpdesk.startNewConversation()}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#EA580C] dark:text-orange-400 hover:underline cursor-pointer"
                    >
                      <MessageSquarePlus className="w-3.5 h-3.5" />
                      <span>New chat</span>
                    </button>
                  </div>

                  {helpdesk.sessions.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 p-6 text-center space-y-1.5">
                      <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        No saved conversations yet
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Ask a question in the AI Helpdesk and your threads will be saved here for
                        your account.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      {helpdesk.sessions.map((session) => {
                        const isSelected = session.id === helpdesk.activeSessionId;
                        const cat = getCategoryById(session.categoryId);
                        return (
                          <div
                            key={session.id}
                            className={`group flex items-center justify-between gap-2 rounded-lg border px-3 py-2.5 transition-colors ${
                              isSelected
                                ? 'border-slate-900 dark:border-slate-400 bg-slate-50 dark:bg-slate-800/70'
                                : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => void helpdesk.selectSession(session.id)}
                              className="flex-1 min-w-0 text-left cursor-pointer"
                            >
                              <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                                {session.title}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mt-0.5">
                                <span className="truncate">{cat?.shortTitle || session.categoryId}</span>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono tabular-nums shrink-0">
                                  {formatShortDate(session.updatedAt)}
                                </span>
                              </div>
                            </button>
                            <button
                              type="button"
                              onClick={() => void helpdesk.removeSession(session.id)}
                              aria-label={`Delete conversation ${session.title}`}
                              className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors cursor-pointer shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          </aside>
        </div>
      )}
    </>
  );
};
