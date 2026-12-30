import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Compass,
  ExternalLink,
  HelpCircle,
  Layers,
  Link2,
  Maximize2,
  MousePointerClick,
  Search,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import {
  HELPDESK_CATEGORIES,
  HELPDESK_SECTIONS,
  HELPDESK_SECTION_MAP,
  type HelpdeskRoleTag,
  type HelpdeskScreenshot,
  type HelpdeskSectionDoc,
} from '../../data/helpdeskKnowledgeBase';
import {
  isRoleAllowed,
  searchHelpdeskKnowledge,
  type HelpdeskLearnedQa,
} from '../../utils/helpdeskEngine';
import type { AppViewId } from '../../utils/rbac';

export interface HelpdeskViewProps {
  initialSectionId?: string | null;
  userRole: HelpdeskRoleTag;
  learnedQas?: HelpdeskLearnedQa[];
  onNavigateToView?: (view: AppViewId) => void;
  onOpenFloatingAssistant?: (prefillQuestion?: string) => void;
}

const ROLE_LABELS: Record<HelpdeskRoleTag, string> = {
  admin: 'Admin',
  manager: 'Manager',
  engineer: 'Engineer',
  standard_user: 'Standard User',
  super_admin: 'Super Admin',
};

export const HelpdeskView: React.FC<HelpdeskViewProps> = ({
  initialSectionId,
  userRole,
  learnedQas = [],
  onNavigateToView,
  onOpenFloatingAssistant,
}) => {
  const [viewMode, setViewMode] = useState<'guides' | 'button-directory'>('guides');
  const [selectedSectionId, setSelectedSectionId] = useState<string>(
    initialSectionId && HELPDESK_SECTION_MAP[initialSectionId]
      ? initialSectionId
      : HELPDESK_SECTIONS[0].id
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | HelpdeskRoleTag>('all');
  const [lightboxShot, setLightboxShot] = useState<HelpdeskScreenshot | null>(null);

  useEffect(() => {
    if (initialSectionId && HELPDESK_SECTION_MAP[initialSectionId]) {
      setSelectedSectionId(initialSectionId);
      setViewMode('guides');
    }
  }, [initialSectionId]);

  const roleFilteredSections = useMemo(() => {
    if (roleFilter === 'all') return HELPDESK_SECTIONS;
    return HELPDESK_SECTIONS.filter((s) => isRoleAllowed(s.roles, roleFilter));
  }, [roleFilter]);

  const searchResults = useMemo(() => {
    if (!searchQuery.trim()) return null;
    return searchHelpdeskKnowledge(searchQuery, {
      role: roleFilter === 'all' ? undefined : roleFilter,
      learnedQas,
      limit: 16,
    });
  }, [searchQuery, roleFilter, learnedQas]);

  const visibleSections = useMemo<HelpdeskSectionDoc[]>(() => {
    if (!searchResults) return roleFilteredSections;
    return searchResults.sections.map((r) => r.section);
  }, [searchResults, roleFilteredSections]);

  const activeSection = useMemo<HelpdeskSectionDoc>(() => {
    const found = HELPDESK_SECTION_MAP[selectedSectionId];
    if (found && visibleSections.some((s) => s.id === found.id)) return found;
    return visibleSections[0] || HELPDESK_SECTIONS[0];
  }, [selectedSectionId, visibleSections]);

  const allButtonsFlat = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list: Array<{
      section: HelpdeskSectionDoc;
      button: HelpdeskSectionDoc['buttons'][number];
    }> = [];
    for (const sec of roleFilteredSections) {
      for (const btn of sec.buttons) {
        if (roleFilter !== 'all' && !isRoleAllowed(btn.roles, roleFilter)) continue;
        if (q) {
          const hay =
            `${btn.label} ${btn.location} ${btn.action} ${btn.connectsTo.join(' ')} ${sec.title} ${sec.shortTitle}`.toLowerCase();
          if (!hay.includes(q)) continue;
        }
        list.push({ section: sec, button: btn });
      }
    }
    return list;
  }, [roleFilteredSections, roleFilter, searchQuery]);

  const totalButtonCount = useMemo(
    () => HELPDESK_SECTIONS.reduce((sum, s) => sum + s.buttons.length, 0),
    []
  );
  const totalScreenshotCount = useMemo(
    () => HELPDESK_SECTIONS.reduce((sum, s) => sum + s.screenshots.length, 0),
    []
  );

  const sectionLearnedQas = useMemo(
    () => learnedQas.filter((qa) => qa.active && qa.sectionId === activeSection.id),
    [learnedQas, activeSection.id]
  );

  const canOpenTargetView = (viewId?: AppViewId) => {
    if (!viewId || !onNavigateToView) return false;
    if (viewId === 'companies' && userRole !== 'super_admin') return false;
    if (
      (viewId === 'board-presentations' || viewId === 'users' || viewId === 'data-hub') &&
      userRole !== 'admin' &&
      userRole !== 'manager' &&
      userRole !== 'super_admin'
    ) {
      return false;
    }
    return true;
  };

  return (
    <div
      id="helpdesk-full-page"
      className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-5 space-y-5"
    >
      {/* Executive Helpdesk Header */}
      <header className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-2xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-slate-900 dark:bg-orange-500/20 border border-slate-800 dark:border-orange-500/30 text-orange-400 flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono font-semibold uppercase tracking-wider text-orange-700 dark:text-orange-400">
                <span>Estates CAFM Helpdesk</span>
                <span className="text-slate-300 dark:text-slate-700">·</span>
                <span className="text-slate-500 dark:text-slate-400">
                  {HELPDESK_SECTIONS.length} Sections · {totalButtonCount} Documented Buttons ·{' '}
                  {totalScreenshotCount} Live Screenshots
                </span>
              </div>
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
                Visual Operations Manual &amp; Button Reference
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Full-depth documentation showing every screen, every button, how modules connect, and step-by-step workflows — backed by Gemini natural-language AI search.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div
              role="tablist"
              aria-label="Helpdesk view mode"
              className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
            >
              <button
                id="helpdesk-tab-guides"
                type="button"
                role="tab"
                aria-selected={viewMode === 'guides'}
                onClick={() => setViewMode('guides')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  viewMode === 'guides'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Visual Section Guides</span>
              </button>
              <button
                id="helpdesk-tab-buttons"
                type="button"
                role="tab"
                aria-selected={viewMode === 'button-directory'}
                onClick={() => setViewMode('button-directory')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  viewMode === 'button-directory'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <MousePointerClick className="w-3.5 h-3.5 text-orange-600 dark:text-orange-400" />
                <span>All Buttons A–Z ({allButtonsFlat.length})</span>
              </button>
            </div>

            {onOpenFloatingAssistant && (
              <button
                id="helpdesk-open-ai-btn"
                type="button"
                onClick={() => onOpenFloatingAssistant(searchQuery.trim() || undefined)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 dark:bg-[#EA580C] dark:hover:bg-[#C2410C] transition cursor-pointer shadow-xs"
              >
                <Sparkles className="w-3.5 h-3.5 text-orange-400 dark:text-white" />
                <span>Ask Gemini AI</span>
              </button>
            )}
          </div>
        </div>

        {/* Search & Role Filter Strip */}
        <div className="flex flex-col md:flex-row md:items-center gap-3 pt-1">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="helpdesk-search-input"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search any section, button, workflow, or task (e.g. 'split PO', 'annual board pack', 'magic link', 'offline sync')..."
              className="w-full h-10 pl-10 pr-24 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mr-1">
              Role:
            </span>
            {(
              [
                { id: 'all', label: 'All Roles' },
                { id: 'admin', label: 'Admin / Manager' },
                { id: 'engineer', label: 'Engineer' },
                { id: 'standard_user', label: 'Standard User' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setRoleFilter(opt.id)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                  roleFilter === opt.id
                    ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 border-slate-900 dark:border-slate-100'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* VIEW MODE 2: MASTER BUTTON DIRECTORY A-Z */}
      {viewMode === 'button-directory' ? (
        <section
          id="helpdesk-button-directory"
          className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-2xs"
        >
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Complete Button &amp; Action Directory ({allButtonsFlat.length} controls)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Every button across Estates CAFM, where it sits on screen, what happens when clicked, and which modules it connects to.
              </p>
            </div>
          </div>

          {allButtonsFlat.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <HelpCircle className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                No buttons matched “{searchQuery}”.
              </p>
              {onOpenFloatingAssistant && (
                <button
                  type="button"
                  onClick={() => onOpenFloatingAssistant(searchQuery)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-orange-400" />
                  <span>Ask Gemini AI instead</span>
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-950/70 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <th className="py-3 px-4">Button / Control</th>
                    <th className="py-3 px-4">Module &amp; Location</th>
                    <th className="py-3 px-4">What It Does</th>
                    <th className="py-3 px-4">Connects To</th>
                    <th className="py-3 px-4 text-right">Guide</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {allButtonsFlat.map(({ section, button }) => (
                    <tr
                      key={`${section.id}-${button.id}`}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 align-top"
                    >
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-semibold text-slate-900 dark:text-white">
                          <MousePointerClick className="w-3 h-3 text-orange-600 dark:text-orange-400 shrink-0" />
                          <span>{button.label}</span>
                        </span>
                        {button.shortcut && (
                          <div className="mt-1 text-[10px] font-mono text-slate-500">
                            Shortcut: {button.shortcut}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-900 dark:text-white">
                          {section.number}. {section.shortTitle}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {button.location}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-slate-700 dark:text-slate-300 leading-relaxed max-w-md">
                        {button.action}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex flex-wrap gap-1">
                          {button.connectsTo.map((target) => (
                            <span
                              key={target}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-200"
                            >
                              <Link2 className="w-2.5 h-2.5 text-slate-400" />
                              {target}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedSectionId(section.id);
                            setViewMode('guides');
                          }}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-orange-700 dark:text-orange-400 hover:underline cursor-pointer"
                        >
                          <span>View Guide</span>
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : (
        /* VIEW MODE 1: TWO-COLUMN VISUAL SECTION GUIDES */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Category Sidebar */}
          <aside className="lg:col-span-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5 space-y-4 lg:sticky lg:top-20 max-h-[calc(100vh-7rem)] overflow-y-auto">
            {visibleSections.length === 0 ? (
              <div className="p-4 text-center space-y-2">
                <p className="text-xs text-slate-500">No sections match “{searchQuery}”.</p>
                {onOpenFloatingAssistant && (
                  <button
                    type="button"
                    onClick={() => onOpenFloatingAssistant(searchQuery)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-orange-700 hover:underline cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Ask Gemini AI</span>
                  </button>
                )}
              </div>
            ) : (
              HELPDESK_CATEGORIES.map((category) => {
                const items = visibleSections.filter((s) => s.category === category);
                if (items.length === 0) return null;
                return (
                  <div key={category} className="space-y-1">
                    <div className="px-2.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      {category}
                    </div>
                    {items.map((sec) => {
                      const isSelected = sec.id === activeSection.id;
                      return (
                        <button
                          key={sec.id}
                          id={`helpdesk-nav-${sec.id}`}
                          type="button"
                          onClick={() => setSelectedSectionId(sec.id)}
                          className={`w-full text-left px-2.5 py-2 rounded-xl text-xs transition cursor-pointer flex items-center justify-between gap-2 ${
                            isSelected
                              ? 'bg-slate-900 dark:bg-orange-600 text-white font-semibold shadow-2xs'
                              : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                        >
                          <span className="truncate flex items-center gap-2 min-w-0">
                            <span
                              className={`font-mono text-[10px] font-bold shrink-0 ${
                                isSelected ? 'text-orange-400 dark:text-orange-100' : 'text-slate-400'
                              }`}
                            >
                              {sec.number}
                            </span>
                            <span className="truncate">{sec.shortTitle}</span>
                          </span>
                          <span
                            className={`text-[10px] font-mono px-1.5 py-0.5 rounded shrink-0 ${
                              isSelected
                                ? 'bg-white/15 text-white'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                            }`}
                          >
                            {sec.buttons.length}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                );
              })
            )}
          </aside>

          {/* Right Detailed Section Documentation */}
          <main className="lg:col-span-9 space-y-5">
            {/* Section Overview Card */}
            <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1.5 max-w-2xl">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2 py-0.5 rounded-md bg-orange-50 dark:bg-orange-950/60 border border-orange-200 dark:border-orange-800 text-[11px] font-mono font-bold text-orange-700 dark:text-orange-300">
                      Section {activeSection.number}
                    </span>
                    <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      {activeSection.category}
                    </span>
                  </div>
                  <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white tracking-tight">
                    {activeSection.title}
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {activeSection.summary}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {canOpenTargetView(activeSection.viewId) && activeSection.viewId && (
                    <button
                      type="button"
                      onClick={() => onNavigateToView?.(activeSection.viewId!)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-white bg-[#EA580C] hover:bg-[#C2410C] transition cursor-pointer shadow-xs"
                    >
                      <Compass className="w-3.5 h-3.5" />
                      <span>Open Live Section</span>
                      <ExternalLink className="w-3 h-3" />
                    </button>
                  )}
                  {onOpenFloatingAssistant && (
                    <button
                      type="button"
                      onClick={() =>
                        onOpenFloatingAssistant(`Explain how to use ${activeSection.shortTitle}`)
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 transition cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-orange-600 dark:text-orange-400" />
                      <span>Ask AI about this section</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 px-4 py-3 text-xs text-slate-700 dark:text-slate-300 flex flex-wrap items-center justify-between gap-2">
                <span>
                  <strong className="text-slate-900 dark:text-white">Why teams use it:</strong>{' '}
                  {activeSection.purpose}
                </span>
                <div className="flex items-center gap-1 flex-wrap">
                  {activeSection.roles.map((r) => (
                    <span
                      key={r}
                      className="px-2 py-0.5 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[10px] font-semibold text-slate-600 dark:text-slate-300"
                    >
                      {ROLE_LABELS[r]}
                    </span>
                  ))}
                </div>
              </div>
            </section>

            {/* Annotated Live Screenshots */}
            <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Visual Screen Walkthrough ({activeSection.screenshots.length}{' '}
                  {activeSection.screenshots.length === 1 ? 'Screenshot' : 'Screenshots'})
                </h3>
                <span className="text-[11px] text-slate-400">Click any screenshot to enlarge</span>
              </div>

              <div className="space-y-5">
                {activeSection.screenshots.map((shot) => (
                  <div
                    key={shot.src}
                    className="rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-slate-50 dark:bg-slate-950/50"
                  >
                    <div className="px-4 py-3 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold text-slate-900 dark:text-white">
                          {shot.title}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {shot.caption}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setLightboxShot(shot)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition cursor-pointer shrink-0"
                      >
                        <Maximize2 className="w-3 h-3" />
                        <span>Zoom</span>
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => setLightboxShot(shot)}
                      className="block w-full text-left cursor-zoom-in bg-slate-100 dark:bg-slate-950"
                    >
                      <img
                        src={shot.src}
                        alt={shot.title}
                        loading="lazy"
                        className="w-full h-auto max-h-[460px] object-contain mx-auto"
                      />
                    </button>
                    {shot.callouts.length > 0 && (
                      <div className="p-4 grid grid-cols-1 md:grid-cols-3 gap-3 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800">
                        {shot.callouts.map((c) => (
                          <div
                            key={c.num}
                            className="rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200/80 dark:border-slate-800 p-3 flex items-start gap-2.5"
                          >
                            <span className="w-5 h-5 rounded-full bg-slate-900 dark:bg-orange-600 text-white text-[10px] font-mono font-bold flex items-center justify-center shrink-0 mt-0.5">
                              {c.num}
                            </span>
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-slate-900 dark:text-white">
                                {c.label}
                              </div>
                              <div className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed mt-0.5">
                                {c.detail}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>

            {/* Every Button, Action & Cross-Module Connection */}
            <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <MousePointerClick className="w-4 h-4 text-orange-600 dark:text-orange-400" />
                  <span>
                    Every Button, Action &amp; Connection ({activeSection.buttons.length} Controls)
                  </span>
                </h3>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {activeSection.buttons.map((btn) => (
                  <div
                    key={btn.id}
                    className="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-12 gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition"
                  >
                    <div className="md:col-span-4 space-y-1.5">
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-900 dark:text-white">
                        <span>{btn.label}</span>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        Location: <span className="font-medium text-slate-700 dark:text-slate-300">{btn.location}</span>
                      </div>
                      {btn.shortcut && (
                        <div className="text-[10px] font-mono text-orange-700 dark:text-orange-400">
                          Keys: {btn.shortcut}
                        </div>
                      )}
                    </div>
                    <div className="md:col-span-5 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                      {btn.action}
                    </div>
                    <div className="md:col-span-3 space-y-2">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Connects To
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {btn.connectsTo.map((target) => (
                          <span
                            key={target}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-200"
                          >
                            <Link2 className="w-2.5 h-2.5 text-slate-400" />
                            {target}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Step-by-Step Workflows */}
            <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>Step-by-Step User Workflows</span>
              </h3>
              <div className="space-y-4">
                {activeSection.workflows.map((wf) => (
                  <div
                    key={wf.title}
                    className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 p-4 space-y-3"
                  >
                    <div>
                      <div className="text-sm font-bold text-slate-900 dark:text-white">
                        {wf.title}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Outcome: {wf.outcome}
                      </div>
                    </div>
                    <ol className="space-y-2">
                      {wf.steps.map((step, i) => (
                        <li key={i} className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300">
                          <span className="w-5 h-5 rounded-full bg-slate-900 dark:bg-slate-700 text-white text-[10px] font-mono font-bold flex items-center justify-center shrink-0 mt-0.5">
                            {i + 1}
                          </span>
                          <span className="leading-relaxed">{step}</span>
                        </li>
                      ))}
                    </ol>
                  </div>
                ))}
              </div>
            </section>

            {/* Cross-Module Connections + Guardrails */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <Link2 className="w-4 h-4 text-slate-600 dark:text-slate-300" />
                  <span>Connected Sections</span>
                </h3>
                <div className="space-y-2">
                  {activeSection.connections.map((conn) => (
                    <button
                      key={conn.targetSectionId}
                      type="button"
                      onClick={() => setSelectedSectionId(conn.targetSectionId)}
                      className="w-full text-left rounded-xl bg-slate-50 dark:bg-slate-950/60 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 p-3 transition cursor-pointer group"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900 dark:text-white">
                          {conn.targetLabel}
                        </span>
                        <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-orange-600 transition" />
                      </div>
                      <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                        {conn.relationship}
                      </p>
                    </button>
                  ))}
                </div>
              </section>

              <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  <span>Governance, RBAC &amp; Pro Tips</span>
                </h3>
                <ul className="space-y-2.5">
                  {activeSection.tips.map((tip, i) => (
                    <li
                      key={i}
                      className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 p-3 text-xs text-slate-700 dark:text-slate-300 leading-relaxed"
                    >
                      {tip}
                    </li>
                  ))}
                </ul>
              </section>
            </div>

            {/* Learned Q&As taught by Platform Admins for this section */}
            {sectionLearnedQas.length > 0 && (
              <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-orange-700 dark:text-orange-400 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4" />
                  <span>Frequently Asked &amp; Learned Answers</span>
                </h3>
                <div className="space-y-2.5">
                  {sectionLearnedQas.map((qa) => (
                    <div
                      key={qa.id}
                      className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 p-3.5 space-y-1"
                    >
                      <div className="text-xs font-bold text-slate-900 dark:text-white">
                        {qa.questionPattern}
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                        {qa.answer}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </main>
        </div>
      )}

      {/* Fullscreen Screenshot Lightbox */}
      {lightboxShot && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={lightboxShot.title}
          onClick={() => setLightboxShot(null)}
          className="fixed inset-0 z-[90] bg-slate-950/90 backdrop-blur-xs p-4 sm:p-8 flex items-center justify-center"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-6xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-700 overflow-hidden shadow-2xl"
          >
            <div className="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between gap-3">
              <div>
                <div className="text-sm font-bold">{lightboxShot.title}</div>
                <div className="text-xs text-slate-300">{lightboxShot.caption}</div>
              </div>
              <button
                type="button"
                onClick={() => setLightboxShot(null)}
                className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer"
                aria-label="Close screenshot preview"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="bg-slate-100 dark:bg-slate-950 p-3 max-h-[75vh] overflow-auto">
              <img
                src={lightboxShot.src}
                alt={lightboxShot.title}
                className="w-full h-auto rounded-lg"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
