import React, { useEffect, useRef } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  Check,
  CornerDownRight,
  HelpCircle,
  Loader2,
  RotateCcw,
  Send,
  SlidersHorizontal,
  Sparkles,
  AlertCircle,
} from 'lucide-react';
import { HelpdeskActionId, HelpdeskMessage } from '../../types/helpdesk';
import {
  getArticleById,
  getCategoryById,
  getContextStarterPrompts,
  getViewFriendlyName,
} from '../../data/helpdeskKnowledgeBase';

interface HelpdeskChatPanelProps {
  messages: HelpdeskMessage[];
  activeView: string;
  draftInput: string;
  onDraftChange: (value: string) => void;
  onSendMessage: (text: string) => void;
  onConfirmIntent: (messageId: string) => void;
  onRefineIntent: (messageId: string) => void;
  onExecuteAction: (actionId: HelpdeskActionId) => void;
  onOpenArticle: (articleId: string) => void;
  onRetry: () => void;
  isLoadingMessages?: boolean;
  isSending?: boolean;
  error?: string | null;
  canRetry?: boolean;
  compact?: boolean;
}

function formatMessageTime(iso?: string): string {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleTimeString('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

/**
 * Renders lightweight structured text (paragraphs + numbered/bulleted lines) safely via React nodes.
 */
function FormattedReplyText({ text }: { text: string }) {
  const lines = text.split('\n');
  return (
    <div className="space-y-1.5 text-[13px] leading-relaxed text-slate-800 dark:text-slate-100">
      {lines.map((rawLine, idx) => {
        const trimmed = rawLine.trim();
        if (!trimmed) return <div key={idx} className="h-1" />;

        // Numbered step (e.g. "1. Open Asset Register")
        const numberedMatch = trimmed.match(/^(\d+)\.\s+(.*)$/);
        if (numberedMatch) {
          return (
            <div key={idx} className="flex items-start gap-2">
              <span className="font-mono tabular-nums text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5 shrink-0 w-4 text-right">
                {numberedMatch[1]}.
              </span>
              <p className="min-w-0 flex-1">{renderInlineEmphasis(numberedMatch[2])}</p>
            </div>
          );
        }

        // Bullet line
        const bulletMatch = trimmed.match(/^[-*•]\s+(.*)$/);
        if (bulletMatch) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span className="text-slate-400 dark:text-slate-500 mt-0.5 shrink-0">•</span>
              <p className="min-w-0 flex-1">{renderInlineEmphasis(bulletMatch[1])}</p>
            </div>
          );
        }

        return <p key={idx}>{renderInlineEmphasis(trimmed)}</p>;
      })}
    </div>
  );
}

function renderInlineEmphasis(line: string): React.ReactNode {
  // Safely render **bold** spans without raw HTML injection
  const parts = line.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-slate-950 dark:text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export const HelpdeskChatPanel: React.FC<HelpdeskChatPanelProps> = ({
  messages,
  activeView,
  draftInput,
  onDraftChange,
  onSendMessage,
  onConfirmIntent,
  onRefineIntent,
  onExecuteAction,
  onOpenArticle,
  onRetry,
  isLoadingMessages = false,
  isSending = false,
  error = null,
  canRetry = false,
  compact = false,
}) => {
  const scrollEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const starterPrompts = getContextStarterPrompts(activeView);
  const currentViewLabel = getViewFriendlyName(activeView);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, isSending, error]);

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = draftInput.trim();
    if (!trimmed || isSending) return;
    onDraftChange('');
    onSendMessage(trimmed);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleRefineAndFocus = (messageId: string) => {
    onRefineIntent(messageId);
    setTimeout(() => {
      textareaRef.current?.focus();
    }, 100);
  };

  return (
    <div className="flex flex-col h-full min-h-0 bg-white dark:bg-slate-900">
      {/* Scrollable Message Thread */}
      <div
        className={`flex-1 min-h-0 overflow-y-auto ${
          compact ? 'px-3.5 py-3.5' : 'px-5 sm:px-6 py-5'
        } space-y-4`}
      >
        {isLoadingMessages ? (
          <div className="h-full flex items-center justify-center py-12 text-slate-500 dark:text-slate-400 text-xs gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-slate-400" />
            <span>Loading conversation…</span>
          </div>
        ) : messages.length === 0 ? (
          <div className={`max-w-xl ${compact ? 'py-2' : 'mx-auto py-8'} space-y-5`}>
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#EA580C] dark:text-orange-400">
                <Sparkles className="w-3.5 h-3.5" />
                <span>AI Helpdesk</span>
              </div>
              <h3 className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white">
                How can I help you use Estates CAFM?
              </h3>
              <p className="text-xs sm:text-[13px] text-slate-600 dark:text-slate-400 leading-relaxed">
                Ask any question in plain English. If your question could mean more than one thing,
                I&apos;ll ask a quick follow-up and confirm what you need before giving step-by-step
                instructions and direct shortcuts.
              </p>
            </div>

            {/* Context-aware suggested prompts */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 dark:text-slate-400">
                <span>Suggested for {currentViewLabel}</span>
              </div>
              <div className="space-y-1.5">
                {starterPrompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    disabled={isSending}
                    onClick={() => onSendMessage(prompt)}
                    className="w-full text-left flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 hover:bg-slate-100/90 dark:hover:bg-slate-800/80 hover:border-slate-300 dark:hover:border-slate-700 text-xs font-medium text-slate-800 dark:text-slate-200 transition-colors duration-150 cursor-pointer disabled:opacity-50"
                  >
                    <span className="leading-snug">{prompt}</span>
                    <CornerDownRight className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className={`space-y-4 ${compact ? '' : 'max-w-3xl mx-auto'}`}>
            {messages.map((msg, index) => {
              const isUser = msg.role === 'user';
              const isLatestAssistant =
                !isUser &&
                index === messages.length - 1;
              const categoryMeta = msg.detectedCategory
                ? getCategoryById(msg.detectedCategory)
                : undefined;

              if (isUser) {
                return (
                  <div key={msg.id} className="flex justify-end">
                    <div className="max-w-[85%] rounded-xl rounded-br-xs bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 px-3.5 py-2.5 text-[13px] leading-relaxed">
                      <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                      <div className="mt-1 text-[10px] font-mono tabular-nums text-slate-300 dark:text-slate-500 text-right">
                        {formatMessageTime(msg.createdAt)}
                      </div>
                    </div>
                  </div>
                );
              }

              const relatedArticles = (msg.relatedArticleIds || [])
                .map((id) => getArticleById(id))
                .filter((a): a is NonNullable<typeof a> => Boolean(a));

              const showConfirmBox =
                Boolean(msg.confirmationQuestion) &&
                (msg.mode === 'confirm' || msg.confirmationState !== undefined);

              return (
                <div key={msg.id} className="flex justify-start">
                  <div className="w-full max-w-[95%] rounded-xl rounded-bl-xs border border-slate-200 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-950/60 px-3.5 py-3 space-y-3">
                    {/* Clean unboxed metadata row */}
                    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          AI Helpdesk
                        </span>
                        {categoryMeta && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="truncate">{categoryMeta.title}</span>
                          </>
                        )}
                        {msg.mode === 'clarify' && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-blue-700 dark:text-blue-400 font-medium">
                              Clarifying question
                            </span>
                          </>
                        )}
                        {msg.mode === 'confirm' && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#EA580C] dark:text-orange-400 font-medium">
                              Please confirm
                            </span>
                          </>
                        )}
                      </div>
                      <span className="font-mono tabular-nums text-[10px] shrink-0">
                        {formatMessageTime(msg.createdAt)}
                      </span>
                    </div>

                    {/* Reply body */}
                    <FormattedReplyText text={msg.text} />

                    {/* Explicit Confirm / Refine Card */}
                    {showConfirmBox && msg.confirmationQuestion && (
                      <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 space-y-2.5">
                        <div className="flex items-start gap-2">
                          <HelpCircle className="w-4 h-4 text-[#EA580C] dark:text-orange-400 shrink-0 mt-0.5" />
                          <p className="text-xs font-medium text-slate-900 dark:text-slate-100 leading-snug">
                            {msg.confirmationQuestion}
                          </p>
                        </div>

                        {msg.confirmationState === 'confirmed' ? (
                          <div className="flex items-center gap-1.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                            <Check className="w-3.5 h-3.5" />
                            <span>Confirmed — showing step-by-step guidance below.</span>
                          </div>
                        ) : msg.confirmationState === 'refined' ? (
                          <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                            <SlidersHorizontal className="w-3.5 h-3.5" />
                            <span>Refining question — choose an option or describe what you need.</span>
                          </div>
                        ) : (
                          <div className="flex flex-wrap items-center gap-2 pt-0.5">
                            <button
                              type="button"
                              disabled={isSending}
                              onClick={() => onConfirmIntent(msg.id)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-slate-900 dark:bg-white text-white dark:text-slate-950 hover:bg-slate-800 dark:hover:bg-slate-200 text-xs font-semibold transition-colors duration-150 cursor-pointer disabled:opacity-50"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>Yes, that&apos;s right</span>
                            </button>
                            <button
                              type="button"
                              disabled={isSending}
                              onClick={() => handleRefineAndFocus(msg.id)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-medium transition-colors duration-150 cursor-pointer disabled:opacity-50"
                            >
                              <SlidersHorizontal className="w-3.5 h-3.5" />
                              <span>No, refine question</span>
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Quick-Reply Follow-Up Choices (interactive on latest assistant turn) */}
                    {isLatestAssistant &&
                      Array.isArray(msg.quickReplies) &&
                      msg.quickReplies.length > 0 && (
                        <div className="space-y-1.5 pt-0.5">
                          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                            Quick replies
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {msg.quickReplies.map((choice) => (
                              <button
                                key={choice}
                                type="button"
                                disabled={isSending}
                                onClick={() => onSendMessage(choice)}
                                className="text-left px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-blue-400 dark:hover:border-blue-500 hover:bg-blue-50/60 dark:hover:bg-blue-950/50 text-xs font-medium text-slate-800 dark:text-slate-200 transition-colors duration-150 cursor-pointer disabled:opacity-50"
                              >
                                {choice}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                    {/* Direct One-Click Section Shortcuts */}
                    {Array.isArray(msg.suggestedActions) && msg.suggestedActions.length > 0 && (
                      <div className="space-y-1.5 pt-1 border-t border-slate-200/80 dark:border-slate-800">
                        <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          Jump straight there
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {msg.suggestedActions.map((act) => (
                            <button
                              key={act.actionId}
                              type="button"
                              onClick={() => onExecuteAction(act.actionId)}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-orange-50 dark:bg-orange-950/50 border border-orange-200 dark:border-orange-800/80 hover:bg-orange-100 dark:hover:bg-orange-900/60 text-xs font-semibold text-orange-900 dark:text-orange-200 transition-colors duration-150 cursor-pointer"
                            >
                              <span>{act.label}</span>
                              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Related Knowledge Base Articles */}
                    {relatedArticles.length > 0 && (
                      <div className="space-y-1 pt-1 border-t border-slate-200/80 dark:border-slate-800">
                        <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          Related guides
                        </div>
                        <div className="flex flex-col gap-1">
                          {relatedArticles.map((art) => (
                            <button
                              key={art.id}
                              type="button"
                              onClick={() => onOpenArticle(art.id)}
                              className="w-full text-left inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                            >
                              <BookOpen className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate">{art.title}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {/* Active Thinking State */}
            {isSending && (
              <div className="flex justify-start">
                <div className="inline-flex items-center gap-2 rounded-xl rounded-bl-xs border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-xs text-slate-600 dark:text-slate-300">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#EA580C] dark:text-orange-400" />
                  <span>Checking the Estates CAFM guide…</span>
                </div>
              </div>
            )}

            {/* Real Error Banner with Retry */}
            {error && (
              <div
                role="alert"
                className="rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 px-3.5 py-2.5 flex items-start justify-between gap-3"
              >
                <div className="flex items-start gap-2 min-w-0">
                  <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                  <p className="text-xs text-rose-900 dark:text-rose-200 leading-snug">{error}</p>
                </div>
                {canRetry && (
                  <button
                    type="button"
                    onClick={onRetry}
                    disabled={isSending}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-rose-300 dark:border-rose-700 bg-white dark:bg-rose-950 hover:bg-rose-100 dark:hover:bg-rose-900 text-xs font-semibold text-rose-800 dark:text-rose-200 shrink-0 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Retry</span>
                  </button>
                )}
              </div>
            )}
          </div>
        )}
        <div ref={scrollEndRef} />
      </div>

      {/* Message Composer */}
      <form
        onSubmit={handleSubmit}
        className={`border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 ${
          compact ? 'p-3' : 'px-5 sm:px-6 py-3.5'
        }`}
      >
        <div className={`${compact ? '' : 'max-w-3xl mx-auto'} flex items-end gap-2`}>
          <textarea
            ref={textareaRef}
            rows={1}
            value={draftInput}
            onChange={(e) => onDraftChange(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={isSending}
            placeholder="Ask how to use any section, workflow, or setting…"
            aria-label="Ask the AI Helpdesk"
            className="flex-1 resize-none min-h-[40px] max-h-28 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs sm:text-[13px] text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-slate-900 dark:focus:border-slate-400 transition-colors"
          />
          <button
            type="submit"
            disabled={isSending || !draftInput.trim()}
            aria-label="Send question"
            className="inline-flex items-center justify-center gap-1.5 h-[40px] px-3.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-950 hover:bg-slate-800 dark:hover:bg-slate-200 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-semibold transition-colors duration-150 cursor-pointer shrink-0"
          >
            {isSending ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Send className="w-3.5 h-3.5" />
            )}
            <span className={compact ? 'sr-only' : 'hidden sm:inline'}>Send</span>
          </button>
        </div>
      </form>
    </div>
  );
};
