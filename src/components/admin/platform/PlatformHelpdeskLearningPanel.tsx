import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Lightbulb,
  MessageSquarePlus,
  Plus,
  RefreshCw,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Trash2,
} from 'lucide-react';
import { HELPDESK_SECTIONS } from '../../../data/helpdeskKnowledgeBase';
import {
  deleteLearnedQa,
  fetchApprovedLearnedQas,
  fetchHelpdeskQueryLogs,
  saveLearnedQa,
} from '../../../services/helpdeskAiService';
import { logAdminAction } from '../../../services/platformAdminService';
import {
  summarizeHelpdeskLearningInsights,
  type HelpdeskLearnedQa,
  type HelpdeskQueryIntent,
  type HelpdeskQueryLog,
} from '../../../utils/helpdeskEngine';

export interface PlatformHelpdeskLearningPanelProps {
  isSuperAdmin: boolean;
  onLearnedQasChanged?: (next: HelpdeskLearnedQa[]) => void;
}

const INTENT_META: Record<HelpdeskQueryIntent, { label: string; badgeClass: string }> = {
  how_to: {
    label: 'How-To',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
  },
  button_lookup: {
    label: 'Button Lookup',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  navigation: {
    label: 'Navigation',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
  },
  troubleshooting: {
    label: 'Troubleshooting',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
  },
  feature_request: {
    label: 'Feature Request',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
};

export const PlatformHelpdeskLearningPanel: React.FC<PlatformHelpdeskLearningPanelProps> = ({
  isSuperAdmin,
  onLearnedQasChanged,
}) => {
  const [subTab, setSubTab] = useState<'logs' | 'feature-requests' | 'learned-qa'>('logs');
  const [logs, setLogs] = useState<HelpdeskQueryLog[]>([]);
  const [learnedQas, setLearnedQas] = useState<HelpdeskLearnedQa[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [intentFilter, setIntentFilter] = useState<'all' | HelpdeskQueryIntent>('all');

  // Teach Helpdesk Form
  const [editingQaId, setEditingQaId] = useState<string | null>(null);
  const [questionPattern, setQuestionPattern] = useState('');
  const [answerText, setAnswerText] = useState('');
  const [sectionId, setSectionId] = useState<string>('board-presentations');
  const [keywordsText, setKeywordsText] = useState('');
  const [isSavingQa, setIsSavingQa] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [fetchedLogs, fetchedQas] = await Promise.all([
        fetchHelpdeskQueryLogs(isSuperAdmin),
        fetchApprovedLearnedQas(isSuperAdmin, isSuperAdmin),
      ]);
      setLogs(fetchedLogs);
      setLearnedQas(fetchedQas);
      onLearnedQasChanged?.(fetchedQas);
    } finally {
      setIsLoading(false);
    }
  }, [isSuperAdmin, onLearnedQasChanged]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const summary = useMemo(() => summarizeHelpdeskLearningInsights(logs), [logs]);

  const filteredLogs = useMemo(() => {
    if (intentFilter === 'all') return logs;
    return logs.filter((l) => l.intent === intentFilter);
  }, [logs, intentFilter]);

  const handlePrefillTeachFromLog = (log: HelpdeskQueryLog) => {
    setEditingQaId(null);
    setQuestionPattern(log.question);
    setAnswerText('');
    setSectionId(log.matchedSectionIds[0] || HELPDESK_SECTIONS[0].id);
    setKeywordsText(
      log.question
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .split(/\s+/)
        .filter((w) => w.length >= 4)
        .slice(0, 6)
        .join(', ')
    );
    setSubTab('learned-qa');
  };

  const handleSaveQa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!questionPattern.trim() || !answerText.trim()) return;
    setIsSavingQa(true);
    try {
      const keywords = keywordsText
        .split(',')
        .map((k) => k.trim())
        .filter(Boolean);
      const saved = await saveLearnedQa(
        {
          id: editingQaId || undefined,
          questionPattern: questionPattern.trim(),
          answer: answerText.trim(),
          sectionId: sectionId || undefined,
          keywords,
          active: true,
          approvedBy: 'Super Admin',
        },
        isSuperAdmin
      );
      const nextList = [saved, ...learnedQas.filter((item) => item.id !== saved.id)];
      setLearnedQas(nextList);
      onLearnedQasChanged?.(nextList);

      void logAdminAction({
        action: editingQaId ? 'helpdesk_qa_updated' : 'helpdesk_qa_created',
        targetType: 'platform_settings',
        targetId: saved.id,
        metadata: {
          questionPattern: saved.questionPattern,
          sectionId: saved.sectionId || null,
        },
      });

      setEditingQaId(null);
      setQuestionPattern('');
      setAnswerText('');
      setKeywordsText('');
      setNotice('Saved to Helpdesk Learned Knowledge — Gemini & offline search now use this answer immediately.');
      setTimeout(() => setNotice(null), 5000);
    } finally {
      setIsSavingQa(false);
    }
  };

  const handleDeleteQa = async (qa: HelpdeskLearnedQa) => {
    await deleteLearnedQa(qa.id, isSuperAdmin);
    const nextList = learnedQas.filter((item) => item.id !== qa.id);
    setLearnedQas(nextList);
    onLearnedQasChanged?.(nextList);
    void logAdminAction({
      action: 'helpdesk_qa_deleted',
      targetType: 'platform_settings',
      targetId: qa.id,
      metadata: { questionPattern: qa.questionPattern },
    });
  };

  return (
    <div id="platform-helpdesk-learning-panel" className="space-y-5">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Questions Logged
          </div>
          <div className="text-2xl font-bold font-mono text-slate-900 dark:text-white mt-1">
            {summary.totalQueries}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {summary.geminiAnsweredCount} answered by Gemini AI
          </div>
        </div>

        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Helpful Rating
          </div>
          <div className="text-2xl font-bold font-mono text-emerald-700 dark:text-emerald-400 mt-1">
            {summary.helpfulRatePct}%
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {summary.helpfulCount} 👍 · {summary.unhelpfulCount} 👎 improve
          </div>
        </div>

        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Feature Requests
          </div>
          <div className="text-2xl font-bold font-mono text-amber-700 dark:text-amber-400 mt-1">
            {summary.featureRequests.length}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Auto-detected “what users want”
          </div>
        </div>

        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Learned Q&amp;As Active
          </div>
          <div className="text-2xl font-bold font-mono text-slate-900 dark:text-white mt-1">
            {learnedQas.filter((q) => q.active).length}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Injected into Gemini grounding live
          </div>
        </div>
      </div>

      {/* Sub-Tabs & Refresh */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
          <button
            type="button"
            onClick={() => setSubTab('logs')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
              subTab === 'logs'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            All User Questions ({logs.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('feature-requests')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer inline-flex items-center gap-1.5 ${
              subTab === 'feature-requests'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <Lightbulb className="w-3.5 h-3.5 text-amber-600" />
            <span>What Users Want ({summary.featureRequests.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('learned-qa')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer inline-flex items-center gap-1.5 ${
              subTab === 'learned-qa'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-orange-600" />
            <span>Teach Helpdesk ({learnedQas.length})</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => void loadData()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {notice && (
        <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 px-4 py-2.5 text-xs font-semibold text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* TAB 1: ALL USER QUESTIONS & HOTSPOTS */}
      {subTab === 'logs' && (
        <div className="space-y-4">
          {summary.topViews.length > 0 && (
            <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Top Screens Where Users Ask for Help
              </div>
              <div className="flex flex-wrap gap-2">
                {summary.topViews.map((v) => (
                  <span
                    key={v.view}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200"
                  >
                    <span>{v.view}</span>
                    <span className="font-mono text-orange-700 dark:text-orange-400">{v.count}</span>
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-bold text-slate-900 dark:text-white">
                Anonymised Natural-Language Queries
              </div>
              <div className="flex items-center gap-1 flex-wrap">
                {(['all', 'how_to', 'button_lookup', 'navigation', 'troubleshooting', 'feature_request'] as const).map(
                  (intent) => (
                    <button
                      key={intent}
                      type="button"
                      onClick={() => setIntentFilter(intent)}
                      className={`px-2 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                        intentFilter === intent
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {intent === 'all' ? 'All' : INTENT_META[intent].label}
                    </button>
                  )
                )}
              </div>
            </div>

            {filteredLogs.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                No user helpdesk questions logged yet. Questions asked via the floating Ask Helpdesk AI widget appear here automatically.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold uppercase text-slate-500">
                      <th className="py-2.5 px-4">Question</th>
                      <th className="py-2.5 px-4">Intent</th>
                      <th className="py-2.5 px-4">Screen / Role</th>
                      <th className="py-2.5 px-4">Feedback</th>
                      <th className="py-2.5 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredLogs.map((log) => {
                      const meta = INTENT_META[log.intent] || INTENT_META.how_to;
                      return (
                        <tr key={log.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                          <td className="py-3 px-4 font-medium text-slate-900 dark:text-white max-w-md">
                            <div>{log.question}</div>
                            <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                              {log.answeredBy === 'gemini' ? 'Gemini AI' : 'Knowledge Graph'} ·{' '}
                              {new Date(log.createdAt).toLocaleString('en-GB')}
                            </div>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <span
                              className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold border ${meta.badgeClass}`}
                            >
                              {meta.label}
                            </span>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap text-slate-600 dark:text-slate-300">
                            <div className="font-mono text-[11px]">{log.currentView}</div>
                            <div className="text-[10px] text-slate-400">{log.userRole}</div>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            {log.feedback === 'helpful' ? (
                              <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                                <ThumbsUp className="w-3.5 h-3.5" /> Helpful
                              </span>
                            ) : log.feedback === 'unhelpful' ? (
                              <span className="inline-flex items-center gap-1 text-amber-700 font-semibold">
                                <ThumbsDown className="w-3.5 h-3.5" /> Needs Work
                              </span>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => handlePrefillTeachFromLog(log)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-orange-50 text-xs font-semibold text-slate-800 dark:text-slate-100 cursor-pointer"
                            >
                              <MessageSquarePlus className="w-3.5 h-3.5 text-orange-600" />
                              <span>Teach Answer</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: FEATURE REQUESTS ("WHAT USERS WANT") */}
      {subTab === 'feature-requests' && (
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Detected Feature Requests &amp; Unanswered Gaps
            </h3>
            <p className="text-xs text-slate-500">
              Automatically surfaces what users ask for (“Can we add…”, “Wish we had…”) alongside answers rated “Improve”.
            </p>
          </div>
          {summary.featureRequests.length === 0 && summary.needsAttention.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500">
              No feature requests or low-rated answers logged yet.
            </div>
          ) : (
            <div className="space-y-2.5">
              {[...summary.featureRequests, ...summary.needsAttention]
                .filter((v, idx, arr) => arr.findIndex((a) => a.id === v.id) === idx)
                .map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 p-3.5 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                            INTENT_META[item.intent].badgeClass
                          }`}
                        >
                          {INTENT_META[item.intent].label}
                        </span>
                        <span className="text-[11px] font-mono text-slate-500">
                          {item.currentView} · {item.userRole}
                        </span>
                      </div>
                      <div className="text-xs font-semibold text-slate-900 dark:text-white">
                        “{item.question}”
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handlePrefillTeachFromLog(item)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 cursor-pointer shrink-0"
                    >
                      <MessageSquarePlus className="w-3.5 h-3.5 text-orange-400" />
                      <span>Teach Curated Answer</span>
                    </button>
                  </div>
                ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: TEACH HELPDESK (CURATED LEARNED Q&As) */}
      {subTab === 'learned-qa' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <form
            onSubmit={(e) => void handleSaveQa(e)}
            className="lg:col-span-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3.5"
          >
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-orange-600" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {editingQaId ? 'Edit Learned Answer' : 'Teach Helpdesk & Gemini a New Answer'}
              </h3>
            </div>
            <p className="text-xs text-slate-500">
              Approved entries are saved in Firestore (<code>helpdesk_learned_qa</code>) and injected directly into Gemini’s grounding context and the matching Helpdesk section.
            </p>

            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                Question Pattern
              </span>
              <input
                type="text"
                required
                value={questionPattern}
                onChange={(e) => setQuestionPattern(e.target.value)}
                placeholder="e.g. How do we export a statutory pack for Ofsted?"
                className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
              />
            </label>

            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                Linked Helpdesk Section
              </span>
              <select
                value={sectionId}
                onChange={(e) => setSectionId(e.target.value)}
                className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
              >
                {HELPDESK_SECTIONS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.number}. {s.shortTitle}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                Keywords (comma-separated)
              </span>
              <input
                type="text"
                value={keywordsText}
                onChange={(e) => setKeywordsText(e.target.value)}
                placeholder="ofsted, statutory pack, export, audit bundle"
                className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
              />
            </label>

            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                Approved Answer (British English)
              </span>
              <textarea
                rows={4}
                required
                value={answerText}
                onChange={(e) => setAnswerText(e.target.value)}
                placeholder="Write the exact button steps and module connections..."
                className="w-full p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
              />
            </label>

            <button
              type="submit"
              disabled={isSavingQa}
              className="w-full h-9 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isSavingQa ? 'Saving...' : editingQaId ? 'Update Learned Answer' : 'Approve & Teach Helpdesk'}</span>
            </button>
          </form>

          <div className="lg:col-span-7 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Active Learned Q&amp;As ({learnedQas.length})
            </h3>
            <div className="space-y-2.5">
              {learnedQas.map((qa) => (
                <div
                  key={qa.id}
                  className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 p-3.5 space-y-1.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-xs font-bold text-slate-900 dark:text-white">
                      {qa.questionPattern}
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleDeleteQa(qa)}
                      aria-label={`Delete ${qa.questionPattern}`}
                      className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {qa.answer}
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[10px] text-slate-400">
                    {qa.sectionId && (
                      <span className="px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono text-slate-600 dark:text-slate-300">
                        {qa.sectionId}
                      </span>
                    )}
                    {qa.keywords.map((kw) => (
                      <span key={kw} className="px-1.5 py-0.5 rounded bg-slate-200/60 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                        #{kw}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
