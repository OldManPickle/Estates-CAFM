import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  CheckCircle2,
  CloudOff,
  Delete,
  FileText,
  Lock,
  QrCode,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Unlock,
  Wifi,
  Wrench,
} from 'lucide-react';
import {
  INITIAL_TOUR_POS,
  INITIAL_TOUR_PPM_ROWS,
  TOUR_PPM_WEEKS,
  TOUR_REMEDIAL_STAGES,
  type TourPpmAssetRow,
  type TourPurchaseOrder,
} from './tourData';

export const TourScreenPpmPlanner: React.FC = () => {
  const [rows, setRows] = useState<TourPpmAssetRow[]>(INITIAL_TOUR_PPM_ROWS);
  const [buildingFilter, setBuildingFilter] = useState<'All' | 'North Wing' | 'Meridian House' | 'East Block'>('All');
  const [statutoryOnly, setStatutoryOnly] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const filteredRows = useMemo(() => {
    return rows.filter((row) => {
      if (buildingFilter !== 'All' && row.building !== buildingFilter) return false;
      if (statutoryOnly && !row.statutory) return false;
      return true;
    });
  }, [rows, buildingFilter, statutoryOnly]);

  const stats = useMemo(() => {
    let completed = 0;
    let due = 0;
    let totalDueOrDone = 0;
    for (const row of filteredRows) {
      for (const state of Object.values(row.weeks)) {
        if (state === 'completed') {
          completed += 1;
          totalDueOrDone += 1;
        } else if (state === 'due') {
          due += 1;
          totalDueOrDone += 1;
        }
      }
    }
    const compliancePct = totalDueOrDone > 0 ? Math.round((completed / totalDueOrDone) * 100) : 100;
    return { completed, due, compliancePct };
  }, [filteredRows]);

  const toggleWeekCell = (rowId: string, week: number) => {
    setRows((prev) =>
      prev.map((row) => {
        if (row.id !== rowId) return row;
        const current = row.weeks[week];
        if (!current) return row;
        const nextState = current === 'completed' ? 'due' : 'completed';
        return {
          ...row,
          weeks: {
            ...row.weeks,
            [week]: nextState,
          },
        };
      })
    );
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        <div className="p-3.5 sm:p-4 rounded-lg border border-slate-200 bg-white">
          <div className="text-xs text-slate-500">Statutory Compliance</div>
          <div className="mt-1 text-2xl sm:text-3xl font-bold font-mono tabular-nums text-slate-950">
            {stats.compliancePct}%
          </div>
          <div className="mt-1 text-xs text-emerald-700 font-medium">SFG20 target 95%</div>
        </div>
        <div className="p-3.5 sm:p-4 rounded-lg border border-slate-200 bg-white">
          <div className="text-xs text-slate-500">Visits Signed Off</div>
          <div className="mt-1 text-2xl sm:text-3xl font-bold font-mono tabular-nums text-slate-950">
            {stats.completed}
          </div>
          <div className="mt-1 text-xs text-slate-500">Instant browser calc</div>
        </div>
        <div className="p-3.5 sm:p-4 rounded-lg border border-slate-200 bg-white">
          <div className="text-xs text-slate-500">Due This Period</div>
          <div className="mt-1 text-2xl sm:text-3xl font-bold font-mono tabular-nums text-slate-950">
            {stats.due}
          </div>
          <div className="mt-1 text-xs text-amber-700 font-medium">
            {stats.due === 0 ? 'All caught up' : 'Click amber cell to sign off'}
          </div>
        </div>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <button
          type="button"
          onClick={() => setFiltersOpen((prev) => !prev)}
          className="w-full px-4 py-2.5 flex items-center justify-between gap-3 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors cursor-pointer"
        >
          <span className="inline-flex items-center gap-2">
            <SlidersHorizontal className="w-3.5 h-3.5 text-slate-500" />
            <span>
              Collapsible Filter Panel · {buildingFilter === 'All' ? 'All Buildings' : buildingFilter}
              {statutoryOnly ? ' · Statutory Only' : ''}
            </span>
          </span>
          <span className="text-slate-500">{filtersOpen ? 'Collapse' : 'Expand filters'}</span>
        </button>

        {filtersOpen && (
          <div className="px-4 py-3 border-t border-slate-200 bg-slate-50/60 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg overflow-x-auto">
              {(['All', 'North Wing', 'Meridian House', 'East Block'] as const).map((b) => (
                <button
                  key={b}
                  type="button"
                  onClick={() => setBuildingFilter(b)}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    buildingFilter === b
                      ? 'bg-white text-slate-950 shadow-xs'
                      : 'text-slate-600 hover:text-slate-950'
                  }`}
                >
                  {b === 'All' ? 'All Buildings' : b}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setStatutoryOnly((prev) => !prev)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                statutoryOnly
                  ? 'bg-slate-950 text-white border-slate-950'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
              }`}
            >
              {statutoryOnly ? 'Showing Statutory Only' : 'Filter: Statutory SFG20'}
            </button>
          </div>
        )}
      </div>

      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[660px]">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500">
                <th className="py-2.5 px-3.5 w-60">Asset · SFG20 Code</th>
                {TOUR_PPM_WEEKS.map((wk) => (
                  <th key={wk} className="py-2.5 px-1.5 text-center font-mono tabular-nums">
                    W{wk}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredRows.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-3 px-3.5">
                    <div className="font-semibold text-slate-950 leading-snug">{row.assetName}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1.5 flex-wrap">
                      <span className="font-mono tabular-nums">{row.sfg20Code}</span>
                      <span aria-hidden="true">·</span>
                      <span>{row.building}</span>
                      <span aria-hidden="true">·</span>
                      <span>{row.statutory ? 'Statutory' : 'Operational'}</span>
                    </div>
                  </td>
                  {TOUR_PPM_WEEKS.map((wk) => {
                    const state = row.weeks[wk];
                    if (!state) {
                      return (
                        <td key={wk} className="py-3 px-1.5 text-center">
                          <span className="inline-block w-1.5 h-1.5 rounded-full bg-slate-100" aria-hidden="true" />
                        </td>
                      );
                    }
                    return (
                      <td key={wk} className="py-3 px-1 text-center">
                        <button
                          type="button"
                          onClick={() => toggleWeekCell(row.id, wk)}
                          title={`${row.assetCode} Week ${wk} (${state}) — click to toggle`}
                          className={`w-7 h-7 rounded-md text-[11px] font-semibold inline-flex items-center justify-center transition-colors cursor-pointer ${
                            state === 'completed'
                              ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                              : state === 'due'
                              ? 'bg-amber-500 text-white hover:bg-amber-600 ring-2 ring-amber-200'
                              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                          }`}
                        >
                          {state === 'completed' ? <Check className="w-3.5 h-3.5" /> : state === 'due' ? 'Due' : '·'}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="px-3.5 py-2.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
          <span>Interactive preview: click any green or amber cell to toggle sign-off.</span>
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600 inline-block" /> Completed
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-amber-500 inline-block" /> Due now
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-slate-200 inline-block" /> Planned
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

export const TourScreenQrReporter: React.FC = () => {
  const [category, setCategory] = useState<'HVAC / Heating' | 'Plumbing / Leak' | 'Electrical' | 'Lift / Access'>('HVAC / Heating');
  const [priority, setPriority] = useState<'Standard' | 'Urgent'>('Urgent');
  const [note, setNote] = useState('Rattling fan noise above Seminar Room 3 and air feels lukewarm.');
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittedRef('REQ-4821');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
      <div className="lg:col-span-5 space-y-4">
        <div className="p-5 rounded-lg border border-slate-200 bg-white space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <div className="text-xs text-slate-500">Printed Plant Sticker</div>
              <div className="text-sm font-bold text-slate-950 mt-0.5">AHU-NW-04 · North Wing Roof</div>
            </div>
            <QrCode className="w-10 h-10 text-slate-950 shrink-0" />
          </div>
          <div className="space-y-2 text-xs text-slate-600 leading-relaxed">
            <p>
              <strong className="text-slate-950">01. Scan:</strong> Any occupant or duty porter scans the sticker with their phone camera.
            </p>
            <p>
              <strong className="text-slate-950">02. Auto-fill:</strong> Asset ID, building, and floor populate immediately—zero logins or app installs.
            </p>
            <p>
              <strong className="text-slate-950">03. Track:</strong> Job enters the reactive board with a live 4-stage status stepper and tracking reference.
            </p>
          </div>
        </div>

        <div className="text-xs text-slate-500 leading-relaxed">
          Try submitting the phone form on the right to see the exact zero-login flow occupants experience on site.
        </div>
      </div>

      <div className="lg:col-span-7 flex justify-center">
        <div className="w-full max-w-[340px] rounded-[28px] border-[6px] border-slate-900 bg-white shadow-sm overflow-hidden">
          <div className="px-5 pt-3 pb-2.5 bg-slate-950 text-white flex items-center justify-between text-[11px] font-mono tabular-nums">
            <span>09:41</span>
            <span className="inline-flex items-center gap-1 text-slate-300 font-sans">
              <Smartphone className="w-3 h-3" /> QR Public Form
            </span>
          </div>

          <div className="p-4 sm:p-5">
            {submittedRef ? (
              <div className="py-6 text-center space-y-4">
                <div className="w-11 h-11 rounded-full bg-emerald-50 text-emerald-700 mx-auto flex items-center justify-center">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <div className="text-xs text-slate-500">Job logged · No login required</div>
                  <div className="text-xl font-bold font-mono tabular-nums text-slate-950">
                    {submittedRef}
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed pt-1">
                    Routed to the North Wing reactive queue ({category} · {priority}). On-duty engineer notified.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSubmittedRef(null)}
                  className="w-full py-2.5 px-4 rounded-lg border border-slate-200 text-xs font-semibold text-slate-900 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  Log another sample fault
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-3.5">
                <div className="pb-2.5 border-b border-slate-100">
                  <div className="text-[11px] text-slate-500">Scanned Asset</div>
                  <div className="text-sm font-bold text-slate-950">North Wing · AHU-NW-04</div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[11px] font-semibold text-slate-700">Fault Category</label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(['HVAC / Heating', 'Plumbing / Leak', 'Electrical', 'Lift / Access'] as const).map(
                      (cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setCategory(cat)}
                          className={`px-2.5 py-2 rounded-md text-[11px] font-medium border text-left transition-colors cursor-pointer ${
                            category === cat
                              ? 'bg-slate-950 text-white border-slate-950'
                              : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                          }`}
                        >
                          {cat}
                        </button>
                      )
                    )}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[11px] font-semibold text-slate-700">Urgency</label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(['Standard', 'Urgent'] as const).map((level) => (
                      <button
                        key={level}
                        type="button"
                        onClick={() => setPriority(level)}
                        className={`px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
                          priority === level
                            ? level === 'Urgent'
                              ? 'bg-amber-600 text-white border-amber-600'
                              : 'bg-slate-950 text-white border-slate-950'
                            : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        {level}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="tour-qr-note" className="block text-[11px] font-semibold text-slate-700">
                    What is happening?
                  </label>
                  <textarea
                    id="tour-qr-note"
                    rows={2}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    className="w-full rounded-md border border-slate-200 px-2.5 py-2 text-xs text-slate-900 focus:outline-none focus:border-slate-900 resize-none"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 px-4 rounded-lg bg-slate-950 hover:bg-slate-800 text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  Submit Fault Report
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

const DEMO_PIN = '482910';

export const TourScreenOfflinePin: React.FC = () => {
  const [pin, setPin] = useState<string>('');
  const [unlocked, setUnlocked] = useState<boolean>(false);
  const [isOffline, setIsOffline] = useState<boolean>(true);
  const [checks, setChecks] = useState<Record<string, boolean>>({
    isolate: true,
    belt: false,
    filter: false,
  });
  const [pendingSyncCount, setPendingSyncCount] = useState<number>(0);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  const handleDigit = (digit: string) => {
    if (pin.length >= 6) return;
    const next = pin + digit;
    setPin(next);
    if (next.length === 6) {
      setTimeout(() => setUnlocked(true), 120);
    }
  };

  const handleBackspace = () => setPin((prev) => prev.slice(0, -1));

  const handleQuickUnlock = () => {
    setPin(DEMO_PIN);
    setUnlocked(true);
  };

  const handleToggleCheck = (key: string) => {
    setChecks((prev) => ({ ...prev, [key]: !prev[key] }));
    if (isOffline) {
      setPendingSyncCount((c) => c + 1);
    } else {
      setLastSyncedAt('Synced just now');
    }
  };

  const handleToggleConnectivity = () => {
    if (isOffline) {
      setIsOffline(false);
      if (pendingSyncCount > 0) {
        setPendingSyncCount(0);
        setLastSyncedAt('All local changes synced');
      }
    } else {
      setIsOffline(true);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-5 p-5 rounded-lg border border-slate-200 bg-white space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-xs text-slate-500">Technician Field Access</div>
            <div className="text-sm font-bold text-slate-950 mt-0.5">6-Digit PIN Login</div>
          </div>
          {unlocked ? <Unlock className="w-4 h-4 text-emerald-700" /> : <Lock className="w-4 h-4 text-slate-500" />}
        </div>

        <div className="grid grid-cols-6 gap-2">
          {[0, 1, 2, 3, 4, 5].map((idx) => (
            <div
              key={idx}
              className={`h-10 rounded-md border flex items-center justify-center font-mono text-base font-bold tabular-nums ${
                pin[idx]
                  ? 'border-slate-950 bg-slate-950 text-white'
                  : 'border-slate-200 bg-slate-50 text-slate-400'
              }`}
            >
              {pin[idx] ? '•' : ''}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-3 gap-2">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
            <button
              key={digit}
              type="button"
              onClick={() => handleDigit(digit)}
              className="h-10 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-sm font-semibold font-mono tabular-nums text-slate-900 transition-colors cursor-pointer"
            >
              {digit}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              setPin('');
              setUnlocked(false);
            }}
            className="h-10 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-medium text-slate-600 transition-colors cursor-pointer"
          >
            Clear
          </button>
          <button
            type="button"
            onClick={() => handleDigit('0')}
            className="h-10 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-sm font-semibold font-mono tabular-nums text-slate-900 transition-colors cursor-pointer"
          >
            0
          </button>
          <button
            type="button"
            onClick={handleBackspace}
            aria-label="Backspace"
            className="h-10 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 inline-flex items-center justify-center transition-colors cursor-pointer"
          >
            <Delete className="w-4 h-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={handleQuickUnlock}
          className="w-full py-2 px-3 rounded-md bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-900 transition-colors cursor-pointer"
        >
          {unlocked ? 'Signed in as D. Kowalski (Engineer)' : 'Tap any 6 digits or auto-fill PIN 482910'}
        </button>
      </div>

      <div className="lg:col-span-7 p-5 rounded-lg border border-slate-200 bg-white space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div>
            <div className="text-xs text-slate-500 font-mono tabular-nums">
              JOB REQ-4821 · Basement Plant Room B2
            </div>
            <div className="text-base font-bold text-slate-950 mt-0.5">
              AHU-NW-04 Belt &amp; Bearing Inspection
            </div>
          </div>

          <button
            type="button"
            onClick={handleToggleConnectivity}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold border transition-colors cursor-pointer ${
              isOffline
                ? 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
            }`}
          >
            {isOffline ? (
              <>
                <CloudOff className="w-3.5 h-3.5" />
                <span>Offline Mode (Tap to go online)</span>
              </>
            ) : (
              <>
                <Wifi className="w-3.5 h-3.5" />
                <span>Online · Auto-Sync Active</span>
              </>
            )}
          </button>
        </div>

        {!unlocked ? (
          <div className="py-10 text-center space-y-3 bg-slate-50 rounded-lg border border-dashed border-slate-200 px-4">
            <Lock className="w-6 h-6 text-slate-400 mx-auto" />
            <p className="text-sm font-semibold text-slate-900">
              Enter any 6-digit PIN to unlock the engineer job card
            </p>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Technicians get instant access on shared or personal phones while estates managers retain Google Sign-In governance.
            </p>
            <button
              type="button"
              onClick={handleQuickUnlock}
              className="inline-flex items-center justify-center px-4 py-2 rounded-lg bg-slate-950 hover:bg-slate-800 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              Unlock with demo PIN
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="space-y-2">
              {[
                { key: 'isolate', label: 'Isolate AHU supply & verify lock-out tag-out' },
                { key: 'belt', label: 'Inspect drive belt tension and pulley alignment' },
                { key: 'filter', label: 'Replace G4 panel filters and record differential pressure' },
              ].map((task) => (
                <button
                  key={task.key}
                  type="button"
                  onClick={() => handleToggleCheck(task.key)}
                  className="w-full flex items-center gap-3 p-3 rounded-lg border border-slate-200 hover:border-slate-300 text-left transition-colors cursor-pointer"
                >
                  <span
                    className={`w-5 h-5 rounded-sm border flex items-center justify-center shrink-0 transition-colors ${
                      checks[task.key]
                        ? 'bg-slate-950 border-slate-950 text-white'
                        : 'bg-white border-slate-300'
                    }`}
                  >
                    {checks[task.key] && <Check className="w-3.5 h-3.5" />}
                  </span>
                  <span
                    className={`text-xs sm:text-sm ${
                      checks[task.key] ? 'line-through text-slate-500' : 'text-slate-900 font-medium'
                    }`}
                  >
                    {task.label}
                  </span>
                </button>
              ))}
            </div>

            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 text-slate-700">
                <RefreshCw className={`w-3.5 h-3.5 ${pendingSyncCount > 0 ? 'text-amber-600' : 'text-emerald-700'}`} />
                {isOffline ? (
                  <span>
                    Saved locally in IndexedDB ·{' '}
                    <strong className="font-mono tabular-nums text-slate-950">
                      {pendingSyncCount} {pendingSyncCount === 1 ? 'update' : 'updates'}
                    </strong>{' '}
                    queued for sync
                  </span>
                ) : (
                  <span className="text-emerald-800 font-medium">
                    {lastSyncedAt || 'Connected · Instant cloud sync enabled'}
                  </span>
                )}
              </div>
              {isOffline && pendingSyncCount > 0 && (
                <button
                  type="button"
                  onClick={handleToggleConnectivity}
                  className="font-semibold text-slate-950 underline underline-offset-4 cursor-pointer"
                >
                  Reconnect &amp; sync now
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export const TourScreenRemedialLifecycle: React.FC = () => {
  const [stageIndex, setStageIndex] = useState<number>(2);

  const currentStage = TOUR_REMEDIAL_STAGES[stageIndex];
  const isComplete = stageIndex === TOUR_REMEDIAL_STAGES.length - 1;
  const isPartsHold = stageIndex === 2;

  return (
    <div className="space-y-5">
      <div className="p-4 sm:p-5 rounded-lg border border-slate-200 bg-white space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="text-xs text-slate-500 font-mono tabular-nums">
              REM-1094 · Linked to BLR-NW-01 · SFG20 05-01
            </div>
            <h4 className="text-base sm:text-lg font-bold text-slate-950 mt-0.5">
              Pressurisation Unit Expansion Vessel Replacement
            </h4>
          </div>
          <div className="text-right">
            <div className="text-[11px] text-slate-500">Asset Compliance Status</div>
            <div
              className={`text-sm font-bold mt-0.5 inline-flex items-center gap-1.5 ${
                isComplete ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              {isComplete ? (
                <>
                  <ShieldCheck className="w-4 h-4" />
                  <span>Statutory Compliant</span>
                </>
              ) : (
                <>
                  <Wrench className="w-4 h-4" />
                  <span>{isPartsHold ? 'Parts / On Hold' : 'Remedial Action Active'}</span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="pt-2">
          <div className="grid grid-cols-4 gap-2">
            {TOUR_REMEDIAL_STAGES.map((stage, idx) => {
              const completed = idx < stageIndex || (idx === stageIndex && isComplete);
              const active = idx === stageIndex && !isComplete;
              const activeAmber = active && idx === 2;
              return (
                <button
                  key={stage.key}
                  type="button"
                  onClick={() => setStageIndex(idx)}
                  className="text-left group cursor-pointer focus:outline-none"
                >
                  <div className="flex items-center">
                    <span
                      className={`w-3 h-3 rounded-full shrink-0 transition-all ${
                        completed
                          ? 'bg-emerald-600'
                          : activeAmber
                          ? 'bg-amber-500 ring-4 ring-amber-100'
                          : active
                          ? 'bg-blue-600 ring-4 ring-blue-100'
                          : 'bg-white border-2 border-slate-300 group-hover:border-slate-400'
                      }`}
                    />
                    {idx < TOUR_REMEDIAL_STAGES.length - 1 && (
                      <span
                        className={`h-0.5 flex-1 mx-1.5 transition-colors ${
                          idx < stageIndex ? 'bg-emerald-600' : 'bg-slate-200'
                        }`}
                      />
                    )}
                  </div>
                  <div
                    className={`mt-2 text-xs font-semibold transition-colors ${
                      idx <= stageIndex ? 'text-slate-950' : 'text-slate-400 group-hover:text-slate-600'
                    }`}
                  >
                    {stage.label}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
          <div className="text-xs text-slate-600">
            Current stage: <strong className="text-slate-950">{currentStage.label}</strong> · Click any node above or advance below.
          </div>
          <div className="flex items-center gap-2">
            {stageIndex > 0 && (
              <button
                type="button"
                onClick={() => setStageIndex((s) => Math.max(0, s - 1))}
                className="px-3 py-1.5 rounded-md border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                Step back
              </button>
            )}
            {!isComplete ? (
              <button
                type="button"
                onClick={() => setStageIndex((s) => Math.min(TOUR_REMEDIAL_STAGES.length - 1, s + 1))}
                className="px-3.5 py-1.5 rounded-md bg-slate-950 hover:bg-slate-800 text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                Advance to {TOUR_REMEDIAL_STAGES[stageIndex + 1].label}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setStageIndex(0)}
                className="px-3.5 py-1.5 rounded-md border border-slate-200 text-xs font-semibold text-slate-900 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                Replay lifecycle
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-700">
          Immutable Audit Trail ({stageIndex + 1} of {TOUR_REMEDIAL_STAGES.length} entries logged)
        </div>
        <div className="divide-y divide-slate-100">
          {TOUR_REMEDIAL_STAGES.slice(0, stageIndex + 1).map((entry) => (
            <div key={entry.key} className="px-4 py-3 flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 sm:gap-6">
              <div className="space-y-0.5">
                <div className="text-xs font-semibold text-slate-950">
                  {entry.label} <span className="font-normal text-slate-500">· {entry.actor}</span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">{entry.note}</p>
              </div>
              <span className="text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
                {entry.timestamp}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

const INITIAL_MAIN_TABS = ['Home', 'Asset Register', 'PPM Schedule', 'Reactive', 'My Jobs'];
const INITIAL_MORE_TABS = ['Risk & Compliance', 'Contractors', 'Data Hub', 'Audit Log'];

export const TourScreenPoTracking: React.FC = () => {
  const [pos, setPos] = useState<TourPurchaseOrder[]>(INITIAL_TOUR_POS);
  const [statusFilter, setStatusFilter] = useState<'All' | 'Approved' | 'Invoiced' | 'Pending Approval'>('All');
  const [mainTabs, setMainTabs] = useState<string[]>(INITIAL_MAIN_TABS);
  const [moreTabs, setMoreTabs] = useState<string[]>(INITIAL_MORE_TABS);

  const visiblePos = useMemo(
    () => (statusFilter === 'All' ? pos : pos.filter((p) => p.status === statusFilter)),
    [pos, statusFilter]
  );

  const totals = useMemo(() => {
    const budget = pos.reduce((acc, p) => acc + p.budgetGbp, 0);
    const actual = pos.reduce((acc, p) => acc + p.actualGbp, 0);
    const pending = pos.filter((p) => p.status === 'Pending Approval').length;
    return { budget, actual, variance: budget - actual, pending };
  }, [pos]);

  const approvePo = (poNumber: string) => {
    setPos((prev) =>
      prev.map((po) => (po.poNumber === poNumber ? { ...po, status: 'Approved' } : po))
    );
  };

  const toggleTabZone = (tab: string) => {
    if (mainTabs.includes(tab)) {
      if (mainTabs.length <= 2) return;
      setMainTabs((prev) => prev.filter((t) => t !== tab));
      setMoreTabs((prev) => [tab, ...prev]);
    } else {
      setMoreTabs((prev) => prev.filter((t) => t !== tab));
      setMainTabs((prev) => [...prev, tab]);
    }
  };

  return (
    <div className="space-y-5">
      <div className="p-4 rounded-lg border border-slate-200 bg-white space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-semibold text-slate-950">
            Customize Navigation Preview — Click any section to move between Main Bar &amp; More Menu
          </div>
          <span className="text-[11px] text-slate-500">Saved per user</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
            <div className="text-[11px] font-semibold text-slate-600">Main Top Bar ({mainTabs.length})</div>
            <div className="flex flex-wrap gap-1.5">
              {mainTabs.map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => toggleTabZone(tab)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-950 text-white text-[11px] font-medium hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <span>{tab}</span>
                  <ArrowLeftRight className="w-3 h-3 text-slate-400" />
                </button>
              ))}
            </div>
          </div>

          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
            <div className="text-[11px] font-semibold text-slate-600">More Dropdown Menu ({moreTabs.length})</div>
            <div className="flex flex-wrap gap-1.5">
              {moreTabs.map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => toggleTabZone(tab)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white border border-slate-200 text-slate-700 text-[11px] font-medium hover:border-slate-400 transition-colors cursor-pointer"
                >
                  <span>{tab}</span>
                  <ArrowLeftRight className="w-3 h-3 text-slate-400" />
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        <div className="p-3.5 sm:p-4 rounded-lg border border-slate-200 bg-white">
          <div className="text-xs text-slate-500">Committed Spend</div>
          <div className="mt-1 text-2xl sm:text-3xl font-bold font-mono tabular-nums text-slate-950">
            £{totals.actual.toLocaleString()}
          </div>
          <div className="mt-1 text-xs text-slate-500">Across {pos.length} linked jobs</div>
        </div>
        <div className="p-3.5 sm:p-4 rounded-lg border border-slate-200 bg-white">
          <div className="text-xs text-slate-500">Under Budget</div>
          <div className="mt-1 text-2xl sm:text-3xl font-bold font-mono tabular-nums text-emerald-700">
            +£{totals.variance.toLocaleString()}
          </div>
          <div className="mt-1 text-xs text-slate-500">Budget £{totals.budget.toLocaleString()}</div>
        </div>
        <div className="p-3.5 sm:p-4 rounded-lg border border-slate-200 bg-white">
          <div className="text-xs text-slate-500">Awaiting Approval</div>
          <div className="mt-1 text-2xl sm:text-3xl font-bold font-mono tabular-nums text-slate-950">
            {totals.pending}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {totals.pending === 0 ? 'All POs authorised' : 'Ready for sign-off'}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit overflow-x-auto max-w-full">
        {(['All', 'Pending Approval', 'Approved', 'Invoiced'] as const).map((status) => (
          <button
            key={status}
            type="button"
            onClick={() => setStatusFilter(status)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              statusFilter === status
                ? 'bg-white text-slate-950 shadow-xs'
                : 'text-slate-600 hover:text-slate-950'
            }`}
          >
            {status}
          </button>
        ))}
      </div>

      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[600px]">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500">
                <th className="py-2.5 px-4">PO · Job Ref</th>
                <th className="py-2.5 px-4">Contractor &amp; Scope</th>
                <th className="py-2.5 px-4 text-right">Amount</th>
                <th className="py-2.5 px-4 text-right">Status / Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {visiblePos.map((po) => (
                <tr key={po.poNumber} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-3 px-4 align-top">
                    <div className="font-mono font-semibold tabular-nums text-slate-950">{po.poNumber}</div>
                    <div className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
                      {po.jobRef} · {po.building}
                    </div>
                  </td>
                  <td className="py-3 px-4 align-top">
                    <div className="font-semibold text-slate-900">{po.contractor}</div>
                    <div className="text-slate-500 mt-0.5">{po.workSummary}</div>
                  </td>
                  <td className="py-3 px-4 text-right align-top font-mono font-semibold tabular-nums text-slate-950">
                    £{po.actualGbp.toLocaleString()}
                  </td>
                  <td className="py-3 px-4 text-right align-top">
                    {po.status === 'Pending Approval' ? (
                      <button
                        type="button"
                        onClick={() => approvePo(po.poNumber)}
                        className="px-3 py-1 rounded-md bg-slate-950 hover:bg-slate-800 text-white text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer"
                      >
                        Approve PO
                      </button>
                    ) : (
                      <span
                        className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                          po.status === 'Invoiced' ? 'text-emerald-700' : 'text-blue-700'
                        }`}
                      >
                        <FileText className="w-3 h-3" />
                        {po.status}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
