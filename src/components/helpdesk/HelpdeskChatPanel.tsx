import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  CornerDownLeft,
  LifeBuoy,
  Loader2,
  MessageSquareText,
  RotateCcw,
  Target,
  X,
} from 'lucide-react';
import {
  askAiHelpdesk,
  type AiHelpdeskAssetMatch,
  type AiHelpdeskHistoryTurn,
  type AiHelpdeskPrimaryAction,
  type AiHelpdeskSecondaryAction,
  type AiHelpdeskWorkspaceContext,
} from '../../services/aiHelpdeskService';
import { getAiHelpdeskActionById } from '../../data/aiHelpdeskCatalog';

export interface HelpdeskChatEntry {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  steps?: string[];
  primaryAction?: AiHelpdeskPrimaryAction | null;
  secondaryActions?: AiHelpdeskSecondaryAction[];
  followUpPrompts?: string[];
  error?: string;
  retryPrompt?: string;
}

export interface HelpdeskChatController {
  messages: HelpdeskChatEntry[];
  isLoading: boolean;
  starterPrompts: string[];
  sendPrompt: (rawQuestion: string) => Promise<void>;
  resetChat: () => void;
  triggerGuidedAction: (action: AiHelpdeskPrimaryAction) => void;
  handleSecondaryJump: (secondary: AiHelpdeskSecondaryAction) => void;
}

interface UseHelpdeskChatParams {
  workspaceContext: AiHelpdeskWorkspaceContext;
  findMatchingAssets: (query: string) => AiHelpdeskAssetMatch[];
  onExecuteAction: (action: AiHelpdeskPrimaryAction) => void;
  onResetSpotlight?: () => void;
  onCollapseDrawer?: () => void;
}

export function useHelpdeskChat({
  workspaceContext,
  findMatchingAssets,
  onExecuteAction,
  onResetSpotlight,
  onCollapseDrawer,
}: UseHelpdeskChatParams): HelpdeskChatController {
  const [messages, setMessages] = useState<HelpdeskChatEntry[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const messagesRef = useRef<HelpdeskChatEntry[]>([]);
  messagesRef.current = messages;

  const starterPrompts = useMemo(() => {
    return [
      'Where is the asset register?',
      'How do I mark a PPM complete?',
      workspaceContext.canManageJobs
        ? "How do I assign a job to another user's My Jobs?"
        : 'How do I add a personal task in My Jobs?',
      'Take me to the 12-month PPM matrix',
      'Show me how to filter overdue assets by building',
      'Where do I export a statutory compliance report?',
    ];
  }, [workspaceContext.canManageJobs]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const triggerGuidedAction = useCallback(
    (action: AiHelpdeskPrimaryAction) => {
      onCollapseDrawer?.();
      onExecuteAction(action);
    },
    [onCollapseDrawer, onExecuteAction]
  );

  const handleSecondaryJump = useCallback(
    (secondary: AiHelpdeskSecondaryAction) => {
      const target = getAiHelpdeskActionById(secondary.actionId);
      if (!target) return;
      triggerGuidedAction({
        actionId: target.id,
        buttonLabel: secondary.label,
        calloutTitle: target.label,
        calloutInstruction: target.summary,
        autoNavigate: true,
      });
    },
    [triggerGuidedAction]
  );

  const sendPrompt = useCallback(
    async (rawQuestion: string) => {
      const question = rawQuestion.trim();
      if (!question || isLoading) return;

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      const history: AiHelpdeskHistoryTurn[] = messagesRef.current
        .filter((entry) => !entry.error)
        .slice(-8)
        .map((entry) => ({
          role: entry.role,
          text: entry.text,
        }));

      const userEntry: HelpdeskChatEntry = {
        id: `user-${Date.now()}`,
        role: 'user',
        text: question,
      };

      setMessages((prev) => [...prev, userEntry]);
      setIsLoading(true);

      try {
        const topAssetMatches = findMatchingAssets(question);
        const response = await askAiHelpdesk({
          message: question,
          history,
          context: {
            ...workspaceContext,
            topAssetMatches,
          },
          signal: controller.signal,
        });

        const assistantEntry: HelpdeskChatEntry = {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          text: response.answer,
          steps: response.steps,
          primaryAction: response.primaryAction,
          secondaryActions: response.secondaryActions,
          followUpPrompts: response.followUpPrompts,
        };

        setMessages((prev) => [...prev, assistantEntry]);

        if (response.primaryAction && response.primaryAction.autoNavigate) {
          const actionToRun = response.primaryAction;
          window.setTimeout(() => {
            triggerGuidedAction(actionToRun);
          }, 350);
        }
      } catch (err: unknown) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        const errorMessage =
          err instanceof Error && err.message
            ? err.message
            : 'Unable to reach the Helpdesk right now. Please try again.';
        setMessages((prev) => [
          ...prev,
          {
            id: `error-${Date.now()}`,
            role: 'assistant',
            text: '',
            error: errorMessage,
            retryPrompt: question,
          },
        ]);
      } finally {
        setIsLoading(false);
      }
    },
    [findMatchingAssets, isLoading, triggerGuidedAction, workspaceContext]
  );

  const resetChat = useCallback(() => {
    abortRef.current?.abort();
    setIsLoading(false);
    setMessages([]);
    onResetSpotlight?.();
  }, [onResetSpotlight]);

  return {
    messages,
    isLoading,
    starterPrompts,
    sendPrompt,
    resetChat,
    triggerGuidedAction,
    handleSecondaryJump,
  };
}

interface HelpdeskChatPanelProps {
  controller: HelpdeskChatController;
  variant: 'drawer' | 'embedded';
  onClose?: () => void;
  autoFocusInput?: boolean;
}

export const HelpdeskChatPanel: React.FC<HelpdeskChatPanelProps> = ({
  controller,
  variant,
  onClose,
  autoFocusInput = false,
}) => {
  const {
    messages,
    isLoading,
    starterPrompts,
    sendPrompt,
    resetChat,
    triggerGuidedAction,
    handleSecondaryJump,
  } = controller;

  const [inputValue, setInputValue] = useState('');
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (autoFocusInput) {
      window.setTimeout(() => {
        inputRef.current?.focus();
      }, 60);
    }
  }, [autoFocusInput]);

  useEffect(() => {
    if (messages.length > 0 || isLoading) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [messages, isLoading]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputValue.trim();
    if (!trimmed || isLoading) return;
    setInputValue('');
    void sendPrompt(trimmed);
  };

  const handleReset = () => {
    resetChat();
    setInputValue('');
    inputRef.current?.focus();
  };

  const canReset = messages.length > 0 || isLoading || inputValue.trim().length > 0;
  const isDrawer = variant === 'drawer';

  return (
    <div
      className={
        isDrawer
          ? 'flex flex-col h-full bg-white dark:bg-slate-900 overflow-hidden'
          : 'flex flex-col rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs'
      }
    >
      {/* Unified Helpdesk Header */}
      <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-950/90 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-orange-600 text-white shrink-0">
            <LifeBuoy className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white leading-tight truncate">
              Helpdesk
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              Ask anything to search, jump to screens, and highlight controls
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            id={isDrawer ? 'helpdesk-drawer-reset-btn' : 'helpdesk-page-reset-btn'}
            type="button"
            onClick={handleReset}
            disabled={!canReset}
            title="Clear old questions and start fresh"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>

          {isDrawer && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Helpdesk"
              className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Conversation Body */}
      <div
        className={
          isDrawer
            ? 'flex-1 overflow-y-auto px-4 py-4 space-y-4'
            : 'px-4 py-4 space-y-4 max-h-[420px] overflow-y-auto'
        }
      >
        {messages.length === 0 ? (
          <div className="space-y-4">
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3.5 space-y-1.5">
              <p className="text-xs font-semibold text-slate-900 dark:text-white">
                How can I help you navigate the Estates platform?
              </p>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                Describe what you want to find or do in plain English. I can answer questions,
                search your plant register, move you to the right screen, and highlight the exact
                button to click.
              </p>
            </div>

            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 px-0.5">
                Common questions
              </p>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Common helpdesk questions">
                {starterPrompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    disabled={isLoading}
                    onClick={() => void sendPrompt(prompt)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-orange-500 dark:hover:border-orange-500/80 hover:bg-orange-50/60 dark:hover:bg-orange-950/30 text-left text-xs font-medium text-slate-700 dark:text-slate-200 disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    <span className="leading-snug">{prompt}</span>
                    <ArrowUpRight className="w-3 h-3 text-slate-400 shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          messages.map((entry) => {
            if (entry.role === 'user') {
              return (
                <div key={entry.id} className="flex justify-end">
                  <div className="max-w-[85%] rounded-xl rounded-br-sm bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 px-3.5 py-2 text-xs leading-relaxed">
                    {entry.text}
                  </div>
                </div>
              );
            }

            if (entry.error) {
              return (
                <div
                  key={entry.id}
                  className="rounded-xl border border-red-200 dark:border-red-900/70 bg-red-50/80 dark:bg-red-950/30 p-3 space-y-2"
                >
                  <div className="flex items-start gap-2 text-red-700 dark:text-red-300">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <p className="text-xs leading-relaxed">{entry.error}</p>
                  </div>
                  {entry.retryPrompt && (
                    <button
                      type="button"
                      onClick={() => void sendPrompt(entry.retryPrompt || '')}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-red-300 dark:border-red-800 bg-white dark:bg-slate-900 text-xs font-medium text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/50 transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Retry</span>
                    </button>
                  )}
                </div>
              );
            }

            return (
              <div
                key={entry.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3.5 space-y-3"
              >
                <p className="text-xs leading-relaxed text-slate-800 dark:text-slate-100 whitespace-pre-line">
                  {entry.text}
                </p>

                {entry.steps && entry.steps.length > 0 && (
                  <ol className="space-y-1.5 border-t border-slate-200/80 dark:border-slate-800 pt-2.5">
                    {entry.steps.map((step, idx) => (
                      <li
                        key={`${entry.id}-step-${idx}`}
                        className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300 leading-snug"
                      >
                        <span className="font-mono tabular-nums text-[11px] font-semibold text-orange-600 dark:text-orange-400 shrink-0 mt-0.5">
                          {idx + 1}.
                        </span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ol>
                )}

                {entry.primaryAction && (
                  <div className="pt-1 flex flex-col gap-1.5">
                    <button
                      type="button"
                      onClick={() => triggerGuidedAction(entry.primaryAction!)}
                      className="w-full inline-flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2 min-w-0">
                        <Target className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{entry.primaryAction.buttonLabel}</span>
                      </span>
                      <span className="text-[10px] font-medium opacity-90 shrink-0">
                        Go &amp; highlight
                      </span>
                    </button>

                    {entry.secondaryActions && entry.secondaryActions.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {entry.secondaryActions.map((sec) => (
                          <button
                            key={`${entry.id}-sec-${sec.actionId}`}
                            type="button"
                            onClick={() => handleSecondaryJump(sec)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-slate-400 dark:hover:border-slate-500 text-[11px] font-medium text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                          >
                            <span>{sec.label}</span>
                            <ArrowUpRight className="w-3 h-3 text-slate-400" />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {entry.followUpPrompts && entry.followUpPrompts.length > 0 && (
                  <div className="pt-2 border-t border-slate-200/80 dark:border-slate-800 space-y-1">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                      Related questions
                    </p>
                    <div className="flex flex-col gap-1">
                      {entry.followUpPrompts.map((prompt) => (
                        <button
                          key={`${entry.id}-fu-${prompt}`}
                          type="button"
                          onClick={() => void sendPrompt(prompt)}
                          className="text-left text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:text-orange-600 dark:hover:text-orange-400 transition-colors cursor-pointer py-0.5 flex items-center gap-1.5"
                        >
                          <MessageSquareText className="w-3 h-3 shrink-0 opacity-70" />
                          <span className="truncate">{prompt}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}

        {isLoading && (
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 px-1 py-1">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-orange-600" />
            <span>Searching workspace and locating the right control...</span>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Quick Suggestion Chips Strip (accessible anytime during a chat) */}
      {messages.length > 0 && (
        <div
          aria-label="Quick question suggestions"
          className="px-3 pt-2 pb-1 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex items-center gap-1.5 overflow-x-auto shrink-0"
        >
          {starterPrompts.slice(0, 4).map((prompt) => (
            <button
              key={`quick-${prompt}`}
              type="button"
              disabled={isLoading}
              onClick={() => void sendPrompt(prompt)}
              className="shrink-0 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-orange-500 dark:hover:border-orange-500/80 hover:text-orange-700 dark:hover:text-orange-300 text-[11px] font-medium text-slate-600 dark:text-slate-300 disabled:opacity-50 transition-colors cursor-pointer"
            >
              {prompt}
            </button>
          ))}
        </div>
      )}

      {/* Input Composer */}
      <form
        onSubmit={handleSubmit}
        className={`p-3 bg-white dark:bg-slate-900 shrink-0 ${
          messages.length === 0 ? 'border-t border-slate-200 dark:border-slate-800' : ''
        }`}
      >
        <div className="flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 focus-within:border-orange-500 focus-within:ring-1 focus-within:ring-orange-500/40 transition-colors">
          <input
            ref={inputRef}
            id={isDrawer ? 'ai-helpdesk-input' : 'helpdesk-page-input'}
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder="Ask how to do something or find an asset..."
            disabled={isLoading}
            className="flex-1 min-w-0 bg-transparent text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none py-1"
          />
          <button
            type="submit"
            disabled={isLoading || !inputValue.trim()}
            aria-label="Send question"
            className="inline-flex items-center justify-center w-7 h-7 rounded-md bg-orange-600 hover:bg-orange-700 disabled:opacity-40 disabled:cursor-not-allowed text-white transition-colors cursor-pointer shrink-0"
          >
            <CornerDownLeft className="w-3.5 h-3.5" />
          </button>
        </div>
      </form>
    </div>
  );
};
