import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Building2,
  CalendarRange,
  Check,
  ChevronDown,
  ClipboardCheck,
  ClipboardList,
  Database,
  Edit3,
  EyeOff,
  GripVertical,
  History,
  LayoutDashboard,
  LayoutPanelTop,
  LifeBuoy,
  Lock,
  Menu,
  PhoneCall,
  RotateCcw,
  SlidersHorizontal,
  Smartphone,
  TableProperties,
  UserCog,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import {
  NAV_SECTION_MAP,
  NavigationLayoutConfig,
  NavSectionId,
  NavZone,
  createCompactNavigationLayout,
  createDefaultNavigationLayout,
  getNavSectionLabel,
  isDefaultNavigationLayout,
  isNavSectionAvailable,
  moveNavSection,
} from '../../utils/navigationLayout';

interface NavigationCustomizerViewProps {
  layout: NavigationLayoutConfig;
  onChangeLayout: (next: NavigationLayoutConfig) => void;
  onDone: () => void;
  currentUserDisplayName: string;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  isDemoMode: boolean;
  hasUser: boolean;
  hasOccupantPortal?: boolean;
}

interface ZoneConfig {
  id: NavZone;
  label: string;
  subtitle: string;
  dotClass: string;
  headerTintClass: string;
  emptyText: string;
}

const ZONES: ZoneConfig[] = [
  {
    id: 'main',
    label: 'Main Navigation Bar',
    subtitle: 'Pinned directly across the top bar (left to right)',
    dotClass: 'bg-[#EA580C]',
    headerTintClass: 'text-slate-900 dark:text-white',
    emptyText: 'At least one section must stay in the Main Bar.',
  },
  {
    id: 'dropdown',
    label: 'More Dropdown Menu',
    subtitle: 'Grouped inside the More ▾ menu (top to bottom)',
    dotClass: 'bg-blue-600',
    headerTintClass: 'text-blue-800 dark:text-blue-300',
    emptyText: 'Drag sections here to keep the top bar clean and uncluttered.',
  },
  {
    id: 'hidden',
    label: 'Hidden Sections',
    subtitle: 'Removed from both the top bar and More menu',
    dotClass: 'bg-slate-400',
    headerTintClass: 'text-slate-600 dark:text-slate-300',
    emptyText: 'Drag seldom-used sections here to hide them from navigation.',
  },
];

const ZONE_ORDER: NavZone[] = ['main', 'dropdown', 'hidden'];

export function renderNavSectionIcon(id: NavSectionId, className = 'w-3.5 h-3.5 shrink-0'): React.ReactNode {
  switch (id) {
    case 'home':
      return <LayoutDashboard className={className} />;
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
    case 'helpdesk':
      return <LifeBuoy className={className} />;
  }
}

function getIconTintClass(id: NavSectionId): string {
  switch (id) {
    case 'reactive':
      return 'bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-400';
    case 'callouts':
    case 'audit-trail':
      return 'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400';
    case 'risk-intelligence':
      return 'bg-cyan-50 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-400';
    case 'contractors':
    case 'data-hub':
    case 'helpdesk':
    case 'changelog':
      return 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400';
    case 'users':
      return 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400';
    case 'companies':
      return 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-400';
    case 'occupant-portal':
    case 'home':
    case 'table':
    case 'ppm-schedule':
      return 'bg-orange-50 dark:bg-orange-950/60 text-[#EA580C] dark:text-orange-400';
    default:
      return 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300';
  }
}

export const NavigationCustomizerView: React.FC<NavigationCustomizerViewProps> = ({
  layout,
  onChangeLayout,
  onDone,
  currentUserDisplayName,
  isAdmin,
  isSuperAdmin,
  isDemoMode,
  hasUser,
  hasOccupantPortal = true,
}) => {
  const [draggedId, setDraggedId] = useState<NavSectionId | null>(null);
  const [dragOverZone, setDragOverZone] = useState<NavZone | null>(null);
  const [dragOverCard, setDragOverCard] = useState<{
    id: NavSectionId;
    position: 'before' | 'after';
  } | null>(null);
  const [recentlyLanded, setRecentlyLanded] = useState<{
    id: NavSectionId;
    zone: NavZone;
    nonce: number;
  } | null>(null);
  const [editingLabelId, setEditingLabelId] = useState<NavSectionId | null>(null);
  const [labelDraft, setLabelDraft] = useState<string>('');
  const [noticeText, setNoticeText] = useState<string | null>(null);

  const landingTimerRef = useRef<number | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (landingTimerRef.current !== null) window.clearTimeout(landingTimerRef.current);
      if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    };
  }, []);

  const availabilityCtx = useMemo(
    () => ({ isAdmin, isSuperAdmin, isDemoMode, hasUser, hasOccupantPortal }),
    [isAdmin, isSuperAdmin, isDemoMode, hasUser, hasOccupantPortal]
  );

  const visibleByZone = useMemo(() => {
    return {
      main: layout.main.filter((id) => isNavSectionAvailable(id, availabilityCtx)),
      dropdown: layout.dropdown.filter((id) => isNavSectionAvailable(id, availabilityCtx)),
      hidden: layout.hidden.filter((id) => isNavSectionAvailable(id, availabilityCtx)),
    };
  }, [layout, availabilityCtx]);

  const draggedSourceZone = useMemo<NavZone | null>(() => {
    if (!draggedId) return null;
    if (layout.main.includes(draggedId)) return 'main';
    if (layout.dropdown.includes(draggedId)) return 'dropdown';
    if (layout.hidden.includes(draggedId)) return 'hidden';
    return null;
  }, [draggedId, layout]);

  const isDefault = useMemo(() => isDefaultNavigationLayout(layout), [layout]);

  const flashNotice = (text: string) => {
    setNoticeText(text);
    if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => {
      setNoticeText(null);
      noticeTimerRef.current = null;
    }, 2600);
  };

  const commitMove = (sectionId: NavSectionId, targetZone: NavZone, targetIndex?: number) => {
    const def = NAV_SECTION_MAP[sectionId];
    if (!def) return;

    if (targetZone === 'hidden' && def.lockedVisible) {
      flashNotice('Home stays visible in either the Main Bar or More menu so you always have a home anchor.');
      return;
    }

    const sourceZone: NavZone | null = layout.main.includes(sectionId)
      ? 'main'
      : layout.dropdown.includes(sectionId)
      ? 'dropdown'
      : layout.hidden.includes(sectionId)
      ? 'hidden'
      : null;

    if (sourceZone === 'main' && targetZone !== 'main' && visibleByZone.main.length <= 1) {
      flashNotice('Keep at least one section pinned in the Main Navigation Bar.');
      return;
    }

    const updated = moveNavSection(layout, sectionId, targetZone, targetIndex);
    if (updated === layout) return;

    onChangeLayout(updated);

    if (landingTimerRef.current !== null) window.clearTimeout(landingTimerRef.current);
    setRecentlyLanded({ id: sectionId, zone: targetZone, nonce: Date.now() });
    landingTimerRef.current = window.setTimeout(() => {
      setRecentlyLanded(null);
      landingTimerRef.current = null;
    }, 520);
  };

  const handleDragStart = (e: React.DragEvent, id: NavSectionId) => {
    setDraggedId(id);
    e.dataTransfer.setData('text/plain', id);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragEnd = () => {
    setDraggedId(null);
    setDragOverZone(null);
    setDragOverCard(null);
  };

  const handleDragOverColumn = (e: React.DragEvent, zoneId: NavZone) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverZone !== zoneId) {
      setDragOverZone(zoneId);
    }
  };

  const handleDragLeaveColumn = (e: React.DragEvent, zoneId: NavZone) => {
    const related = e.relatedTarget as Node | null;
    if (related && e.currentTarget.contains(related)) {
      return;
    }
    if (dragOverZone === zoneId) {
      setDragOverZone(null);
    }
    if (dragOverCard && layout[zoneId].includes(dragOverCard.id)) {
      setDragOverCard(null);
    }
  };

  const handleDragOverCard = (e: React.DragEvent, targetId: NavSectionId, zoneId: NavZone) => {
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverZone !== zoneId) {
      setDragOverZone(zoneId);
    }
    if (draggedId === targetId) {
      setDragOverCard(null);
      return;
    }
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const midpoint = rect.top + rect.height / 2;
    const position: 'before' | 'after' = e.clientY < midpoint ? 'before' : 'after';
    if (!dragOverCard || dragOverCard.id !== targetId || dragOverCard.position !== position) {
      setDragOverCard({ id: targetId, position });
    }
  };

  const handleDropOnCard = (e: React.DragEvent, targetId: NavSectionId, targetZone: NavZone) => {
    e.preventDefault();
    e.stopPropagation();
    const droppedId = (e.dataTransfer.getData('text/plain') || draggedId) as NavSectionId | null;
    const dropPos = dragOverCard?.id === targetId ? dragOverCard.position : 'before';

    setDraggedId(null);
    setDragOverZone(null);
    setDragOverCard(null);

    if (!droppedId || droppedId === targetId || !NAV_SECTION_MAP[droppedId]) return;

    const rawIndex = layout[targetZone].indexOf(targetId);
    if (rawIndex === -1) {
      commitMove(droppedId, targetZone);
      return;
    }
    const insertIndex = dropPos === 'after' ? rawIndex + 1 : rawIndex;
    commitMove(droppedId, targetZone, insertIndex);
  };

  const handleDropOnColumn = (e: React.DragEvent, targetZone: NavZone) => {
    e.preventDefault();
    const droppedId = (e.dataTransfer.getData('text/plain') || draggedId) as NavSectionId | null;
    setDraggedId(null);
    setDragOverZone(null);
    setDragOverCard(null);
    if (!droppedId || !NAV_SECTION_MAP[droppedId]) return;
    commitMove(droppedId, targetZone);
  };

  const handleReorderInZone = (sectionId: NavSectionId, zone: NavZone, direction: -1 | 1) => {
    const visibleList = visibleByZone[zone];
    const visIdx = visibleList.indexOf(sectionId);
    const swapVisIdx = visIdx + direction;
    if (visIdx === -1 || swapVisIdx < 0 || swapVisIdx >= visibleList.length) return;

    const neighborId = visibleList[swapVisIdx];
    const rawTargetIdx = layout[zone].indexOf(neighborId);
    if (rawTargetIdx === -1) return;

    const insertIdx = direction > 0 ? rawTargetIdx + 1 : rawTargetIdx;
    commitMove(sectionId, zone, insertIdx);
  };

  const handleStartEditLabel = (id: NavSectionId) => {
    setEditingLabelId(id);
    setLabelDraft(getNavSectionLabel(id, layout.customLabels));
  };

  const handleSaveLabel = (id: NavSectionId) => {
    const trimmed = labelDraft.trim().slice(0, 28);
    const defaultLabel = NAV_SECTION_MAP[id].defaultLabel;
    const nextLabels = { ...layout.customLabels };
    if (!trimmed || trimmed === defaultLabel) {
      delete nextLabels[id];
    } else {
      nextLabels[id] = trimmed;
    }
    onChangeLayout({
      ...layout,
      customLabels: nextLabels,
      updatedAt: new Date().toISOString(),
    });
    setEditingLabelId(null);
    setLabelDraft('');
  };

  const handleResetDefault = () => {
    onChangeLayout(createDefaultNavigationLayout());
    setEditingLabelId(null);
    flashNotice('Navigation bar restored to default layout.');
  };

  const handleApplyCompactPreset = () => {
    onChangeLayout(createCompactNavigationLayout());
    setEditingLabelId(null);
    flashNotice('Applied Compact Bar preset (4 core tabs in Main Bar).');
  };

  const renderSectionCard = (sectionId: NavSectionId, zone: NavZone, visibleIndex: number, visibleLength: number) => {
    const def = NAV_SECTION_MAP[sectionId];
    if (!def) return null;

    const displayLabel = getNavSectionLabel(sectionId, layout.customLabels);
    const hasCustomLabel = Boolean(layout.customLabels[sectionId]);
    const isDragging = draggedId === sectionId;
    const isEditing = editingLabelId === sectionId;
    const isJustLanded = recentlyLanded?.id === sectionId && recentlyLanded.zone === zone;
    const dropIndicator = dragOverCard?.id === sectionId ? dragOverCard.position : null;

    const zoneIdx = ZONE_ORDER.indexOf(zone);
    const prevZone = zoneIdx > 0 ? ZONE_ORDER[zoneIdx - 1] : null;
    const nextZone = zoneIdx < ZONE_ORDER.length - 1 ? ZONE_ORDER[zoneIdx + 1] : null;
    const canMoveToNextZone =
      Boolean(nextZone) &&
      !(nextZone === 'hidden' && def.lockedVisible) &&
      !(zone === 'main' && visibleByZone.main.length <= 1);
    const canMoveUp = visibleIndex > 0;
    const canMoveDown = visibleIndex < visibleLength - 1;

    return (
      <div key={isJustLanded ? `${sectionId}-landed-${recentlyLanded.nonce}` : sectionId} className="relative">
        {/* Insertion line indicator above card */}
        {dropIndicator === 'before' && (
          <div className="h-0.5 rounded-full bg-blue-600 dark:bg-blue-400 mb-1.5 pointer-events-none" />
        )}

        <article
          draggable={!isEditing}
          onDragStart={(e) => handleDragStart(e, sectionId)}
          onDragEnd={handleDragEnd}
          onDragOver={(e) => handleDragOverCard(e, sectionId, zone)}
          onDrop={(e) => handleDropOnCard(e, sectionId, zone)}
          className={`group kanban-job-card bg-white dark:bg-slate-900 border rounded-lg p-3.5 ${
            !isEditing ? 'cursor-grab active:cursor-grabbing' : ''
          } ${
            isDragging
              ? 'is-dragging border-dashed border-blue-400 dark:border-blue-500'
              : isJustLanded
              ? zone === 'main'
                ? 'animate-kanban-drop-settle-complete border-orange-400/90 dark:border-orange-500/80'
                : 'animate-kanban-drop-settle border-blue-400/90 dark:border-blue-500/80'
              : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
          }`}
        >
          {/* Top Row: Drag Handle + Icon + Label/Inline Editor + Edit/Order Actions */}
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-2 min-w-0 flex-1">
              {!isEditing && (
                <GripVertical
                  className="w-3.5 h-3.5 mt-1 shrink-0 text-slate-300 dark:text-slate-600 group-hover:text-slate-500 dark:group-hover:text-slate-400 transition-colors"
                  aria-hidden="true"
                />
              )}

              <div className={`p-1.5 rounded-md shrink-0 mt-0.5 ${getIconTintClass(sectionId)}`}>
                {renderNavSectionIcon(sectionId, 'w-3.5 h-3.5')}
              </div>

              <div className="min-w-0 flex-1">
                {isEditing ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleSaveLabel(sectionId);
                    }}
                    className="flex items-center gap-1.5"
                  >
                    <input
                      type="text"
                      value={labelDraft}
                      onChange={(e) => setLabelDraft(e.target.value)}
                      maxLength={28}
                      autoFocus
                      aria-label={`Custom label for ${def.defaultLabel}`}
                      className="w-full min-w-0 px-2 py-1 text-xs font-semibold bg-slate-50 dark:bg-slate-950 border border-blue-500 rounded-md text-slate-900 dark:text-white focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="p-1 text-white bg-blue-600 hover:bg-blue-700 rounded cursor-pointer shrink-0"
                      title="Save label"
                      aria-label="Save label"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingLabelId(null)}
                      className="p-1 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded cursor-pointer shrink-0"
                      title="Cancel rename"
                      aria-label="Cancel rename"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </form>
                ) : (
                  <>
                    <div className="flex items-center gap-1.5 min-w-0">
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 leading-snug truncate">
                        {displayLabel}
                      </h3>
                      {def.lockedVisible && (
                        <Lock
                          className="w-3 h-3 text-slate-400 shrink-0"
                          aria-label="Cannot be hidden"
                        />
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5 line-clamp-2">
                      {def.description}
                    </p>
                  </>
                )}
              </div>
            </div>

            {!isEditing && (
              <div className="flex items-center gap-0.5 shrink-0 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-within:opacity-100 transition-opacity duration-150">
                <button
                  type="button"
                  disabled={!canMoveUp}
                  onClick={() => handleReorderInZone(sectionId, zone, -1)}
                  className="p-1 text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded transition disabled:opacity-25 disabled:pointer-events-none cursor-pointer"
                  title="Move earlier"
                  aria-label={`Move ${displayLabel} earlier`}
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={!canMoveDown}
                  onClick={() => handleReorderInZone(sectionId, zone, 1)}
                  className="p-1 text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded transition disabled:opacity-25 disabled:pointer-events-none cursor-pointer"
                  title="Move later"
                  aria-label={`Move ${displayLabel} later`}
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleStartEditLabel(sectionId)}
                  className="p-1 text-slate-400 hover:text-blue-700 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded transition cursor-pointer"
                  title="Rename navigation label"
                  aria-label={`Rename ${displayLabel}`}
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {/* Unboxed Metadata Row (position + category + custom label status) */}
          <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300 font-medium">
              #{visibleIndex + 1}
            </span>
            <span aria-hidden="true">·</span>
            <span>{def.category}</span>
            {hasCustomLabel && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-blue-700 dark:text-blue-400">
                  Default: {def.defaultLabel}
                </span>
              </>
            )}
          </div>

          {/* Zone Transfer Controls Row (mirrors PersonalJobTrackerView stage buttons) */}
          <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              {prevZone && (
                <button
                  type="button"
                  onClick={() => commitMove(sectionId, prevZone)}
                  className="group/prev inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded transition-colors duration-150 active:scale-[0.97] cursor-pointer whitespace-nowrap shrink-0"
                  title={`Move to ${ZONES.find((z) => z.id === prevZone)?.label}`}
                >
                  <ArrowLeft className="w-3 h-3 transition-transform duration-150 group-hover/prev:-translate-x-0.5" />
                  <span>{prevZone === 'main' ? 'Main Bar' : 'More Menu'}</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-1">
              {canMoveToNextZone && nextZone ? (
                <button
                  type="button"
                  onClick={() => commitMove(sectionId, nextZone)}
                  className="group/next inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-blue-700 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/50 rounded transition-colors duration-150 active:scale-[0.97] cursor-pointer whitespace-nowrap shrink-0"
                  title={`Move to ${ZONES.find((z) => z.id === nextZone)?.label}`}
                >
                  <span>{nextZone === 'dropdown' ? 'More Menu' : 'Hide'}</span>
                  <ArrowRight className="w-3 h-3 transition-transform duration-150 group-hover/next:translate-x-0.5" />
                </button>
              ) : zone === 'hidden' ? (
                <span className="inline-flex items-center gap-1 text-[11px] text-slate-400 dark:text-slate-500">
                  <EyeOff className="w-3 h-3" />
                  <span>Hidden</span>
                </span>
              ) : def.lockedVisible && zone === 'dropdown' ? (
                <span className="text-[11px] text-slate-400 dark:text-slate-500">
                  Always visible
                </span>
              ) : null}
            </div>
          </div>
        </article>

        {/* Insertion line indicator below card */}
        {dropIndicator === 'after' && (
          <div className="h-0.5 rounded-full bg-blue-600 dark:bg-blue-400 mt-1.5 pointer-events-none" />
        )}
      </div>
    );
  };

  return (
    <section className="space-y-4">
      {/* Top Header Strip */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">
                Customize Navigation Bar
              </h2>
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#EA580C] dark:text-orange-400" />
                <span>Saved for {currentUserDisplayName}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {visibleByZone.main.length} main · {visibleByZone.dropdown.length} dropdown
                </span>
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Drag and drop sections between the Main Navigation Bar, the More dropdown menu, or Hidden. Drag cards up or down to set their exact order, or click the edit icon to rename any tab. Changes apply live immediately.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
            <button
              id="nav-preset-compact-btn"
              type="button"
              onClick={handleApplyCompactPreset}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg transition cursor-pointer whitespace-nowrap shrink-0"
              title="Pin 4 core sections in the Main Bar and group the rest into More"
            >
              <LayoutPanelTop className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
              <span>Compact Bar</span>
            </button>

            <button
              id="nav-reset-default-btn"
              type="button"
              disabled={isDefault}
              onClick={handleResetDefault}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg transition cursor-pointer disabled:opacity-45 disabled:pointer-events-none whitespace-nowrap shrink-0"
              title="Restore default navigation order and labels"
            >
              <RotateCcw className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
              <span>Reset Default</span>
            </button>

            <button
              id="nav-customizer-done-btn"
              type="button"
              onClick={onDone}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 dark:bg-white dark:text-slate-950 hover:bg-slate-800 dark:hover:bg-slate-200 rounded-lg transition cursor-pointer whitespace-nowrap shrink-0"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Done</span>
            </button>
          </div>
        </div>

        {/* Inline Feedback Notice */}
        {noticeText && (
          <div
            role="status"
            className="mt-3 px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300 flex items-center justify-between gap-2"
          >
            <span>{noticeText}</span>
            <button
              type="button"
              onClick={() => setNoticeText(null)}
              className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              aria-label="Dismiss notice"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Live Navigation Bar Preview Strip */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200">
            <Menu className="w-3.5 h-3.5 text-slate-400" />
            <span>Live Header Preview</span>
          </div>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            {visibleByZone.main.length > 7
              ? 'Tip: Keeping 4–7 items in the Main Bar prevents wrapping on smaller laptops.'
              : 'Matches your top bar in real time'}
          </span>
        </div>

        <div className="flex items-center gap-1 flex-wrap bg-slate-100/90 dark:bg-slate-800/90 p-1 rounded-lg border border-slate-200 dark:border-slate-700">
          {visibleByZone.main.map((id, idx) => (
            <div
              key={id}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs whitespace-nowrap shrink-0 ${
                idx === 0
                  ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-white font-semibold shadow-2xs ring-1 ring-slate-200/90 dark:ring-slate-700'
                  : 'text-slate-600 dark:text-slate-300 font-medium'
              }`}
            >
              {renderNavSectionIcon(
                id,
                `w-3.5 h-3.5 shrink-0 ${
                  idx === 0
                    ? 'text-[#EA580C] dark:text-orange-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`
              )}
              <span>{getNavSectionLabel(id, layout.customLabels)}</span>
            </div>
          ))}

          <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium text-slate-600 dark:text-slate-300 border border-dashed border-slate-300 dark:border-slate-600 whitespace-nowrap shrink-0">
            <span>
              {visibleByZone.dropdown.length > 0
                ? `More (${visibleByZone.dropdown.length})`
                : 'Customize'}
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
          </div>
        </div>
      </div>

      {/* 3-Column Drag-and-Drop Board (mirrors PersonalJobTrackerView Kanban columns) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
        {ZONES.map((zone) => {
          const zoneItems = visibleByZone[zone.id];
          const isValidDropTarget =
            dragOverZone === zone.id &&
            draggedId !== null &&
            !(zone.id === 'hidden' && NAV_SECTION_MAP[draggedId]?.lockedVisible) &&
            !(draggedSourceZone === 'main' && zone.id !== 'main' && visibleByZone.main.length <= 1);
          const isReceivingLanded = recentlyLanded?.zone === zone.id;

          return (
            <div
              key={zone.id}
              onDragOver={(e) => handleDragOverColumn(e, zone.id)}
              onDragLeave={(e) => handleDragLeaveColumn(e, zone.id)}
              onDrop={(e) => handleDropOnColumn(e, zone.id)}
              className={`kanban-column-surface bg-slate-100/70 dark:bg-slate-900/50 border rounded-xl p-3 min-h-[320px] flex flex-col ${
                isValidDropTarget
                  ? 'kanban-column-drop-active border-blue-500 bg-blue-50/60 dark:bg-blue-950/30'
                  : 'border-slate-200 dark:border-slate-800 hover:border-slate-300/90 dark:hover:border-slate-700/90'
              }`}
            >
              {/* Column Header */}
              <div className="flex items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-slate-200/80 dark:border-slate-800">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className={`w-2 h-2 rounded-full shrink-0 ${zone.dotClass}`} />
                    <h3 className={`text-xs font-bold uppercase tracking-wider ${zone.headerTintClass}`}>
                      {zone.label}
                    </h3>
                    <span
                      key={isReceivingLanded ? `count-${zone.id}-${recentlyLanded.nonce}` : `count-${zone.id}`}
                      className={`font-mono text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums ${
                        isReceivingLanded ? 'animate-kanban-count-pop text-blue-700 dark:text-blue-400' : ''
                      }`}
                    >
                      {zoneItems.length}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    {zone.subtitle}
                  </p>
                </div>
              </div>

              {/* Animated Drop Preview Banner when dragging from another column */}
              {isValidDropTarget && draggedSourceZone !== zone.id && (
                <div className="animate-kanban-dropzone mb-2.5 px-3 py-2.5 rounded-lg border-2 border-dashed border-blue-400/90 dark:border-blue-500/80 bg-blue-50/80 dark:bg-blue-950/40 text-center pointer-events-none">
                  <span className="text-xs font-semibold text-blue-700 dark:text-blue-300">
                    Drop to move to {zone.label}
                  </span>
                </div>
              )}

              {/* Cards Stack */}
              {zoneItems.length === 0 ? (
                <div
                  className={`flex-1 flex flex-col items-center justify-center py-10 px-4 text-center border border-dashed rounded-lg transition-colors duration-150 ${
                    isValidDropTarget
                      ? 'border-blue-400/70 dark:border-blue-600/70 bg-blue-50/30 dark:bg-blue-950/20'
                      : 'border-slate-300/80 dark:border-slate-800'
                  }`}
                >
                  <p className="text-xs text-slate-500 dark:text-slate-400 max-w-[220px] leading-relaxed">
                    {zone.emptyText}
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {zoneItems.map((id, idx) =>
                    renderSectionCard(id, zone.id, idx, zoneItems.length)
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
};
