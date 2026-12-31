import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Compass,
  Link2,
  Loader2,
  MousePointerClick,
  Send,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  X,
} from 'lucide-react';
import {
  HELPDESK_SECTION_MAP,
  HELPDESK_VIEW_TO_SECTION,
  type HelpdeskRoleTag,
} from '../../data/helpdeskKnowledgeBase';
import type {
  HelpdeskAnswerResponse,
  HelpdeskLearnedQa,
} from '../../utils/helpdeskEngine';
import {
  askHelpdeskAssistant,
  submitHelpdeskQueryFeedback,
} from '../../services/helpdeskAiService';
import type { AppViewId } from '../../utils/rbac';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  queryLogId?: string;
  response?: HelpdeskAnswerResponse;
  feedback?: 'helpful' | 'unhelpful';
}

export interface FloatingHelpdeskWidgetProps {
  currentView: AppViewId | string;
  userRole: HelpdeskRoleTag;
  isSignedIn: boolean;
  learnedQas: HelpdeskLearnedQa[];
  externalOpenSignal?: { nonce: number; prefillQuestion?: string } | null;
  hideFloatingLauncher?: boolean;
  onOpenFullHelpdesk: (sectionId?: string) => void;
  onNavigateToView?: (view: AppViewId) => void;
}

function renderFormattedText(text: string): React.ReactNode {
  const lines = text.split('\n');
  return lines.map((line, lineIdx) => {
    const segments = line.split(/(\*\*[^*]+\*\*)/g);
    return (
      <p key={lineIdx} className={line.trim() ? 'leading-relaxed' : 'h-1.5'}>
        {segments.map((seg, segIdx) => {
          if (seg.startsWith('**') && seg.endsWith('**')) {
            return (
              <strong key={segIdx} className="font-semibold text-slate-900 dark:text-white">
                {seg.slice(2, -2)}
              </strong>
            );
          }
          return <React.Fragment key={segIdx}>{seg}</React.Fragment>;
        })}
      </p>
    );
  });
}

export const FloatingHelpdeskWidget: React.FC<FloatingHelpdeskWidgetProps> = ({
  currentView,
  userRole,
  isSignedIn,
  learnedQas,
  externalOpenSignal,
  hideFloatingLauncher = false,
  onOpenFullHelpdesk,
  onNavigateToView,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [isAsking, setIsAsking] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const currentSection = useMemo(() => {
    const secId = HELPDESK_VIEW_TO_SECTION[currentView as AppViewId];
    return secId ? HELPDESK_SECTION_MAP[secId] : undefined;
  }, [currentView]);

  const starterPrompts = useMemo<string[]>(() => {
    if (userRole === 'engineer') {
      return [
        'How does the offline Pending Sync queue work in basements?',
        'How do I complete a PPM checklist and log a defect?',
        'How do I claim an Open Pool job on mobile?',
      ];
    }
    if (userRole === 'standard_user') {
      return [
        'How do I report a fault using a QR code?',
        'How do I track my submitted maintenance requests?',
        'How do I confirm if a completed repair fixed the fault?',
      ];
    }
    if (currentSection?.id === 'board-presentations') {
      return [
        'How do I switch Board Presentations to Yearly (Annual) mode?',
        'What keyboard shortcuts work in Present Live Deck?',
        'What is included in the Annual 16:9 PDF export?',
      ];
    }
    if (currentSection?.id === 'job-costing-pos') {
      return [
        'How do I split one PO across multiple assets?',
        'What does the Customer Visibility Toggle hide?',
        'How do I compare quotes and convert one to a PO?',
      ];
    }
    if (currentSection?.id === 'connected-hub') {
      return [
        'How does the [RAMS] [CERT] [PO] [INV] Paperwork Gate work?',
        'How do Hover-Peek Cards and the Connector Map work?',
        'How do I trace every asset connected to a Purchase Order?',
      ];
    }
    return [
      'How do I switch Board Presentations to Yearly (Annual)?',
      'How do I invite a contractor with a zero-login Magic Link?',
      'How do I split one Purchase Order across multiple assets?',
      'Where are our 3 rolling cloud backups and rollback button?',
    ];
  }, [userRole, currentSection]);

  const handleSubmitQuestion = async (rawQuestion: string) => {
    const q = rawQuestion.trim();
    if (!q || isAsking) return;

    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: q,
    };
    const nextHistory = [...messages, userMsg].map((m) => ({
      role: m.role,
      text: m.text,
    }));

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setIsAsking(true);

    try {
      const { response, queryLog } = await askHelpdeskAssistant({
        question: q,
        currentView: String(currentView || 'home'),
        userRole,
        history: nextHistory,
        learnedQas,
        isSignedIn,
      });

      const assistantMsg: ChatMessage = {
        id: `a_${Date.now()}`,
        role: 'assistant',
        text: response.answer,
        queryLogId: queryLog.id,
        response,
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } finally {
      setIsAsking(false);
    }
  };

  useEffect(() => {
    if (!externalOpenSignal) return;
    setIsOpen(true);
    if (externalOpenSignal.prefillQuestion) {
      setInput(externalOpenSignal.prefillQuestion);
    }
    window.setTimeout(() => inputRef.current?.focus(), 120);
  }, [externalOpenSignal]);

  useEffect(() => {
    if (!isOpen) return;
    const el = scrollRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages, isAsking, isOpen]);

  const handleFeedback = async (msgId: string, queryLogId: string | undefined, value: 'helpful' | 'unhelpful') => {
    setMessages((prev) =>
      prev.map((m) => (m.id === msgId ? { ...m, feedback: value } : m))
    );
    if (queryLogId) {
      await submitHelpdeskQueryFeedback(queryLogId, value, undefined, isSignedIn);
    }
  };

  return (
    <>
      {/* Persistent Floating Natural-Language AI Help Button */}
      {!isOpen && !hideFloatingLauncher && (
        <button
          id="floating-helpdesk-btn"
          type="button"
          onClick={() => {
            setIsOpen(true);
            window.setTimeout(() => inputRef.current?.focus(), 120);
          }}
          aria-label="Open Estates CAFM AI Helpdesk Assistant"
          className="fixed bottom-5 right-5 z-[40] inline-flex items-center gap-2 pl-3.5 pr-4 py-2.5 rounded-full bg-slate-900 hover:bg-slate-800 text-white border border-slate-700/90 shadow-lg hover:shadow-xl transition cursor-pointer group"
        >
          <span className="w-6 h-6 rounded-full bg-[#EA580C] text-white flex items-center justify-center shrink-0">
            <Sparkles className="w-3.5 h-3.5" />
          </span>
          <span className="text-xs font-semibold tracking-tight">Ask Helpdesk AI</span>
        </button>
      )}

      {/* Floating Conversational Gemini Helpdesk Panel */}
      {isOpen && (
        <aside
          id="floating-helpdesk-panel"
          role="dialog"
          aria-label="Estates CAFM AI Helpdesk Assistant"
          className="fixed bottom-5 right-5 z-[70] w-[calc(100vw-2rem)] sm:w-[440px] max-h-[min(680px,calc(100vh-3rem))] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl flex flex-col overflow-hidden"
        >
          {/* Header */}
          <header className="px-4 py-3.5 bg-slate-900 text-white flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-orange-600/20 border border-orange-500/40 text-orange-400 flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-white flex items-center gap-1.5">
                  <span>Estates CAFM Helpdesk AI</span>
                  <span className="px-1.5 py-0.5 rounded bg-orange-500/20 text-orange-300 text-[9px] font-mono uppercase">
                    Gemini
                  </span>
                </div>
                <div className="text-[11px] text-slate-400 truncate">
                  Context: {currentSection?.shortTitle || String(currentView)} · Ask anything in plain English
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                id="floating-helpdesk-open-manual-btn"
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  onOpenFullHelpdesk(currentSection?.id);
                }}
                title="Open Full Visual Helpdesk & Screenshots"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-semibold text-slate-200 transition cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5 text-orange-400" />
                <span className="hidden sm:inline">Full Guide</span>
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close AI Helpdesk Assistant"
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </header>

          {/* Messages Area */}
          <div
            ref={scrollRef}
            className="flex-1 overflow-y-auto p-4 space-y-4 bg-[#F8F9FA] dark:bg-slate-950/70"
          >
            {messages.length === 0 ? (
              <div className="space-y-4">
                <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5 space-y-1.5">
                  <div className="text-xs font-bold text-slate-900 dark:text-white">
                    Ask how any button, module, or workflow works
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                    I know every Estates CAFM section, button connection, and role permission — and your questions help us continuously improve the platform.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-1">
                    Suggested Questions for {currentSection?.shortTitle || 'Your Workspace'}
                  </div>
                  <div className="space-y-1.5">
                    {starterPrompts.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => void handleSubmitQuestion(prompt)}
                        className="w-full text-left px-3 py-2 rounded-xl bg-white dark:bg-slate-900 hover:bg-orange-50/70 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-xs text-slate-800 dark:text-slate-200 transition cursor-pointer flex items-center justify-between gap-2 group"
                      >
                        <span>{prompt}</span>
                        <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-orange-600 shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  {msg.role === 'user' ? (
                    <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-slate-900 text-white px-3.5 py-2.5 text-xs leading-relaxed">
                      {msg.text}
                    </div>
                  ) : (
                    <div className="w-full rounded-2xl rounded-bl-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5 space-y-3 shadow-2xs">
                      <div className="flex items-center justify-between gap-2 text-[10px] font-semibold text-slate-400">
                        <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300">
                          <Sparkles className="w-3 h-3 text-orange-500" />
                          {msg.response?.answeredBy === 'gemini'
                            ? 'Answered by Gemini AI'
                            : 'Helpdesk Knowledge Graph'}
                        </span>
                        {msg.response?.intent === 'feature_request' && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                            Feature Request Logged
                          </span>
                        )}
                      </div>

                      <div className="text-xs text-slate-700 dark:text-slate-300 space-y-1.5">
                        {renderFormattedText(msg.text)}
                      </div>

                      {/* Matching Buttons Chips */}
                      {msg.response && msg.response.suggestedButtons.length > 0 && (
                        <div className="space-y-1.5 pt-1 border-t border-slate-100 dark:border-slate-800">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            Relevant Buttons
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {msg.response.suggestedButtons.slice(0, 3).map((btn) => (
                              <button
                                key={btn.id}
                                type="button"
                                onClick={() => {
                                  setIsOpen(false);
                                  onOpenFullHelpdesk(btn.sectionId);
                                }}
                                title={`${btn.location} — Connects to: ${btn.connectsTo.join(', ')}`}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-orange-50 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-800 dark:text-slate-100 transition cursor-pointer"
                              >
                                <MousePointerClick className="w-3 h-3 text-orange-600 dark:text-orange-400 shrink-0" />
                                <span>{btn.label}</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Matching Visual Guide + Direct Module Jump */}
                      {msg.response && msg.response.suggestedSections.length > 0 && (
                        <div className="space-y-1.5 pt-1 border-t border-slate-100 dark:border-slate-800">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            Visual Guides &amp; Live Links
                          </div>
                          <div className="space-y-1.5">
                            {msg.response.suggestedSections.slice(0, 2).map((sec) => (
                              <div
                                key={sec.id}
                                className="rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 p-2 flex items-center justify-between gap-2"
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  {sec.screenshotSrc && (
                                    <img
                                      src={sec.screenshotSrc}
                                      alt={sec.shortTitle}
                                      className="w-12 h-8 object-cover rounded border border-slate-200 dark:border-slate-700 shrink-0"
                                    />
                                  )}
                                  <div className="min-w-0">
                                    <div className="text-[11px] font-bold text-slate-900 dark:text-white truncate">
                                      {sec.number}. {sec.shortTitle}
                                    </div>
                                    <div className="flex items-center gap-2 mt-0.5">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setIsOpen(false);
                                          onOpenFullHelpdesk(sec.id);
                                        }}
                                        className="text-[10px] font-semibold text-orange-700 dark:text-orange-400 hover:underline cursor-pointer inline-flex items-center gap-0.5"
                                      >
                                        <BookOpen className="w-2.5 h-2.5" />
                                        <span>View Screenshots</span>
                                      </button>
                                      {sec.viewId && onNavigateToView && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setIsOpen(false);
                                            onNavigateToView(sec.viewId!);
                                          }}
                                          className="text-[10px] font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer inline-flex items-center gap-0.5"
                                        >
                                          <Compass className="w-2.5 h-2.5" />
                                          <span>Open Section</span>
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Feedback Loop + Follow-Ups */}
                      <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 text-[11px]">
                        <span className="text-slate-400">Was this helpful?</span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleFeedback(msg.id, msg.queryLogId, 'helpful')}
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] transition cursor-pointer ${
                              msg.feedback === 'helpful'
                                ? 'bg-emerald-50 border-emerald-300 text-emerald-700 font-semibold'
                                : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900'
                            }`}
                          >
                            <ThumbsUp className="w-3 h-3" />
                            <span>Yes</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleFeedback(msg.id, msg.queryLogId, 'unhelpful')}
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] transition cursor-pointer ${
                              msg.feedback === 'unhelpful'
                                ? 'bg-amber-50 border-amber-300 text-amber-800 font-semibold'
                                : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900'
                            }`}
                          >
                            <ThumbsDown className="w-3 h-3" />
                            <span>Improve</span>
                          </button>
                        </div>
                      </div>

                      {msg.response && msg.response.followUpQuestions.length > 0 && (
                        <div className="flex flex-wrap gap-1 pt-1">
                          {msg.response.followUpQuestions.slice(0, 2).map((fq) => (
                            <button
                              key={fq}
                              type="button"
                              onClick={() => void handleSubmitQuestion(fq)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-[10px] font-medium text-slate-600 dark:text-slate-300 cursor-pointer"
                            >
                              <Link2 className="w-2.5 h-2.5 text-slate-400" />
                              <span className="truncate max-w-[300px]">{fq}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))
            )}

            {isAsking && (
              <div className="flex items-center gap-2 text-xs text-slate-500 px-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-orange-600" />
                <span>Searching Estates CAFM knowledge &amp; consulting Gemini...</span>
              </div>
            )}
          </div>

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleSubmitQuestion(input);
            }}
            className="p-3 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2 shrink-0"
          >
            <input
              ref={inputRef}
              id="floating-helpdesk-input"
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask anything about buttons, workflows, or features..."
              className="flex-1 h-9 px-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500"
            />
            <button
              id="floating-helpdesk-send-btn"
              type="submit"
              disabled={!input.trim() || isAsking}
              className="h-9 px-3.5 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] disabled:opacity-40 text-white text-xs font-semibold inline-flex items-center gap-1 transition cursor-pointer shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Ask</span>
            </button>
          </form>
        </aside>
      )}
    </>
  );
};
