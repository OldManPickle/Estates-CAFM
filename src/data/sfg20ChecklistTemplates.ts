import type { AssetItem, AssetPpmRegime, ChecklistTemplate } from '../types';

/**
 * Built-in UK Estates SFG20 Statutory & Mandatory Checklist Starter Library.
 * Covers L8 Legionella, Fire Safety (BS 5839 / BS 5266), Combustion (CP15),
 * HVAC / AHU, F-Gas Cooling, Lifts (LOLER), and Electrical (EICR).
 */
export const SYSTEM_SFG20_CHECKLIST_TEMPLATES: ChecklistTemplate[] = [
  {
    id: 'sfg20-l8-monthly-temps',
    orgId: 'system_default',
    sfg20ScheduleCode: '55-01',
    name: 'L8 Legionella — Monthly Sentinel Temperature Checks',
    assetSystem: 'Water Systems',
    frequency: 'Monthly',
    steps: [
      {
        id: 'l8-hot-flow',
        order: 1,
        label: 'Calorifier / DHW flow temperature',
        inputType: 'numeric_reading',
        unit: '°C',
        minThreshold: 60,
        criticality: 'statutory',
        autoRaiseRemedialOnFail: true,
      },
      {
        id: 'l8-hot-return',
        order: 2,
        label: 'DHW return loop temperature',
        inputType: 'numeric_reading',
        unit: '°C',
        minThreshold: 50,
        criticality: 'statutory',
        autoRaiseRemedialOnFail: true,
      },
      {
        id: 'l8-sentinel-hot',
        order: 3,
        label: 'Furthest sentinel hot outlet temperature (after 1 min)',
        inputType: 'numeric_reading',
        unit: '°C',
        minThreshold: 50,
        criticality: 'statutory',
        autoRaiseRemedialOnFail: true,
      },
      {
        id: 'l8-sentinel-cold',
        order: 4,
        label: 'Sentinel cold outlet temperature (after 2 min)',
        inputType: 'numeric_reading',
        unit: '°C',
        maxThreshold: 20,
        criticality: 'statutory',
        autoRaiseRemedialOnFail: true,
      },
      {
        id: 'l8-little-used-flushed',
        order: 5,
        label: 'Little-used outlets flushed and logged',
        inputType: 'pass_fail',
        criticality: 'statutory',
        autoRaiseRemedialOnFail: true,
      },
    ],
  },
  {
    id: 'sfg20-l8-tmv3-6m',
    orgId: 'system_default',
    sfg20ScheduleCode: '55-02',
    name: 'L8 Legionella — 6-Monthly TMV3 Fail-Safe & Temperature Check',
    assetSystem: 'Water Systems',
    frequency: 'Semi-Annual',
    steps: [
      {
        id: 'tmv-mixed-temp',
        order: 1,
        label: 'Blended mixed outlet temperature (target 38–44°C)',
        inputType: 'numeric_reading',
        unit: '°C',
        minThreshold: 38,
        maxThreshold: 44,
        criticality: 'statutory',
        autoRaiseRemedialOnFail: true,
      },
      {
        id: 'tmv-cold-failsafe',
        order: 2,
        label: 'Cold supply isolation fail-safe shutoff test (<2 sec)',
        inputType: 'pass_fail',
        criticality: 'statutory',
        autoRaiseRemedialOnFail: true,
      },
      {
        id: 'tmv-strainers',
        order: 3,
        label: 'Check valves & inlet strainers cleaned and descaled',
        inputType: 'pass_fail',
        criticality: 'advisory',
        autoRaiseRemedialOnFail: false,
      },
    ],
  },
  {
    id: 'sfg20-l8-cwst-annual',
    orgId: 'system_default',
    sfg20ScheduleCode: '55-03',
    name: 'L8 Legionella — Annual Cold Water Storage Tank (CWST) Inspection',
    assetSystem: 'Water Systems',
    frequency: 'Annual',
    steps: [
      {
        id: 'cwst-temp',
        order: 1,
        label: 'Tank stored cold water temperature',
        inputType: 'numeric_reading',
        unit: '°C',
        maxThreshold: 20,
        criticality: 'statutory',
        autoRaiseRemedialOnFail: true,
      },
      {
        id: 'cwst-lid-screen',
        order: 2,
        label: 'Close-fitting lid, insect screens & breather vents intact',
        inputType: 'pass_fail',
        criticality: 'statutory',
        autoRaiseRemedialOnFail: true,
      },
      {
        id: 'cwst-sediment',
        order: 3,
        label: 'Internal condition free of biofilm, corrosion, and heavy sediment',
        inputType: 'pass_fail',
        criticality: 'statutory',
        autoRaiseRemedialOnFail: true,
      },
      {
        id: 'cwst-float-valve',
        order: 4,
        label: 'Ball / float valve operates freely with compliant air gap',
        inputType: 'pass_fail',
        criticality: 'advisory',
        autoRaiseRemedialOnFail: false,
      },
    ],
  },
  {
    id: 'sfg20-fire-weekly-mcp',
    orgId: 'system_default',
    sfg20ScheduleCode: '14-01',
    name: 'Fire Safety — Weekly Manual Call-Point Test (BS 5839)',
    assetSystem: 'Fire & Life Safety',
    frequency: 'Weekly',
    steps: [
      {
        id: 'mcp-zone-ref',
        order: 1,
        label: 'Manual call point tested (Zone / MCP reference)',
        inputType: 'text',
        criticality: 'statutory',
        autoRaiseRemedialOnFail: false,
      },
      {
        id: 'mcp-sounders',
        order: 2,
        label: 'Panel enters fire condition and all sounders/beacons activate',
        inputType: 'pass_fail',
        criticality: 'statutory',
        autoRaiseRemedialOnFail: true,
      },
      {
        id: 'mcp-arc-signal',
        order: 3,
        label: 'ARC / remote monitoring signal confirmed received (or N/A)',
        inputType: 'yes_no_na',
        criticality: 'statutory',
        autoRaiseRemedialOnFail: true,
      },
      {
        id: 'mcp-reset',
        order: 4,
        label: 'Panel reset to Normal with zero fault LEDs showing',
        inputType: 'pass_fail',
        criticality: 'statutory',
        autoRaiseRemedialOnFail: true,
      },
    ],
  },
  {
    id: 'sfg20-fire-6m-bafe',
    orgId: 'system_default',
    sfg20ScheduleCode: '14-02',
    name: 'Fire Safety — 6-Monthly BS 5839-1 Panel & Loop Servicing',
    assetSystem: 'Fire & Life Safety',
    frequency: 'Semi-Annual',
    steps: [
      {
        id: 'fire-battery-load',
        order: 1,
        label: 'Standby battery voltage & load test within manufacturer spec',
        inputType: 'pass_fail',
        criticality: 'statutory',
        autoRaiseRemedialOnFail: true,
      },
      {
        id: 'fire-detectors',
        order: 2,
        label: 'Scheduled percentage of smoke/heat detectors functionally tested',
        inputType: 'pass_fail',
        criticality: 'statutory',
        autoRaiseRemedialOnFail: true,
      },
      {
        id: 'fire-cause-effect',
        order: 3,
        label: 'Cause & effect interfaces (dampers, gas shutoff, door maglocks) verified',
        inputType: 'pass_fail',
        criticality: 'statutory',
        autoRaiseRemedialOnFail: true,
      },
      {
        id: 'fire-cert-issued',
        order: 4,
        label: 'BAFE / BS 5839 Inspection & Servicing Certificate issued',
        inputType: 'pass_fail',
        criticality: 'statutory',
        autoRaiseRemedialOnFail: true,
      },
    ],
  },
  {
    id: 'sfg20-emlt-monthly-flick',
    orgId: 'system_default',
    sfg20ScheduleCode: '15-01',
    name: 'Emergency Lighting — Monthly BS 5266 Flick Test',
    assetSystem: 'Fire & Life Safety',
    frequency: 'Monthly',
    steps: [
      {
        id: 'emlt-illumination',
        order: 1,
        label: 'All escape route & exit luminaires illuminate under mains failure simulation',
        inputType: 'pass_fail',
        criticality: 'statutory',
        autoRaiseRemedialOnFail: true,
      },
      {
        id: 'emlt-charge-led',
        order: 2,
        label: 'All green charging indicator LEDs restored after mains reinstatement',
        inputType: 'pass_fail',
        criticality: 'statutory',
        autoRaiseRemedialOnFail: true,
      },
      {
        id: 'emlt-clean-signage',
        order: 3,
        label: 'Luminaire diffusers and exit legends clean and unobstructed',
        inputType: 'pass_fail',
        criticality: 'advisory',
        autoRaiseRemedialOnFail: false,
      },
    ],
  },
  {
    id: 'sfg20-emlt-annual-3hr',
    orgId: 'system_default',
    sfg20ScheduleCode: '15-02',
    name: 'Emergency Lighting — Annual 3-Hour Full Duration Drain Test',
    assetSystem: 'Fire & Life Safety',
    frequency: 'Annual',
    steps: [
      {
        id: 'emlt-3hr-pass',
        order: 1,
        label: 'All luminaires remained illuminated for full 180-minute rated duration',
        inputType: 'pass_fail',
        criticality: 'statutory',
        autoRaiseRemedialOnFail: true,
      },
      {
        id: 'emlt-lux-level',
        order: 2,
        label: 'Minimum escape route floor lux level recorded',
        inputType: 'numeric_reading',
        unit: 'lux',
        minThreshold: 1,
        criticality: 'statutory',
        autoRaiseRemedialOnFail: true,
      },
      {
        id: 'emlt-recharge',
        order: 3,
        label: 'Mains supply restored and full 24h recharge verified',
        inputType: 'pass_fail',
        criticality: 'statutory',
        autoRaiseRemedialOnFail: true,
      },
    ],
  },
  {
    id: 'sfg20-boiler-monthly-check',
    orgId: 'system_default',
    sfg20ScheduleCode: '05-01',
    name: 'Combustion — Monthly Commercial Boiler Plant Check',
    assetSystem: 'Heating & Boilers',
    frequency: 'Monthly',
    steps: [
      {
        id: 'blr-pressure',
        order: 1,
        label: 'LTHW primary system pressure (target 1.0–2.5 bar)',
        inputType: 'numeric_reading',
        unit: 'bar',
        minThreshold: 1.0,
        maxThreshold: 2.5,
        criticality: 'advisory',
        autoRaiseRemedialOnFail: true,
      },
      {
        id: 'blr-leaks',
        order: 2,
        label: 'No water leaks, condensate blockages, or unusual burner noise',
        inputType: 'pass_fail',
        criticality: 'advisory',
        autoRaiseRemedialOnFail: true,
      },
      {
        id: 'blr-ventilation',
        order: 3,
        label: 'Plant room combustion air grilles clear & gas knock-off accessible',
        inputType: 'pass_fail',
        criticality: 'statutory',
        autoRaiseRemedialOnFail: true,
      },
    ],
  },
  {
    id: 'sfg20-boiler-annual-cp15',
    orgId: 'system_default',
    sfg20ScheduleCode: '05-02',
    name: 'Combustion — Annual Commercial Gas Safety Inspection (CP15)',
    assetSystem: 'Heating & Boilers',
    frequency: 'Annual',
    steps: [
      {
        id: 'cp15-tightness',
        order: 1,
        label: 'Gas supply tightness & soundness test passed',
        inputType: 'pass_fail',
        criticality: 'statutory',
        autoRaiseRemedialOnFail: true,
      },
      {
        id: 'cp15-flue-co-ratio',
        order: 2,
        label: 'Flue gas combustion analysis CO/CO2 ratio (<0.0040)',
        inputType: 'numeric_reading',
        unit: 'ratio',
        maxThreshold: 0.004,
        criticality: 'statutory',
        autoRaiseRemedialOnFail: true,
      },
      {
        id: 'cp15-safety-devices',
        order: 3,
        label: 'Flame failure, high-limit stat, and gas interlock verified',
        inputType: 'pass_fail',
        criticality: 'statutory',
        autoRaiseRemedialOnFail: true,
      },
      {
        id: 'cp15-cert-attached',
        order: 4,
        label: 'Gas Safe Engineer CP15 Certificate issued & attached',
        inputType: 'pass_fail',
        criticality: 'statutory',
        autoRaiseRemedialOnFail: true,
      },
    ],
  },
  {
    id: 'sfg20-ahu-quarterly',
    orgId: 'system_default',
    sfg20ScheduleCode: '03-01',
    name: 'HVAC — Quarterly AHU Filter, Belt & Coil Service',
    assetSystem: 'Ventilation',
    frequency: 'Quarterly',
    steps: [
      {
        id: 'ahu-filter-dp',
        order: 1,
        label: 'Supply filter differential pressure (<250 Pa clean/serviceable)',
        inputType: 'numeric_reading',
        unit: 'Pa',
        maxThreshold: 250,
        criticality: 'advisory',
        autoRaiseRemedialOnFail: true,
      },
      {
        id: 'ahu-belts-bearings',
        order: 2,
        label: 'Fan drive belts, pulleys & motor bearings free of wear/vibration',
        inputType: 'pass_fail',
        criticality: 'advisory',
        autoRaiseRemedialOnFail: true,
      },
      {
        id: 'ahu-condensate',
        order: 3,
        label: 'Condensate drain tray & trap clear, dosed and free-flowing',
        inputType: 'pass_fail',
        criticality: 'statutory',
        autoRaiseRemedialOnFail: true,
      },
      {
        id: 'ahu-dampers',
        order: 4,
        label: 'Intake/extract damper actuators stroke cleanly via BMS',
        inputType: 'pass_fail',
        criticality: 'advisory',
        autoRaiseRemedialOnFail: false,
      },
    ],
  },
  {
    id: 'sfg20-fgas-semi-annual',
    orgId: 'system_default',
    sfg20ScheduleCode: '08-01',
    name: 'Cooling — F-Gas Refrigerant Leak Check & Condenser Service',
    assetSystem: 'Air Conditioning',
    frequency: 'Semi-Annual',
    steps: [
      {
        id: 'fgas-leak-test',
        order: 1,
        label: 'Electronic refrigerant leak check passed across joints & coils',
        inputType: 'pass_fail',
        criticality: 'statutory',
        autoRaiseRemedialOnFail: true,
      },
      {
        id: 'fgas-condenser-clean',
        order: 2,
        label: 'Condenser & evaporator coils cleaned; operating pressures nominal',
        inputType: 'pass_fail',
        criticality: 'advisory',
        autoRaiseRemedialOnFail: false,
      },
      {
        id: 'fgas-log-updated',
        order: 3,
        label: 'F-Gas register log updated with kg charge / CO2e tonnes',
        inputType: 'pass_fail',
        criticality: 'statutory',
        autoRaiseRemedialOnFail: true,
      },
    ],
  },
  {
    id: 'sfg20-lift-monthly-check',
    orgId: 'system_default',
    sfg20ScheduleCode: '38-01',
    name: 'Lifts — Monthly Autodialler & Door Safety Check',
    assetSystem: 'Lifts',
    frequency: 'Monthly',
    steps: [
      {
        id: 'lift-autodialler',
        order: 1,
        label: 'In-car emergency alarm & 24/7 autodialler voice test confirmed',
        inputType: 'pass_fail',
        criticality: 'statutory',
        autoRaiseRemedialOnFail: true,
      },
      {
        id: 'lift-door-edge',
        order: 2,
        label: 'Door safety curtain / obstruction reopen sensor functions cleanly',
        inputType: 'pass_fail',
        criticality: 'statutory',
        autoRaiseRemedialOnFail: true,
      },
      {
        id: 'lift-levelling',
        order: 3,
        label: 'Floor levelling accuracy, car lighting & landing indicators OK',
        inputType: 'pass_fail',
        criticality: 'advisory',
        autoRaiseRemedialOnFail: false,
      },
    ],
  },
  {
    id: 'sfg20-lift-6m-loler',
    orgId: 'system_default',
    sfg20ScheduleCode: '38-02',
    name: 'Lifts — 6-Monthly LOLER Thorough Examination',
    assetSystem: 'Lifts',
    frequency: 'Semi-Annual',
    steps: [
      {
        id: 'loler-safety-gear',
        order: 1,
        label: 'Overspeed governor, suspension ropes & safety gear inspected',
        inputType: 'pass_fail',
        criticality: 'statutory',
        autoRaiseRemedialOnFail: true,
      },
      {
        id: 'loler-cat-a',
        order: 2,
        label: 'Zero Category A (immediate danger) defects identified',
        inputType: 'pass_fail',
        criticality: 'statutory',
        autoRaiseRemedialOnFail: true,
      },
      {
        id: 'loler-report-issued',
        order: 3,
        label: 'SAFed Competent Person LOLER Report issued & attached',
        inputType: 'pass_fail',
        criticality: 'statutory',
        autoRaiseRemedialOnFail: true,
      },
    ],
  },
  {
    id: 'sfg20-elec-5yr-eicr',
    orgId: 'system_default',
    sfg20ScheduleCode: '12-01',
    name: 'Electrical — 5-Year Fixed Wire Inspection (EICR)',
    assetSystem: 'Electrical',
    frequency: '5-Year',
    steps: [
      {
        id: 'eicr-c1-c2',
        order: 1,
        label: 'Zero unresolved C1 (Danger Present) or C2 (Potentially Dangerous) observations',
        inputType: 'pass_fail',
        criticality: 'statutory',
        autoRaiseRemedialOnFail: true,
      },
      {
        id: 'eicr-rcd-trips',
        order: 2,
        label: 'RCD trip times & earth loop impedance (Zs) within BS 7671 limits',
        inputType: 'pass_fail',
        criticality: 'statutory',
        autoRaiseRemedialOnFail: true,
      },
      {
        id: 'eicr-cert',
        order: 3,
        label: 'NICEIC / NAPIT EICR Satisfactory certificate attached',
        inputType: 'pass_fail',
        criticality: 'statutory',
        autoRaiseRemedialOnFail: true,
      },
    ],
  },
];

export function getAllChecklistTemplates(
  customTemplates: ChecklistTemplate[] = []
): ChecklistTemplate[] {
  const byId = new Map<string, ChecklistTemplate>();
  for (const tpl of SYSTEM_SFG20_CHECKLIST_TEMPLATES) {
    byId.set(tpl.id, tpl);
  }
  for (const tpl of customTemplates) {
    byId.set(tpl.id, tpl);
  }
  return Array.from(byId.values());
}

export function getChecklistTemplateById(
  templateId?: string,
  customTemplates: ChecklistTemplate[] = []
): ChecklistTemplate | undefined {
  if (!templateId) return undefined;
  return (
    customTemplates.find((t) => t.id === templateId) ||
    SYSTEM_SFG20_CHECKLIST_TEMPLATES.find((t) => t.id === templateId)
  );
}

function addDaysIsoLocal(baseDate: Date, days: number): string {
  const d = new Date(baseDate.getTime() + days * 24 * 60 * 60 * 1000);
  return d.toISOString().slice(0, 10);
}

/**
 * Generates authentic multi-frequency UK Estates PPM regimes for a given asset
 * based on its SFG20 discipline, system, and description.
 */
export function suggestDefaultRegimesForAsset(
  asset: AssetItem,
  orgId: string,
  referenceDate: Date = new Date()
): AssetPpmRegime[] {
  const hay = `${asset.assetCode} ${asset.assetDescription} ${asset.assetSystem} ${asset.sfg20Code || ''}`.toLowerCase();
  const nowIso = referenceDate.toISOString();
  const baseDue =
    asset.nextDueDate && /^\d{4}-\d{2}-\d{2}$/.test(asset.nextDueDate)
      ? asset.nextDueDate
      : addDaysIsoLocal(referenceDate, 14);
  const contractorLabel = asset.assignedTo || 'Approved Specialist Contractor';

  // 1. Fire Alarm / Life Safety
  if (/(fire\s*alarm|smoke\s*detect|call\s*point|bs\s*5839)/.test(hay)) {
    return [
      {
        id: `REG-${asset.id}-WEEKLY-MCP`,
        orgId,
        assetId: asset.id,
        regimeName: 'Weekly Call-Point Test (BS 5839)',
        sfg20ScheduleCode: '14-01',
        sfg20Tier: 'Statutory',
        frequency: 'Weekly',
        anchorMode: 'fixed_schedule',
        nextDueDate: addDaysIsoLocal(referenceDate, 4),
        assignedTo: 'In-House Estates',
        checklistTemplateId: 'sfg20-fire-weekly-mcp',
        requiresCertificate: false,
        estimatedHours: 0.5,
        active: true,
        updatedAt: nowIso,
      },
      {
        id: `REG-${asset.id}-6M-BAFE`,
        orgId,
        assetId: asset.id,
        regimeName: '6-Monthly BAFE Panel & Loop Service',
        sfg20ScheduleCode: '14-02',
        sfg20Tier: 'Statutory',
        frequency: 'Semi-Annual',
        anchorMode: 'fixed_schedule',
        nextDueDate: baseDue,
        assignedTo: contractorLabel,
        checklistTemplateId: 'sfg20-fire-6m-bafe',
        requiresCertificate: true,
        estimatedHours: 4,
        active: true,
        updatedAt: nowIso,
      },
    ];
  }

  // 2. Emergency Lighting
  if (/(emergency\s*light|emlt|bs\s*5266|exit\s*sign)/.test(hay)) {
    return [
      {
        id: `REG-${asset.id}-M-FLICK`,
        orgId,
        assetId: asset.id,
        regimeName: 'Monthly Emergency Lighting Flick Test',
        sfg20ScheduleCode: '15-01',
        sfg20Tier: 'Statutory',
        frequency: 'Monthly',
        anchorMode: 'fixed_schedule',
        nextDueDate: addDaysIsoLocal(referenceDate, 10),
        assignedTo: 'In-House Estates',
        checklistTemplateId: 'sfg20-emlt-monthly-flick',
        requiresCertificate: false,
        estimatedHours: 1,
        active: true,
        updatedAt: nowIso,
      },
      {
        id: `REG-${asset.id}-A-3HR`,
        orgId,
        assetId: asset.id,
        regimeName: 'Annual 3-Hour Full Duration Drain Test',
        sfg20ScheduleCode: '15-02',
        sfg20Tier: 'Statutory',
        frequency: 'Annual',
        anchorMode: 'fixed_schedule',
        nextDueDate: baseDue,
        assignedTo: contractorLabel,
        checklistTemplateId: 'sfg20-emlt-annual-3hr',
        requiresCertificate: true,
        estimatedHours: 4,
        active: true,
        updatedAt: nowIso,
      },
    ];
  }

  // 3. Commercial Boilers / Heating
  if (/(boiler|burner|comb|gas|lthw)/.test(hay)) {
    return [
      {
        id: `REG-${asset.id}-M-CHECK`,
        orgId,
        assetId: asset.id,
        regimeName: 'Monthly Plant Pressure & Visual Check',
        sfg20ScheduleCode: '05-01',
        sfg20Tier: 'Mandatory',
        frequency: 'Monthly',
        anchorMode: 'from_completion',
        nextDueDate: addDaysIsoLocal(referenceDate, 12),
        assignedTo: 'In-House Estates',
        checklistTemplateId: 'sfg20-boiler-monthly-check',
        requiresCertificate: false,
        estimatedHours: 0.75,
        active: true,
        updatedAt: nowIso,
      },
      {
        id: `REG-${asset.id}-A-CP15`,
        orgId,
        assetId: asset.id,
        regimeName: 'Annual Gas Safe CP15 Service & Flue Analysis',
        sfg20ScheduleCode: '05-02',
        sfg20Tier: 'Statutory',
        frequency: 'Annual',
        anchorMode: 'fixed_schedule',
        nextDueDate: baseDue,
        assignedTo: contractorLabel,
        checklistTemplateId: 'sfg20-boiler-annual-cp15',
        requiresCertificate: true,
        estimatedHours: 3,
        active: true,
        updatedAt: nowIso,
      },
    ];
  }

  // 4. Water Systems / Calorifiers / CWST / Legionella
  if (/(water|calorifier|cwst|legionella|tmv|dhw|watr)/.test(hay)) {
    return [
      {
        id: `REG-${asset.id}-M-L8`,
        orgId,
        assetId: asset.id,
        regimeName: 'Monthly L8 Sentinel Temperature Monitoring',
        sfg20ScheduleCode: '55-01',
        sfg20Tier: 'Statutory',
        frequency: 'Monthly',
        anchorMode: 'fixed_schedule',
        nextDueDate: addDaysIsoLocal(referenceDate, 7),
        assignedTo: 'In-House Estates',
        checklistTemplateId: 'sfg20-l8-monthly-temps',
        requiresCertificate: false,
        estimatedHours: 1,
        active: true,
        updatedAt: nowIso,
      },
      {
        id: `REG-${asset.id}-6M-TMV`,
        orgId,
        assetId: asset.id,
        regimeName: '6-Monthly TMV3 Fail-Safe & Hygiene Inspection',
        sfg20ScheduleCode: '55-02',
        sfg20Tier: 'Statutory',
        frequency: 'Semi-Annual',
        anchorMode: 'fixed_schedule',
        nextDueDate: baseDue,
        assignedTo: contractorLabel,
        checklistTemplateId: 'sfg20-l8-tmv3-6m',
        requiresCertificate: true,
        estimatedHours: 2.5,
        active: true,
        updatedAt: nowIso,
      },
    ];
  }

  // 5. Lifts / Vertical Transportation
  if (/(lift|elevator|loler|hoist)/.test(hay)) {
    return [
      {
        id: `REG-${asset.id}-M-LIFT`,
        orgId,
        assetId: asset.id,
        regimeName: 'Monthly Autodialler & Door Safety Check',
        sfg20ScheduleCode: '38-01',
        sfg20Tier: 'Statutory',
        frequency: 'Monthly',
        anchorMode: 'fixed_schedule',
        nextDueDate: addDaysIsoLocal(referenceDate, 9),
        assignedTo: 'In-House Estates',
        checklistTemplateId: 'sfg20-lift-monthly-check',
        requiresCertificate: false,
        estimatedHours: 0.5,
        active: true,
        updatedAt: nowIso,
      },
      {
        id: `REG-${asset.id}-6M-LOLER`,
        orgId,
        assetId: asset.id,
        regimeName: '6-Monthly LOLER Thorough Examination',
        sfg20ScheduleCode: '38-02',
        sfg20Tier: 'Statutory',
        frequency: 'Semi-Annual',
        anchorMode: 'fixed_schedule',
        nextDueDate: baseDue,
        assignedTo: contractorLabel,
        checklistTemplateId: 'sfg20-lift-6m-loler',
        requiresCertificate: true,
        estimatedHours: 3,
        active: true,
        updatedAt: nowIso,
      },
    ];
  }

  // 6. Ventilation / AHUs
  if (/(ahu|air\s*handl|vent|extract|fcu)/.test(hay)) {
    return [
      {
        id: `REG-${asset.id}-Q-AHU`,
        orgId,
        assetId: asset.id,
        regimeName: 'Quarterly AHU Filter, Belt & Drain Service',
        sfg20ScheduleCode: '03-01',
        sfg20Tier: 'Mandatory',
        frequency: 'Quarterly',
        anchorMode: 'from_completion',
        nextDueDate: baseDue,
        assignedTo: contractorLabel,
        checklistTemplateId: 'sfg20-ahu-quarterly',
        requiresCertificate: false,
        estimatedHours: 2,
        active: true,
        updatedAt: nowIso,
      },
    ];
  }

  // 7. Chillers / AC / F-Gas
  if (/(chill|ac\b|air\s*con|vrf|vrv|f-gas|acon)/.test(hay)) {
    return [
      {
        id: `REG-${asset.id}-6M-FGAS`,
        orgId,
        assetId: asset.id,
        regimeName: '6-Monthly F-Gas Leak Check & Condenser Service',
        sfg20ScheduleCode: '08-01',
        sfg20Tier: 'Statutory',
        frequency: 'Semi-Annual',
        anchorMode: 'fixed_schedule',
        nextDueDate: baseDue,
        assignedTo: contractorLabel,
        checklistTemplateId: 'sfg20-fgas-semi-annual',
        requiresCertificate: true,
        estimatedHours: 2.5,
        active: true,
        updatedAt: nowIso,
      },
    ];
  }

  // Default fallback regime mirroring current asset settings
  return [
    {
      id: `REG-${asset.id}-PRIMARY`,
      orgId,
      assetId: asset.id,
      regimeName: `${asset.ppmFrequency || 'Annual'} Scheduled PPM`,
      sfg20ScheduleCode: asset.sfg20Code || undefined,
      sfg20Tier: asset.sfg20Tier || 'Mandatory',
      frequency: asset.ppmFrequency === 'None' ? 'Annual' : asset.ppmFrequency || 'Annual',
      anchorMode: 'from_completion',
      nextDueDate: baseDue,
      lastCompletedDate: asset.lastCompletedDate,
      assignedTo: contractorLabel,
      requiresCertificate: asset.sfg20Tier === 'Statutory',
      estimatedHours: asset.estimatedHours || 2,
      active: true,
      updatedAt: nowIso,
    },
  ];
}
