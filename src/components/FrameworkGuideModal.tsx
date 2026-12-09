import React from 'react';
import { X, Zap, ShieldAlert, AlertTriangle, Info, BookOpen, Layers, CheckCircle2, Cpu, FileSpreadsheet } from 'lucide-react';
import { STANDARD_ASSET_SYSTEMS, SYSTEM_DISCIPLINE_COVERAGE } from '../utils/assetSystems';
import { SFG20_CODES } from '../utils/sfg20Codes';

interface FrameworkGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const FrameworkGuideModal: React.FC<FrameworkGuideModalProps> = ({
  isOpen,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto animate-fadeIn">
      <div className="bg-white rounded-lg shadow-2xl border-2 border-slate-200 w-full max-w-3xl overflow-hidden my-8">
        
        {/* Header - Bold Typography */}
        <div className="bg-blue-900 text-white px-6 py-4 flex items-center justify-between border-b-2 border-blue-950">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded bg-blue-800 text-white shrink-0 font-bold">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-black tracking-tight uppercase">Estates Standards &amp; CAFM Alignment</h2>
              <p className="text-xs font-bold text-slate-300 mt-0.5 uppercase tracking-wider">
                Goodenough College CLOC &amp; PLR Frameworks, SFG20 Compliance, and MRI Evolution
              </p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-300 hover:text-white p-1 rounded">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-6 text-xs text-slate-700 max-h-[80vh] overflow-y-auto">
          
          {/* Section 1: CLOC & PLR Frameworks */}
          <div>
            <h3 className="text-xs font-black uppercase tracking-wider text-blue-900 mb-3 flex items-center gap-1.5">
              <Zap className="w-4 h-4 text-blue-700" />
              1. CLOC &amp; PLR Operational Frameworks
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              
              <div className="p-4 bg-blue-50/70 rounded-lg border-2 border-blue-200 space-y-2">
                <h4 className="text-sm font-black text-blue-950 uppercase flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-blue-700"></span>
                  CLOC: Clear Lines of Communication
                </h4>
                <p className="text-slate-700 font-medium leading-relaxed">
                  Establishes unmistakable accountability for every physical asset. Every statutory register line requires an assigned In-House Lead or Approved Specialist Contractor with explicit permit requirements (e.g. Working at Height, Hot Works) to eliminate operational ambiguity.
                </p>
                <div className="pt-2 border-t border-blue-200 flex items-center gap-2 text-[11px] text-blue-900 font-black uppercase">
                  <CheckCircle2 className="w-3.5 h-3.5 text-blue-700" />
                  Direct CAFM Task Routing &amp; Escalation SLAs
                </div>
              </div>

              <div className="p-4 bg-emerald-50/70 rounded-lg border-2 border-emerald-200 space-y-2">
                <h4 className="text-sm font-black text-emerald-950 uppercase flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-700"></span>
                  PLR: Path of Least Resistance
                </h4>
                <p className="text-slate-700 font-medium leading-relaxed">
                  Removes administrative drag in PPM scheduling. Uses 1-click frequency presets (+1M, +3M, +1Y), instant client-side Excel ingestion, batch updates, and automated segregation of virtual parent categories to keep task counts accurate.
                </p>
                <div className="pt-2 border-t border-emerald-200 flex items-center gap-2 text-[11px] text-emerald-900 font-black uppercase">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                  Zero Friction Ingestion &amp; Live Storage Sync
                </div>
              </div>

            </div>
          </div>

          {/* Section 2: SFG20 Standards */}
          <div className="pt-4 border-t-2 border-slate-100">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-900 mb-3 flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4 text-red-600" />
              2. SFG20 Standard Color Coding &amp; Compliance Tiers
            </h3>

            <div className="space-y-3">
              
              <div className="flex items-start gap-3 p-3.5 bg-red-50/70 border-2 border-red-200 rounded-lg">
                <div className="p-2 rounded bg-red-100 text-red-700 shrink-0 font-bold">
                  <ShieldAlert className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-black text-red-900 uppercase">Statutory (Red - #DC2626)</span>
                    <span className="text-[10px] bg-red-200 text-red-900 px-2 py-0.5 rounded font-black uppercase">Legal Requirement</span>
                  </div>
                  <p className="text-slate-700 font-medium mt-1 leading-relaxed">
                    Legally mandated maintenance required under UK Health &amp; Safety legislation. Examples: LOLER 1998 Eyebolt Proof Testing, Passenger Lift Safety Examinations, Gas Safety (Installation and Use) Regs, BS 5839 Fire Alarm Panels &amp; BS 9999 Dampers, ACOP L8 Legionella Water Hygiene, and BS 5266 Emergency Lighting.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 p-3.5 bg-orange-50/70 border-2 border-orange-200 rounded-lg">
                <div className="p-2 rounded bg-orange-100 text-orange-700 shrink-0 font-bold">
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-black text-orange-900 uppercase">Mandatory (Orange - #EA580C)</span>
                    <span className="text-[10px] bg-orange-200 text-orange-900 px-2 py-0.5 rounded font-black uppercase">Business Critical</span>
                  </div>
                  <p className="text-slate-700 font-medium mt-1 leading-relaxed">
                    Essential operational tasks required to maintain equipment warranties, prevent costly breakdowns, and uphold college environmental conditions. Examples: Chiller F-Gas leak checks, AHU filter renewals, Grundfos booster pumps, and security CCTV servers.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 p-3.5 bg-blue-50/70 border-2 border-blue-200 rounded-lg">
                <div className="p-2 rounded bg-blue-100 text-blue-700 shrink-0 font-bold">
                  <Info className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-black text-blue-900 uppercase">Discretionary (Blue - #2563EB)</span>
                    <span className="text-[10px] bg-blue-200 text-blue-900 px-2 py-0.5 rounded font-black uppercase">Good Practice</span>
                  </div>
                  <p className="text-slate-700 font-medium mt-1 leading-relaxed">
                    Tasks undertaken for aesthetic upkeep, comfort, or discretionary lifecycle enhancement. Examples: Great Hall historic chandelier winch checks, decorative lighting, and estate reserve equipment testing.
                  </p>
                </div>
              </div>

            </div>

            {/* SFG20 Code Taxonomy Table */}
            <div className="mt-4 border-2 border-slate-200 rounded-lg overflow-hidden">
              <div className="bg-slate-100 px-3 py-2 border-b-2 border-slate-200 flex items-center justify-between">
                <span className="font-black text-[11px] uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                  <FileSpreadsheet className="w-3.5 h-3.5 text-blue-700" />
                  SFG20 Standard Codes &amp; Full Natural Language Meanings (13 Standard Schedules)
                </span>
                <span className="text-[10px] font-bold text-slate-500 uppercase">CAFM &amp; Export Standard</span>
              </div>
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 text-slate-800 border-b border-slate-200 font-black text-[11px] uppercase">
                  <tr>
                    <th className="py-2 px-3 w-28">SFG20 Code</th>
                    <th className="py-2 px-3">Natural Language Meaning</th>
                    <th className="py-2 px-3 w-36 text-right">Engineering Category</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 font-medium">
                  {SFG20_CODES.map((item, idx) => (
                    <tr key={item.code} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/50'}>
                      <td className="py-1.5 px-3 font-mono font-bold text-blue-900 text-xs">
                        <span className="bg-blue-50 px-1.5 py-0.5 rounded border border-blue-200">
                          {item.code}
                        </span>
                      </td>
                      <td className="py-1.5 px-3 font-bold text-slate-800">
                        {item.meaning}
                      </td>
                      <td className="py-1.5 px-3 text-right">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded uppercase bg-slate-100 text-slate-700 border border-slate-200">
                          {item.category}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Section 3: BSRIA Risk & Virtual Parent Segregation */}
          <div className="pt-4 border-t-2 border-slate-100">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-900 mb-3 flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-purple-700" />
              3. Virtual Parent Segregation &amp; MRI Evolution Alignment
            </h3>

            <div className="p-4 bg-slate-50 border-2 border-slate-200 rounded-lg space-y-2">
              <p className="text-slate-700 font-medium leading-relaxed">
                In CAFM exports (Concept / MRI Evolution), top-level grouping items such as <strong className="text-purple-900 font-black">&quot;Parent Eyebolts&quot;</strong> represent administrative anchors rather than distinct physical equipment. The tracker automatically detects and segregates these records using the <strong>Asset Group</strong> column, preventing false inflation of maintenance work orders while retaining full hierarchy visibility.
              </p>
              <div className="pt-2 flex items-center gap-4 text-[11px] font-black uppercase text-slate-600">
                <span>• BSRIA Criticality Score: 1 (Low) to 5 (Critical)</span>
                <span>• Default Sanitization: General Campus for blank location spaces</span>
              </div>
            </div>
          </div>

          {/* Section 4: Industry-Standard Natural Language Systems / Disciplines */}
          <div className="pt-4 border-t-2 border-slate-100">
            <h3 className="text-xs font-black uppercase tracking-wider text-blue-900 mb-3 flex items-center gap-1.5">
              <Cpu className="w-4 h-4 text-blue-700" />
              4. Asset System / Discipline Standard Taxonomy (14 Disciplines)
            </h3>

            <div className="border-2 border-slate-200 rounded-lg overflow-hidden">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-100 text-slate-900 border-b-2 border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3 font-black uppercase tracking-wider w-1/2">Natural Language Option</th>
                    <th className="py-2.5 px-3 font-black uppercase tracking-wider w-1/2">Covers Industry Disciplines / Subsystems</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {STANDARD_ASSET_SYSTEMS.map((sys, idx) => (
                    <tr key={sys} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/60'}>
                      <td className="py-2 px-3 font-bold text-slate-900">
                        {sys}
                      </td>
                      <td className="py-2 px-3 text-slate-600 font-medium">
                        {SYSTEM_DISCIPLINE_COVERAGE[sys] || 'General Equipment'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t-2 border-slate-200 flex items-center justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 text-xs font-bold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors shadow-xs uppercase tracking-wider"
          >
            Understood &amp; Close
          </button>
        </div>

      </div>
    </div>
  );
};
