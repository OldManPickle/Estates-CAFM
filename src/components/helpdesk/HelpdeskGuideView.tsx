import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Building2,
  CalendarRange,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  Compass,
  Database,
  ExternalLink,
  History,
  Home,
  Info,
  LifeBuoy,
  PhoneCall,
  Search,
  Smartphone,
  TableProperties,
  UserCog,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import {
  HELPDESK_CATEGORIES,
  HELPDESK_SECTION_GUIDES,
  getHelpdeskSectionById,
  getTotalDocumentedControlsCount,
  type ControlKind,
  type HelpdeskCategory,
  type HelpdeskControlGuide,
  type HelpdeskSectionGuide,
  type HelpdeskSectionId,
} from '../../data/helpdeskSectionGuides';
import type { NavSectionId } from '../../utils/navigationLayout';
import { HelpdeskControlScreenshot, SectionInterfaceMap } from './HelpdeskControlScreenshot';

interface HelpdeskGuideViewProps {
  onNavigateToSection: (target: NavSectionId | 'customize-nav') => void;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  isDemoMode: boolean;
  initialSectionId?: HelpdeskSectionId | null;
  embedded?: boolean;
  onOpenAiHelpdesk?: (initialPrompt?: string) => void;
}

type ControlFilterBucket = 'all' | 'buttons' | 'dropdowns' | 'tabs-filters';

function renderSectionIcon(id: HelpdeskSectionId, className = 'w-4 h-4 shrink-0') {
  switch (id) {
    case 'top-bar':
      return <Compass className={className} />;
    case 'home':
      return <Home className={className} />;
    case 'table':
      return <TableProperties className={className} />;
    case 'ppm-schedule':
      return <CalendarRange className={className} />;
    case 'reactive':
      return <Wrench className={className} />;
    case 'callouts':
      return <PhoneCall className={className} />;
    case 'audit-trail':
      return <ClipboardCheck className={className} />;
    case 'my-jobs':
      return <ClipboardList className={className} />;
    case 'risk-intelligence':
      return <Activity className={className} />;
    case 'contractors':
      return <Users className={className} />;
    case 'occupant-portal':
      return <Smartphone className={className} />;
    case 'data-hub':
      return <Database className={className} />;
    case 'changelog':
      return <History className={className} />;
    case 'users':
      return <UserCog className={className} />;
    case 'companies':
      return <Building2 className={className} />;
    default:
      return <LifeBuoy className={className} />;
  }
}

function matchesControlBucket(kind: ControlKind, bucket: ControlFilterBucket): boolean {
  if (bucket === 'all') return true;
  if (bucket === 'buttons') return kind === 'Button';
  if (bucket === 'dropdowns') return kind === 'Dropdown Menu';
  return kind === 'Segmented Tabs' || kind === 'Search & Filter' || kind === 'Interactive Matrix' || kind === 'Form Control';
}

export const HelpdeskGuideView: React.FC<HelpdeskGuideViewProps> = ({
  onNavigateToSection,
  isAdmin,
  isSuperAdmin,
  isDemoMode,
  initialSectionId = null,
  embedded = false,
  onOpenAiHelpdesk,
}) => {
  const [selectedSectionId, setSelectedSectionId] = useState<HelpdeskSectionId | null>(initialSectionId);
  const [selectedCategory, setSelectedCategory] = useState<HelpdeskCategory | 'All'>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [aiQuestion, setAiQuestion] = useState('');
  const [controlFilter, setControlFilter] = useState<ControlFilterBucket>('all');
  const [highlightedControlId, setHighlightedControlId] = useState<string | null>(null);
  const [pendingScrollControlId, setPendingScrollControlId] = useState<string | null>(null);

  const containerTopRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (initialSectionId) {
      setSelectedSectionId(initialSectionId);
    }
  }, [initialSectionId]);

  const totalControlsCount = useMemo(() => getTotalDocumentedControlsCount(), []);

  const activeSection: HelpdeskSectionGuide | null = useMemo(
    () => (selectedSectionId ? getHelpdeskSectionById(selectedSectionId) || null : null),
    [selectedSectionId]
  );

  const activeSectionIndex = useMemo(() => {
    if (!selectedSectionId) return -1;
    return HELPDESK_SECTION_GUIDES.findIndex((section) => section.id === selectedSectionId);
  }, [selectedSectionId]);

  const previousSection =
    activeSectionIndex > 0 ? HELPDESK_SECTION_GUIDES[activeSectionIndex - 1] : null;
  const nextSection =
    activeSectionIndex >= 0 && activeSectionIndex < HELPDESK_SECTION_GUIDES.length - 1
      ? HELPDESK_SECTION_GUIDES[activeSectionIndex + 1]
      : null;

  const canOpenLiveSection = (target?: NavSectionId | 'customize-nav'): boolean => {
    if (!target) return false;
    if (target === 'companies') return !isDemoMode && isSuperAdmin;
    if (target === 'users') return !isDemoMode && isAdmin;
    return true;
  };

  const scrollToTop = () => {
    if (containerTopRef.current) {
      containerTopRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleOpenSection = (sectionId: HelpdeskSectionId, focusControlId?: string) => {
    setSelectedSectionId(sectionId);
    setControlFilter('all');
    if (focusControlId) {
      setPendingScrollControlId(focusControlId);
      setHighlightedControlId(focusControlId);
    } else {
      setPendingScrollControlId(null);
      setHighlightedControlId(null);
      scrollToTop();
    }
  };

  const handleBackToOverview = () => {
    setSelectedSectionId(null);
    setControlFilter('all');
    setHighlightedControlId(null);
    setPendingScrollControlId(null);
    scrollToTop();
  };

  const handleJumpToControl = (controlId: string) => {
    setControlFilter('all');
    setHighlightedControlId(controlId);
    setPendingScrollControlId(controlId);
  };

  useEffect(() => {
    if (!pendingScrollControlId) return;
    const timer = window.setTimeout(() => {
      const el = document.getElementById(`helpdesk-control-${pendingScrollControlId}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      setPendingScrollControlId(null);
    }, 60);
    return () => window.clearTimeout(timer);
  }, [pendingScrollControlId, selectedSectionId, controlFilter]);

  useEffect(() => {
    if (!highlightedControlId) return;
    const clearTimer = window.setTimeout(() => {
      setHighlightedControlId(null);
    }, 3200);
    return () => window.clearTimeout(clearTimer);
  }, [highlightedControlId]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredOverviewSections = useMemo(() => {
    return HELPDESK_SECTION_GUIDES.filter((section) => {
      if (selectedCategory !== 'All' && section.category !== selectedCategory) {
        return false;
      }
      if (!normalizedQuery) return true;
      const inSection =
        section.title.toLowerCase().includes(normalizedQuery) ||
        section.shortTitle.toLowerCase().includes(normalizedQuery) ||
        section.tagline.toLowerCase().includes(normalizedQuery) ||
        section.overview.toLowerCase().includes(normalizedQuery) ||
        section.category.toLowerCase().includes(normalizedQuery);
      if (inSection) return true;
      return section.controls.some(
        (ctrl) =>
          ctrl.name.toLowerCase().includes(normalizedQuery) ||
          ctrl.kind.toLowerCase().includes(normalizedQuery) ||
          ctrl.whatItDoes.toLowerCase().includes(normalizedQuery) ||
          ctrl.screenshot.dropdownOptions?.some(
            (opt) =>
              opt.label.toLowerCase().includes(normalizedQuery) ||
              (opt.detail && opt.detail.toLowerCase().includes(normalizedQuery))
          )
      );
    });
  }, [selectedCategory, normalizedQuery]);

  const matchingControlResults = useMemo(() => {
    if (!normalizedQuery) return [];
    const matches: Array<{ section: HelpdeskSectionGuide; control: HelpdeskControlGuide }> = [];
    for (const section of HELPDESK_SECTION_GUIDES) {
      if (selectedCategory !== 'All' && section.category !== selectedCategory) continue;
      for (const control of section.controls) {
        const isMatch =
          control.name.toLowerCase().includes(normalizedQuery) ||
          control.kind.toLowerCase().includes(normalizedQuery) ||
          control.locationLabel.toLowerCase().includes(normalizedQuery) ||
          control.whatItDoes.toLowerCase().includes(normalizedQuery) ||
          control.howToUse.some((step) => step.toLowerCase().includes(normalizedQuery)) ||
          Boolean(
            control.screenshot.dropdownOptions?.some(
              (opt) =>
                opt.label.toLowerCase().includes(normalizedQuery) ||
                (opt.detail && opt.detail.toLowerCase().includes(normalizedQuery))
            )
          );
        if (isMatch) {
          matches.push({ section, control });
        }
      }
    }
    return matches;
  }, [normalizedQuery, selectedCategory]);

  const activeSectionControls = useMemo(() => {
    if (!activeSection) return [];
    return activeSection.controls.filter((control) => matchesControlBucket(control.kind, controlFilter));
  }, [activeSection, controlFilter]);

  const activeSectionCounts = useMemo(() => {
    if (!activeSection) {
      return { all: 0, buttons: 0, dropdowns: 0, tabsFilters: 0 };
    }
    return {
      all: activeSection.controls.length,
      buttons: activeSection.controls.filter((c) => matchesControlBucket(c.kind, 'buttons')).length,
      dropdowns: activeSection.controls.filter((c) => matchesControlBucket(c.kind, 'dropdowns')).length,
      tabsFilters: activeSection.controls.filter((c) => matchesControlBucket(c.kind, 'tabs-filters')).length,
    };
  }, [activeSection]);

  return (
    <div ref={containerTopRef} className={`space-y-6 ${embedded ? '' : 'pb-12'}`}>
      {/* Mobile Section Switcher */}
      <div className="lg:hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 flex flex-col gap-2">
        <label
          htmlFor="helpdesk-mobile-section-select"
          className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400"
        >
          Jump to Section Guide
        </label>
        <select
          id="helpdesk-mobile-section-select"
          value={selectedSectionId ?? '__overview__'}
          onChange={(e) => {
            const val = e.target.value;
            if (val === '__overview__') {
              handleBackToOverview();
            } else {
              handleOpenSection(val as HelpdeskSectionId);
            }
          }}
          className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="__overview__">All Sections Overview ({HELPDESK_SECTION_GUIDES.length} sections)</option>
          {HELPDESK_CATEGORIES.map((category) => (
            <optgroup key={category} label={category}>
              {HELPDESK_SECTION_GUIDES.filter((s) => s.category === category).map((section) => (
                <option key={section.id} value={section.id}>
                  {section.shortTitle} ({section.controls.length} controls)
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </div>

      {/* Main Two-Column Documentation Layout */}
      <div className="flex flex-col lg:flex-row gap-6 items-start">
        {/* Desktop Left Navigation Rail */}
        <aside
          aria-label="Helpdesk sections"
          className="hidden lg:block w-[264px] shrink-0 sticky top-20 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden"
        >
          <div className="p-3 border-b border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={handleBackToOverview}
              className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                selectedSectionId === null
                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                  : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <span className="inline-flex items-center gap-2">
                <LifeBuoy className="w-4 h-4 shrink-0" />
                <span>All Sections Overview</span>
              </span>
              <span className="font-mono tabular-nums text-[11px] opacity-75">
                {HELPDESK_SECTION_GUIDES.length}
              </span>
            </button>
          </div>

          <div className="p-3 space-y-4 max-h-[calc(100vh-11rem)] overflow-y-auto">
            {HELPDESK_CATEGORIES.map((category) => {
              const items = HELPDESK_SECTION_GUIDES.filter((s) => s.category === category);
              return (
                <div key={category} className="space-y-1">
                  <div className="px-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                    {category}
                  </div>
                  <nav className="space-y-0.5">
                    {items.map((section) => {
                      const isActive = selectedSectionId === section.id;
                      return (
                        <button
                          key={section.id}
                          type="button"
                          onClick={() => handleOpenSection(section.id)}
                          className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-left text-xs transition-colors cursor-pointer ${
                            isActive
                              ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-800 dark:text-blue-200 font-semibold'
                              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white font-medium'
                          }`}
                        >
                          <span className="inline-flex items-center gap-2 min-w-0">
                            <span
                              className={
                                isActive
                                  ? 'text-blue-700 dark:text-blue-300'
                                  : 'text-slate-400 dark:text-slate-500'
                              }
                            >
                              {renderSectionIcon(section.id, 'w-3.5 h-3.5 shrink-0')}
                            </span>
                            <span className="truncate">{section.shortTitle}</span>
                          </span>
                          <span className="font-mono tabular-nums text-[11px] text-slate-400 dark:text-slate-500 shrink-0">
                            {section.controls.length}
                          </span>
                        </button>
                      );
                    })}
                  </nav>
                </div>
              );
            })}
          </div>
        </aside>

        {/* Main Workspace Content */}
        <main className="min-w-0 flex-1 space-y-6">
          {activeSection === null ? (
            /* =============================================================== */
            /* HELPDESK OVERVIEW PAGE (ALL 14 SECTIONS + GLOBAL CONTROL SEARCH) */
            /* =============================================================== */
            <>
              <header className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
                <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
                  <div className="space-y-1.5 max-w-2xl">
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                      {HELPDESK_SECTION_GUIDES.length} Sections · {totalControlsCount} Buttons & Dropdown Menus · Annotated UI Screenshots
                    </p>
                    {embedded ? (
                      <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">
                        Helpdesk & Section Reference
                      </h2>
                    ) : (
                      <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">
                        Helpdesk & Section Reference
                      </h1>
                    )}
                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      Every workspace section has its own dedicated page explaining what the section does, what each button and dropdown menu controls, how to use it step by step, and an annotated screenshot showing where it appears.
                    </p>
                  </div>
                </div>

                {/* AI Helpdesk Natural-Language Guide Bar */}
                {onOpenAiHelpdesk && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const trimmed = aiQuestion.trim();
                      onOpenAiHelpdesk(trimmed || undefined);
                      if (trimmed) setAiQuestion('');
                    }}
                    className="rounded-xl border border-orange-200/80 dark:border-orange-900/60 bg-orange-50/50 dark:bg-orange-950/20 p-3.5 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-orange-600 text-white shrink-0">
                          <Compass className="w-3.5 h-3.5" />
                        </span>
                        <div>
                          <h3 className="text-xs font-semibold text-slate-900 dark:text-white">
                            Ask Helpdesk to Guide You Live
                          </h3>
                          <p className="text-[11px] text-slate-600 dark:text-slate-400">
                            Ask in plain English — it answers, opens the right screen, and highlights the button to click.
                          </p>
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        value={aiQuestion}
                        onChange={(e) => setAiQuestion(e.target.value)}
                        placeholder='e.g. "How do I assign a job to another user?" or "Find overdue boilers"'
                        className="flex-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-orange-500"
                      />
                      <button
                        type="submit"
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold transition-colors cursor-pointer shrink-0"
                      >
                        <span>Ask & Guide Me</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </form>
                )}

                {/* Live Search Bar */}
                <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="helpdesk-global-search"
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search any section, button, dropdown menu, or update (e.g. Audit Trail, Sidebar, SFG20, QR, Export)..."
                      className="w-full pl-10 pr-9 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white dark:focus:bg-slate-900 transition-colors"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        aria-label="Clear helpdesk search"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Category Filter Tabs */}
                <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-100 dark:border-slate-800">
                  {(['All', ...HELPDESK_CATEGORIES] as const).map((category) => {
                    const isActive = selectedCategory === category;
                    const count =
                      category === 'All'
                        ? HELPDESK_SECTION_GUIDES.length
                        : HELPDESK_SECTION_GUIDES.filter((s) => s.category === category).length;
                    return (
                      <button
                        key={category}
                        type="button"
                        onClick={() => setSelectedCategory(category)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                          isActive
                            ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                            : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        {category}{' '}
                        <span className="font-mono tabular-nums opacity-70 ml-0.5">{count}</span>
                      </button>
                    );
                  })}
                </div>
              </header>

              {/* Recent Platform Updates Quick-Jump Strip */}
              {!normalizedQuery && selectedCategory === 'All' && (
                <section
                  aria-label="Recent platform updates"
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3.5"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div>
                      <h2 className="text-xs font-semibold uppercase tracking-wider text-[#EA580C] dark:text-orange-400">
                        Recent Platform Updates
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Jump straight to annotated guides for the newest workflow upgrades across Estates CAFM.
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <button
                      type="button"
                      onClick={() => handleOpenSection('audit-trail')}
                      className="group text-left p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-white dark:hover:bg-slate-900 transition-colors cursor-pointer flex flex-col justify-between gap-2"
                    >
                      <div className="space-y-1">
                        <div className="text-xs font-semibold text-slate-900 dark:text-white group-hover:text-[#EA580C] dark:group-hover:text-orange-400 transition-colors">
                          Maintenance &amp; Callout Audit Trail
                        </div>
                        <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-snug">
                          Rank repeat-fault problem plant across PPMs, Callouts &amp; Reactives with 0–100 scores, flags, and CSV export.
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                        <span>Read guide</span>
                        <ArrowRight className="w-3 h-3" />
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleOpenSection('top-bar', 'topbar-slideover-shell')}
                      className="group text-left p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-white dark:hover:bg-slate-900 transition-colors cursor-pointer flex flex-col justify-between gap-2"
                    >
                      <div className="space-y-1">
                        <div className="text-xs font-semibold text-slate-900 dark:text-white group-hover:text-[#EA580C] dark:group-hover:text-orange-400 transition-colors">
                          Universal Slide-Over Sidebars
                        </div>
                        <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-snug">
                          Consistent right-hand inspection &amp; edit panels across all modules with Esc stack closing and full-width toggle.
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                        <span>Read guide</span>
                        <ArrowRight className="w-3 h-3" />
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleOpenSection('top-bar', 'topbar-more-menu')}
                      className="group text-left p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-white dark:hover:bg-slate-900 transition-colors cursor-pointer flex flex-col justify-between gap-2"
                    >
                      <div className="space-y-1">
                        <div className="text-xs font-semibold text-slate-900 dark:text-white group-hover:text-[#EA580C] dark:group-hover:text-orange-400 transition-colors">
                          Compact 5-Tab Bar &amp; + Create
                        </div>
                        <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-snug">
                          Streamlined 5-tab default navigation, grouped More menu, unified + Create button, and drag-and-drop customizer.
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                        <span>Read guide</span>
                        <ArrowRight className="w-3 h-3" />
                      </span>
                    </button>
                  </div>
                </section>
              )}

              {/* Direct Control Matches When Searching */}
              {normalizedQuery && matchingControlResults.length > 0 && (
                <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
                  <div className="px-5 py-3 bg-slate-50 dark:bg-slate-950/70 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                    <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                      Matching Buttons & Dropdown Menus
                    </h2>
                    <span className="font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400">
                      {matchingControlResults.length} results
                    </span>
                  </div>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {matchingControlResults.slice(0, 12).map(({ section, control }) => (
                      <button
                        key={`${section.id}-${control.id}`}
                        type="button"
                        onClick={() => handleOpenSection(section.id, control.id)}
                        className="w-full px-5 py-3.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors flex items-start justify-between gap-4 cursor-pointer"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <span className="text-sm font-semibold text-slate-900 dark:text-white">
                              {control.name}
                            </span>
                            <span className="text-xs text-slate-500 dark:text-slate-400">
                              {section.shortTitle} · {control.kind}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                            {control.whatItDoes}
                          </p>
                        </div>
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 shrink-0 mt-0.5">
                          <span>View screenshot</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </span>
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {/* Section Directory Cards */}
              {filteredOverviewSections.length === 0 ? (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center space-y-2">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    No matching sections or controls found
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Try searching for a broader term like &ldquo;PPM&rdquo;, &ldquo;Dropdown&rdquo;, &ldquo;QR&rdquo;, &ldquo;Engineer&rdquo;, or clear the category filter.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setSelectedCategory('All');
                    }}
                    className="mt-2 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-slate-900 dark:bg-white text-white dark:text-slate-900 cursor-pointer"
                  >
                    Reset Filters
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {filteredOverviewSections.map((section) => (
                    <button
                      key={section.id}
                      type="button"
                      onClick={() => handleOpenSection(section.id)}
                      className="group text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-slate-50/40 dark:hover:bg-slate-900/80 transition-colors flex flex-col justify-between gap-4 cursor-pointer"
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-3 min-w-0">
                            <div className="w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex items-center justify-center text-slate-700 dark:text-slate-200 shrink-0 group-hover:border-slate-300 dark:group-hover:border-slate-700">
                              {renderSectionIcon(section.id, 'w-4 h-4')}
                            </div>
                            <div className="min-w-0">
                              <h2 className="text-base font-semibold text-slate-900 dark:text-white leading-snug group-hover:text-blue-700 dark:group-hover:text-blue-400 transition-colors">
                                {section.title}
                              </h2>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                                {section.category} · {section.controls.length} controls
                                {section.accessLevel ? ` · ${section.accessLevel}` : ''}
                              </p>
                            </div>
                          </div>
                          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-slate-900 dark:group-hover:text-white group-hover:translate-x-0.5 transition-all shrink-0 mt-1" />
                        </div>

                        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                          {section.tagline}
                        </p>
                      </div>

                      <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                          Documented buttons & menus
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-2">
                          {section.controls.map((c) => c.name).join(' · ')}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </>
          ) : (
            /* =============================================================== */
            /* DEDICATED SECTION GUIDE PAGE                                     */
            /* =============================================================== */
            <>
              {/* Breadcrumb & Live Section Jump Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 min-w-0">
                  <button
                    type="button"
                    onClick={handleBackToOverview}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>All Sections</span>
                  </button>
                  <span className="text-xs text-slate-400 dark:text-slate-500">/</span>
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300 truncate">
                    {activeSection.shortTitle}
                  </span>
                </div>

                {activeSection.liveNavTarget && canOpenLiveSection(activeSection.liveNavTarget) && (
                  <button
                    type="button"
                    onClick={() => onNavigateToSection(activeSection.liveNavTarget!)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#EA580C] hover:bg-[#DC2626] text-white text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <span>Open Live {activeSection.shortTitle}</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Section Summary Header Card */}
              <header className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
                <div className="flex items-start gap-4">
                  <div className="w-11 h-11 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex items-center justify-center text-slate-800 dark:text-slate-100 shrink-0">
                    {renderSectionIcon(activeSection.id, 'w-5 h-5')}
                  </div>
                  <div className="min-w-0 space-y-1.5">
                    <p className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {activeSection.category} · {activeSection.controls.length} Documented Controls
                      {activeSection.accessLevel ? ` · ${activeSection.accessLevel}` : ''}
                    </p>
                    {embedded ? (
                      <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
                        {activeSection.title}
                      </h2>
                    ) : (
                      <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
                        {activeSection.title}
                      </h1>
                    )}
                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-3xl">
                      {activeSection.overview}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-5 pt-4 border-t border-slate-100 dark:border-slate-800">
                  <div className="md:col-span-4 space-y-1">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                      Who Uses This Section
                    </div>
                    <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                      {activeSection.whoUsesIt}
                    </p>
                  </div>

                  <div className="md:col-span-8 space-y-1.5">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                      Key Outcomes
                    </div>
                    <ul className="space-y-1.5">
                      {activeSection.keyOutcomes.map((outcome, index) => (
                        <li
                          key={index}
                          className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-200 leading-relaxed"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                          <span>{outcome}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </header>

              {/* Interactive Section Interface Map */}
              <SectionInterfaceMap
                sectionTitle={activeSection.shortTitle}
                controls={activeSection.controls}
                activeControlId={highlightedControlId}
                onSelectControl={handleJumpToControl}
              />

              {/* Control Type Filter Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Buttons, Dropdown Menus & Controls Reference
                </h2>
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { key: 'all', label: 'All Controls', count: activeSectionCounts.all },
                      { key: 'buttons', label: 'Buttons', count: activeSectionCounts.buttons },
                      { key: 'dropdowns', label: 'Dropdown Menus', count: activeSectionCounts.dropdowns },
                      { key: 'tabs-filters', label: 'Tabs & Filters', count: activeSectionCounts.tabsFilters },
                    ] as const
                  )
                    .filter((tab) => tab.key === 'all' || tab.count > 0)
                    .map((tab) => {
                      const isActive = controlFilter === tab.key;
                      return (
                        <button
                          key={tab.key}
                          type="button"
                          onClick={() => setControlFilter(tab.key)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                            isActive
                              ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                              : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                          }`}
                        >
                          {tab.label}{' '}
                          <span className="font-mono tabular-nums opacity-70 ml-0.5">{tab.count}</span>
                        </button>
                      );
                    })}
                </div>
              </div>

              {/* Individual Control Guides + Annotated Screenshots */}
              <div className="space-y-4">
                {activeSectionControls.map((control) => {
                  const fullIndex = activeSection.controls.findIndex((c) => c.id === control.id);
                  const isHighlighted = highlightedControlId === control.id;

                  return (
                    <article
                      key={control.id}
                      id={`helpdesk-control-${control.id}`}
                      className={`rounded-xl border bg-white dark:bg-slate-900 p-5 sm:p-6 transition-all ${
                        isHighlighted
                          ? 'border-[#EA580C] ring-2 ring-[#EA580C]/25'
                          : 'border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                        {/* Left Column: Control Documentation */}
                        <div className="xl:col-span-6 space-y-4">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2.5">
                              <span className="font-mono tabular-nums text-xs font-semibold text-[#EA580C]">
                                {String(fullIndex + 1).padStart(2, '0')}
                              </span>
                              <h3 className="text-base font-semibold text-slate-900 dark:text-white leading-snug">
                                {control.name}
                              </h3>
                            </div>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              {control.kind} · {control.locationLabel}
                              {control.accessNote ? ` · ${control.accessNote}` : ''}
                            </p>
                          </div>

                          <div className="space-y-1">
                            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                              What It Does
                            </div>
                            <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                              {control.whatItDoes}
                            </p>
                          </div>

                          <div className="space-y-2">
                            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                              How To Use It
                            </div>
                            <ol className="space-y-2">
                              {control.howToUse.map((step, stepIndex) => (
                                <li
                                  key={stepIndex}
                                  className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-200 leading-relaxed"
                                >
                                  <span className="font-mono tabular-nums text-[11px] font-semibold text-slate-400 dark:text-slate-500 shrink-0 mt-0.5">
                                    {stepIndex + 1}.
                                  </span>
                                  <span>{step}</span>
                                </li>
                              ))}
                            </ol>
                          </div>

                          {control.tip && (
                            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 flex items-start gap-2.5">
                              <Info className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                                <span className="font-semibold text-slate-800 dark:text-slate-100">Tip: </span>
                                {control.tip}
                              </p>
                            </div>
                          )}
                        </div>

                        {/* Right Column: Annotated UI Screenshot */}
                        <div className="xl:col-span-6">
                          <HelpdeskControlScreenshot
                            spec={control.screenshot}
                            controlName={control.name}
                          />
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>

              {/* Previous / Next Section Footer Navigation */}
              <footer className="pt-2 grid grid-cols-1 sm:grid-cols-2 gap-3">
                {previousSection ? (
                  <button
                    type="button"
                    onClick={() => handleOpenSection(previousSection.id)}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-left hover:border-slate-300 dark:hover:border-slate-700 transition-colors cursor-pointer"
                  >
                    <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Previous Section</span>
                    </div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-white mt-1">
                      {previousSection.title}
                    </div>
                  </button>
                ) : (
                  <div />
                )}

                {nextSection ? (
                  <button
                    type="button"
                    onClick={() => handleOpenSection(nextSection.id)}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-right hover:border-slate-300 dark:hover:border-slate-700 transition-colors cursor-pointer"
                  >
                    <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      <span>Next Section</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-white mt-1">
                      {nextSection.title}
                    </div>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleBackToOverview}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-right hover:border-slate-300 dark:hover:border-slate-700 transition-colors cursor-pointer"
                  >
                    <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      <span>Back to Directory</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-white mt-1">
                      All {HELPDESK_SECTION_GUIDES.length} Helpdesk Sections
                    </div>
                  </button>
                )}
              </footer>
            </>
          )}
        </main>
      </div>
    </div>
  );
};
