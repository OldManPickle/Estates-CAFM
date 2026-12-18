import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  BookOpen,
  Building2,
  CalendarRange,
  Check,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  CloudDownload,
  Compass,
  Copy,
  Database,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  FileText,
  Filter,
  History,
  KeyRound,
  LayoutDashboard,
  List,
  Lock,
  Maximize2,
  Pause,
  PhoneCall,
  Play,
  Plus,
  QrCode,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Sun,
  TableProperties,
  Trash2,
  UploadCloud,
  UserCog,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import type {
  ControlScreenshotSpec,
  HelpdeskControlGuide,
  ScreenshotDropdownOption,
  ScreenshotIconName,
  ScreenshotItem,
} from '../../data/helpdeskSectionGuides';

function renderScreenshotIcon(icon: ScreenshotIconName | undefined, className = 'w-3.5 h-3.5 shrink-0') {
  switch (icon) {
    case 'plus':
      return <Plus className={className} />;
    case 'search':
      return <Search className={className} />;
    case 'filter':
      return <Filter className={className} />;
    case 'chevron':
      return <ChevronDown className={className} />;
    case 'download':
      return <Download className={className} />;
    case 'upload':
      return <UploadCloud className={className} />;
    case 'calendar':
      return <CalendarRange className={className} />;
    case 'wrench':
      return <Wrench className={className} />;
    case 'phone':
      return <PhoneCall className={className} />;
    case 'clipboard':
      return <ClipboardList className={className} />;
    case 'activity':
      return <Activity className={className} />;
    case 'users':
      return <Users className={className} />;
    case 'smartphone':
      return <Smartphone className={className} />;
    case 'database':
      return <Database className={className} />;
    case 'history':
      return <History className={className} />;
    case 'user-cog':
      return <UserCog className={className} />;
    case 'building':
      return <Building2 className={className} />;
    case 'qr':
      return <QrCode className={className} />;
    case 'play':
      return <Play className={className} />;
    case 'check':
      return <CheckCircle2 className={className} />;
    case 'shield':
      return <ShieldCheck className={className} />;
    case 'alert':
      return <AlertTriangle className={className} />;
    case 'sun':
      return <Sun className={className} />;
    case 'book':
      return <BookOpen className={className} />;
    case 'file':
      return <FileText className={className} />;
    case 'compass':
      return <Compass className={className} />;
    case 'sliders':
      return <SlidersHorizontal className={className} />;
    case 'copy':
      return <Copy className={className} />;
    case 'trash':
      return <Trash2 className={className} />;
    case 'edit':
      return <Edit3 className={className} />;
    case 'key':
      return <KeyRound className={className} />;
    case 'cloud':
      return <CloudDownload className={className} />;
    case 'external':
      return <ExternalLink className={className} />;
    case 'pause':
      return <Pause className={className} />;
    case 'eye':
      return <Eye className={className} />;
    case 'layout':
      return <LayoutDashboard className={className} />;
    case 'list':
      return <List className={className} />;
    case 'table':
      return <TableProperties className={className} />;
    case 'lock':
      return <Lock className={className} />;
    default:
      return null;
  }
}

function getButtonToneClass(tone: ScreenshotItem['tone'], active?: boolean): string {
  switch (tone) {
    case 'primary':
      return 'bg-[#EA580C] text-white border-[#EA580C]';
    case 'blue':
      return active
        ? 'bg-blue-700 text-white border-blue-700'
        : 'bg-blue-50 dark:bg-blue-950/60 text-blue-800 dark:text-blue-200 border-blue-200 dark:border-blue-800';
    case 'teal':
      return active
        ? 'bg-teal-700 text-white border-teal-700'
        : 'bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-200 border-teal-200 dark:border-teal-800';
    case 'emerald':
      return active
        ? 'bg-emerald-700 text-white border-emerald-700'
        : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800';
    case 'rose':
      return active
        ? 'bg-rose-700 text-white border-rose-700'
        : 'bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-200 border-rose-200 dark:border-rose-800';
    case 'amber':
      return active
        ? 'bg-amber-600 text-white border-amber-600'
        : 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-200 border-amber-200 dark:border-amber-800';
    case 'indigo':
      return active
        ? 'bg-indigo-700 text-white border-indigo-700'
        : 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-800 dark:text-indigo-200 border-indigo-200 dark:border-indigo-800';
    case 'slate':
      return active
        ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 border-slate-900 dark:border-slate-100'
        : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border-slate-300 dark:border-slate-700';
    case 'default':
    default:
      return active
        ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white'
        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700';
  }
}

function getOptionToneTextClass(tone: ScreenshotDropdownOption['tone']): string {
  switch (tone) {
    case 'rose':
      return 'text-rose-700 dark:text-rose-300';
    case 'amber':
      return 'text-amber-700 dark:text-amber-300';
    case 'emerald':
      return 'text-emerald-700 dark:text-emerald-300';
    case 'teal':
      return 'text-teal-700 dark:text-teal-300';
    case 'blue':
      return 'text-blue-700 dark:text-blue-300';
    case 'indigo':
      return 'text-indigo-700 dark:text-indigo-300';
    case 'default':
    default:
      return 'text-slate-900 dark:text-slate-100';
  }
}

interface ScreenshotItemNodeProps {
  item: ScreenshotItem;
  large?: boolean;
}

const ScreenshotItemNode: React.FC<ScreenshotItemNodeProps> = ({ item, large }) => {
  const targetHighlight = item.target
    ? 'ring-2 ring-[#EA580C] ring-offset-2 ring-offset-slate-50 dark:ring-offset-slate-950 shadow-sm relative z-10'
    : 'opacity-85';

  const sizeClass = large ? 'text-xs px-3 py-2' : 'text-[11px] px-2.5 py-1.5';

  if (item.kind === 'input') {
    return (
      <div
        className={`inline-flex items-center gap-2 rounded-lg border bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 min-w-[165px] max-w-full ${sizeClass} ${targetHighlight}`}
      >
        {renderScreenshotIcon(item.icon || 'search', large ? 'w-3.5 h-3.5 text-slate-400 shrink-0' : 'w-3 h-3 text-slate-400 shrink-0')}
        <span className="truncate font-normal text-slate-500 dark:text-slate-400">
          {item.value || item.label}
        </span>
      </div>
    );
  }

  if (item.kind === 'select') {
    return (
      <div
        className={`inline-flex items-center justify-between gap-2 rounded-lg border font-medium ${getButtonToneClass(item.tone, item.active)} ${sizeClass} ${targetHighlight}`}
      >
        <span className="inline-flex items-center gap-1.5 min-w-0">
          {renderScreenshotIcon(item.icon, large ? 'w-3.5 h-3.5 shrink-0' : 'w-3 h-3 shrink-0')}
          <span className="truncate">{item.value || item.label}</span>
        </span>
        <ChevronDown className={large ? 'w-3.5 h-3.5 opacity-70 shrink-0' : 'w-3 h-3 opacity-70 shrink-0'} />
      </div>
    );
  }

  if (item.kind === 'tab') {
    return (
      <div
        className={`inline-flex items-center gap-1.5 rounded-md border font-medium ${
          item.active
            ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white'
            : 'bg-slate-100/80 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
        } ${sizeClass} ${targetHighlight}`}
      >
        {renderScreenshotIcon(item.icon, large ? 'w-3.5 h-3.5 shrink-0' : 'w-3 h-3 shrink-0')}
        <span className="truncate">{item.label}</span>
        {item.sublabel && (
          <span className="font-mono tabular-nums opacity-75 text-[10px]">{item.sublabel}</span>
        )}
      </div>
    );
  }

  return (
    <div
      className={`inline-flex items-center gap-1.5 rounded-lg border font-medium ${getButtonToneClass(item.tone, item.active)} ${sizeClass} ${targetHighlight}`}
    >
      {renderScreenshotIcon(item.icon, large ? 'w-3.5 h-3.5 shrink-0' : 'w-3 h-3 shrink-0')}
      <span className="truncate">{item.label}</span>
      {item.sublabel && (
        <span className="font-mono tabular-nums text-[10px] opacity-80">{item.sublabel}</span>
      )}
    </div>
  );
};

interface ScreenshotCanvasProps {
  spec: ControlScreenshotSpec;
  large?: boolean;
  onExpand?: () => void;
}

const ScreenshotCanvas: React.FC<ScreenshotCanvasProps> = ({ spec, large = false, onExpand }) => {
  const hasDropdown = Boolean(spec.dropdownOptions && spec.dropdownOptions.length > 0);
  const columns = spec.dropdownColumns === 2 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1';

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 overflow-hidden">
      {/* Window Chrome Bar */}
      <div className="flex items-center justify-between gap-2 px-3 py-2 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-2 min-w-0">
          <div className="flex items-center gap-1 shrink-0" aria-hidden="true">
            <span className="w-2 h-2 rounded-full bg-slate-300 dark:bg-slate-700" />
            <span className="w-2 h-2 rounded-full bg-slate-300 dark:bg-slate-700" />
            <span className="w-2 h-2 rounded-full bg-slate-300 dark:bg-slate-700" />
          </div>
          <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 truncate">
            {spec.windowPath}
          </span>
        </div>

        {onExpand && !large && (
          <button
            type="button"
            onClick={onExpand}
            title="Expand screenshot"
            aria-label={`Expand screenshot for ${spec.windowPath}`}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white px-1.5 py-0.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0 cursor-pointer"
          >
            <Maximize2 className="w-3 h-3" />
            <span>Zoom</span>
          </button>
        )}
      </div>

      {/* Simulated App Surface */}
      <div className={large ? 'p-5 space-y-4' : 'p-3.5 space-y-3'}>
        {/* Primary UI Control Strip */}
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2.5">
          <div className="flex flex-wrap items-center gap-2">
            {spec.rowItems.map((item, idx) => (
              <ScreenshotItemNode key={`${item.label}-${idx}`} item={item} large={large} />
            ))}
          </div>

          {spec.secondaryRowItems && spec.secondaryRowItems.length > 0 && (
            <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-2">
              {spec.secondaryRowItems.map((item, idx) => (
                <ScreenshotItemNode key={`sec-${item.label}-${idx}`} item={item} large={large} />
              ))}
            </div>
          )}
        </div>

        {/* Expanded Dropdown Menu Snapshot (when control opens a menu/popover) */}
        {hasDropdown && spec.dropdownOptions && (
          <div className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-sm overflow-hidden">
            {spec.dropdownTitle && (
              <div className="px-3 py-1.5 bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {spec.dropdownTitle}
                </span>
                <span className="font-mono text-[10px] tabular-nums text-slate-400 dark:text-slate-500">
                  {spec.dropdownOptions.length} options
                </span>
              </div>
            )}
            <div className={`grid ${columns} divide-y sm:divide-y-0 divide-slate-100 dark:divide-slate-800 p-1.5 gap-1`}>
              {spec.dropdownOptions.map((option, idx) => (
                <div
                  key={`${option.label}-${idx}`}
                  className={`flex items-start justify-between gap-2 px-2.5 py-1.5 rounded-md ${
                    option.selected
                      ? 'bg-orange-50/80 dark:bg-orange-950/30 border border-orange-200/80 dark:border-orange-900/60'
                      : 'bg-transparent'
                  }`}
                >
                  <div className="min-w-0">
                    <div
                      className={`${large ? 'text-xs' : 'text-[11px]'} font-medium leading-snug ${getOptionToneTextClass(
                        option.tone
                      )}`}
                    >
                      {option.label}
                    </div>
                    {option.detail && (
                      <div className={`${large ? 'text-[11px]' : 'text-[10px]'} text-slate-500 dark:text-slate-400 leading-snug mt-0.5`}>
                        {option.detail}
                      </div>
                    )}
                  </div>
                  {option.selected && (
                    <Check className="w-3.5 h-3.5 text-[#EA580C] shrink-0 mt-0.5" />
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Callout Annotation */}
        <div className="flex items-start gap-2 pt-0.5">
          <span className="mt-0.5 inline-flex items-center justify-center w-4 h-4 rounded bg-[#EA580C] text-white shrink-0">
            <ArrowUpRight className="w-3 h-3" />
          </span>
          <div className="min-w-0">
            <p className={`${large ? 'text-xs' : 'text-[11px]'} font-medium text-slate-800 dark:text-slate-200 leading-snug`}>
              {spec.calloutText}
            </p>
            <p className={`${large ? 'text-[11px]' : 'text-[10px]'} text-slate-500 dark:text-slate-400 mt-0.5 leading-snug`}>
              {spec.caption}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

interface HelpdeskControlScreenshotProps {
  spec: ControlScreenshotSpec;
  controlName: string;
}

export const HelpdeskControlScreenshot: React.FC<HelpdeskControlScreenshotProps> = ({
  spec,
  controlName,
}) => {
  const [isZoomOpen, setIsZoomOpen] = useState(false);

  useEffect(() => {
    if (!isZoomOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsZoomOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isZoomOpen]);

  return (
    <>
      <ScreenshotCanvas spec={spec} onExpand={() => setIsZoomOpen(true)} />

      {isZoomOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={`Expanded UI screenshot for ${controlName}`}
          onClick={() => setIsZoomOpen(false)}
        >
          <div
            className="w-full max-w-3xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl overflow-hidden"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                  {controlName}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                  {spec.windowPath}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsZoomOpen(false)}
                aria-label="Close expanded screenshot"
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 max-h-[80vh] overflow-y-auto">
              <ScreenshotCanvas spec={spec} large />
            </div>
          </div>
        </div>
      )}
    </>
  );
};

interface SectionInterfaceMapProps {
  sectionTitle: string;
  controls: HelpdeskControlGuide[];
  activeControlId: string | null;
  onSelectControl: (controlId: string) => void;
}

export const SectionInterfaceMap: React.FC<SectionInterfaceMapProps> = ({
  sectionTitle,
  controls,
  activeControlId,
  onSelectControl,
}) => {
  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
      <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-950/70 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-slate-900 dark:text-white">
          Interface Map · {sectionTitle}
        </span>
        <span className="text-[11px] text-slate-500 dark:text-slate-400">
          Click any numbered button or menu to jump straight to its screenshot & guide
        </span>
      </div>
      <div className="p-3.5 flex flex-wrap gap-2">
        {controls.map((control, index) => {
          const isSelected = activeControlId === control.id;
          return (
            <button
              key={control.id}
              type="button"
              onClick={() => onSelectControl(control.id)}
              className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                isSelected
                  ? 'border-[#EA580C] bg-orange-50 dark:bg-orange-950/40 text-slate-900 dark:text-white'
                  : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 text-slate-700 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-slate-100/80 dark:hover:bg-slate-800/80'
              }`}
            >
              <span
                className={`font-mono tabular-nums text-[11px] font-semibold ${
                  isSelected ? 'text-[#EA580C]' : 'text-slate-400 dark:text-slate-500'
                }`}
              >
                {String(index + 1).padStart(2, '0')}
              </span>
              <span>{control.name}</span>
              {control.kind === 'Dropdown Menu' && (
                <ChevronDown className="w-3 h-3 text-slate-400 dark:text-slate-500" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
