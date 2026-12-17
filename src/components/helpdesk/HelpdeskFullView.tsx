import React from 'react';
import {
  BookOpen,
  Clock,
  HelpCircle,
  MessageSquarePlus,
  MessageSquareText,
  Trash2,
} from 'lucide-react';
import { HelpdeskActionId } from '../../types/helpdesk';
import { HelpdeskController } from '../../hooks/useHelpdesk';
import {
  KNOWLEDGE_BASE_ARTICLES,
  KNOWLEDGE_BASE_CATEGORIES,
  getArticlesByCategory,
  getCategoryById,
} from '../../data/helpdeskKnowledgeBase';
import { HelpdeskChatPanel } from './HelpdeskChatPanel';
import { HelpdeskCategoryIcon, HelpdeskKnowledgeBase } from './HelpdeskKnowledgeBase';

interface HelpdeskFullViewProps {
  helpdesk: HelpdeskController;
  activeView: string;
  onExecuteAction: (actionId: HelpdeskActionId) => void;
}

function formatSessionDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
    });
  } catch {
    return '';
  }
}

export const HelpdeskFullView: React.FC<HelpdeskFullViewProps> = ({
  helpdesk,
  activeView,
  onExecuteAction,
}) => {
  const activeSession = helpdesk.sessions.find((s) => s.id === helpdesk.activeSessionId);

  return (
    <div className="max-w-[1440px] mx-auto px-3 sm:px-5 lg:px-8 py-4 sm:py-6">
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden flex flex-col lg:flex-row min-h-[calc(100vh-148px)] lg:h-[calc(100vh-148px)]">
        {/* Left Rail: Categories & Saved Conversations */}
        <aside className="w-full lg:w-[280px] shrink-0 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex flex-col min-h-0">
          {/* Header & Primary Action */}
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex items-center gap-2">
              <HelpCircle className="w-4 h-4 text-[#EA580C] dark:text-orange-400 shrink-0" />
              <div>
                <h2 className="text-sm font-bold text-slate-950 dark:text-white leading-tight">
                  AI Helpdesk &amp; Guides
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Interactive support &amp; Knowledge Base
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => helpdesk.startNewConversation()}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-950 hover:bg-slate-800 dark:hover:bg-slate-200 text-xs font-semibold transition-colors duration-150 cursor-pointer"
            >
              <MessageSquarePlus className="w-3.5 h-3.5" />
              <span>New Conversation</span>
            </button>
          </div>

          {/* Scrollable Rail Sections */}
          <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-5">
            {/* Knowledge Base Categories */}
            <div className="space-y-1">
              <div className="px-2 pb-1 flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Knowledge Base
                </span>
                <span className="text-[10px] font-mono tabular-nums text-slate-400 dark:text-slate-500">
                  {KNOWLEDGE_BASE_ARTICLES.length}
                </span>
              </div>

              <button
                type="button"
                onClick={() => {
                  helpdesk.setSelectedCategory('all');
                  helpdesk.setSelectedArticleId(null);
                  helpdesk.setFullViewMode('kb');
                }}
                className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
                  helpdesk.fullViewMode === 'kb' && helpdesk.selectedCategory === 'all'
                    ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-white font-semibold border border-slate-200 dark:border-slate-700'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-slate-800/60'
                }`}
              >
                <span className="inline-flex items-center gap-2 min-w-0">
                  <BookOpen className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                  <span className="truncate">All Categories</span>
                </span>
                <span className="text-[11px] font-mono tabular-nums text-slate-400 dark:text-slate-500">
                  {KNOWLEDGE_BASE_ARTICLES.length}
                </span>
              </button>

              {KNOWLEDGE_BASE_CATEGORIES.map((cat) => {
                const count = getArticlesByCategory(cat.id).length;
                const isSelected =
                  helpdesk.fullViewMode === 'kb' && helpdesk.selectedCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      helpdesk.setSelectedCategory(cat.id);
                      helpdesk.setSelectedArticleId(null);
                      helpdesk.setFullViewMode('kb');
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-white font-semibold border border-slate-200 dark:border-slate-700'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2 min-w-0">
                      <HelpdeskCategoryIcon
                        iconKey={cat.iconKey}
                        className={`w-3.5 h-3.5 shrink-0 ${
                          isSelected
                            ? 'text-[#EA580C] dark:text-orange-400'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      />
                      <span className="truncate">{cat.title}</span>
                    </span>
                    <span className="text-[11px] font-mono tabular-nums text-slate-400 dark:text-slate-500 shrink-0">
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Saved User Conversations */}
            <div className="space-y-1">
              <div className="px-2 pb-1 flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Saved History
                </span>
                <span className="text-[10px] font-mono tabular-nums text-slate-400 dark:text-slate-500">
                  {helpdesk.sessions.length}
                </span>
              </div>

              {helpdesk.sessions.length === 0 ? (
                <p className="px-2 py-2 text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                  Your saved Helpdesk conversations will appear here automatically.
                </p>
              ) : (
                <div className="space-y-1">
                  {helpdesk.sessions.map((session) => {
                    const isActive =
                      helpdesk.fullViewMode === 'chat' &&
                      helpdesk.activeSessionId === session.id;
                    const cat = getCategoryById(session.categoryId);
                    return (
                      <div
                        key={session.id}
                        className={`group flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-lg transition-colors ${
                          isActive
                            ? 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700'
                            : 'hover:bg-white/70 dark:hover:bg-slate-800/60'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => void helpdesk.selectSession(session.id)}
                          className="flex-1 min-w-0 text-left cursor-pointer"
                        >
                          <div className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
                            {session.title}
                          </div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400 flex items-center gap-1 mt-0.5">
                            <Clock className="w-2.5 h-2.5 shrink-0" />
                            <span className="font-mono tabular-nums">
                              {formatSessionDate(session.updatedAt)}
                            </span>
                            {cat && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="truncate">{cat.shortTitle}</span>
                              </>
                            )}
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => void helpdesk.removeSession(session.id)}
                          aria-label={`Delete conversation ${session.title}`}
                          className="p-1 rounded text-slate-400 opacity-70 group-hover:opacity-100 hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </aside>

        {/* Main Workspace Pane */}
        <section className="flex-1 min-w-0 min-h-0 flex flex-col">
          {/* Top Mode Bar */}
          <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900">
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-slate-950 dark:text-white truncate">
                {helpdesk.fullViewMode === 'chat'
                  ? activeSession?.title || 'Ask the Estates CAFM AI Helpdesk'
                  : 'Structured Knowledge Base'}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {helpdesk.fullViewMode === 'chat'
                  ? 'Natural-language support with clarifying follow-ups, confirmation checks, and one-click shortcuts'
                  : 'Step-by-step guides organized across every Estates CAFM module and setting'}
              </p>
            </div>

            <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium shrink-0">
              <button
                type="button"
                onClick={() => helpdesk.setFullViewMode('chat')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md transition-colors cursor-pointer ${
                  helpdesk.fullViewMode === 'chat'
                    ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-white font-semibold shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <MessageSquareText className="w-3.5 h-3.5" />
                <span>AI Chat</span>
              </button>
              <button
                type="button"
                onClick={() => helpdesk.setFullViewMode('kb')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md transition-colors cursor-pointer ${
                  helpdesk.fullViewMode === 'kb'
                    ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-white font-semibold shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Knowledge Base</span>
              </button>
            </div>
          </div>

          {/* Body */}
          <div className="flex-1 min-h-0 overflow-hidden">
            {helpdesk.fullViewMode === 'chat' ? (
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
              />
            ) : (
              <HelpdeskKnowledgeBase
                selectedCategory={helpdesk.selectedCategory}
                onSelectCategory={helpdesk.setSelectedCategory}
                selectedArticleId={helpdesk.selectedArticleId}
                onSelectArticle={helpdesk.setSelectedArticleId}
                searchQuery={helpdesk.kbSearchQuery}
                onSearchChange={helpdesk.setKbSearchQuery}
                onExecuteAction={onExecuteAction}
                onAskAboutArticle={helpdesk.askAboutArticle}
                hideCategoryStrip
              />
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
