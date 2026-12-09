/**
 * Standard Facilities Management & Asset Engineering Systems / Disciplines
 * Maps industry-standard abbreviations to full Natural Language equivalents.
 */

export interface SystemMapping {
  abbreviation: string;
  naturalLanguage: string;
  description?: string;
}

export const DEFAULT_BUILDINGS: string[] = [
  'London House',
  'William Goodenough House',
  'The Georgian House',
  'The Burn',
];

const UNASSIGNED_BUILDING_VALUES = new Set([
  '',
  'unassigned',
  'unassigned assets',
  'none',
  'n/a',
  'not assigned',
  'pending',
  'tbd',
  'unallocated',
]);

/**
 * Fast O(1) check to identify if an asset's building is unassigned or placeholder
 */
export function isUnassignedBuilding(building?: string | null): boolean {
  if (!building) return true;
  return UNASSIGNED_BUILDING_VALUES.has(building.trim().toLowerCase());
}

export const DEFAULT_LOCATIONS_BY_BUILDING: Record<string, string[]> = {
  'London House': [
    'London House Kitchen',
    'Basement Main Plant Room',
    'Great Hall',
    'Main Quadrangle',
    'Library & Mezzanine',
    'Porters Lodge & Security Hub',
    'Roof Plant Room 3',
  ],
  'William Goodenough House': [
    'Mecklenburgh Wing Roof Level 5',
    'Ground Floor Tank Room',
    'Electrical Switchroom Ground Floor',
    'South Plant Room Level -1',
  ],
};

export const STANDARD_ASSET_SYSTEMS: string[] = [
  'Heating, Ventilation, Air Conditioning & Mechanical',
  'Fire & Life Safety',
  'Vertical Transportation',
  'Electrical & Power Distribution',
  'Water Services & Hygiene',
  'Safety & Fall Protection',
  'Security & Access Control',
  'Commercial Catering & Gas Safety',
  'Building Fabric & Roof Safety',
  'Lifting & Access Equipment',
  'Building Management Systems & Automation',
  'Estate Infrastructure & Grounds',
  'Electrical & Heritage Fabric',
  'General Estate Equipment',
];

const STANDARD_ASSET_SYSTEMS_LOOKUP = new Map<string, string>(
  STANDARD_ASSET_SYSTEMS.map((s) => [s.toLowerCase(), s])
);

export const SYSTEM_DISCIPLINE_COVERAGE: Record<string, string> = {
  'Heating, Ventilation, Air Conditioning & Mechanical': 'Boilers, Chillers, AHUs, FCUs, VRF/VRV, Extract Fans & Pumps',
  'Fire & Life Safety': 'Automatic Fire Detection, Alarm Panels, Dampers & Suppression',
  'Vertical Transportation': 'Passenger Lifts, Goods Hoists, Service Elevators & LOLER Plant',
  'Electrical & Power Distribution': 'LV/HV Switchgear, Distribution Boards, Generators & Emergency Lighting',
  'Water Services & Hygiene': 'Potable Water, Calorifiers, Pumps & Legionella ACOP L8 Compliance',
  'Safety & Fall Protection': 'Man-Safe Roof Systems, Eyebolts, Parapets & Abseil Anchors',
  'Security & Access Control': 'Access Card Readers, CCTV, Intercoms & Intruder Detection',
  'Commercial Catering & Gas Safety': 'Kitchen Cooking Ranges, Gas Interlocks, Canopies & Solenoids',
  'Building Fabric & Roof Safety': 'Architectural Envelope, Cladding, Glazing & Roof Structures',
  'Lifting & Access Equipment': 'Gantry Cranes, MEWPs, Winches & Monorails',
  'Building Management Systems & Automation': 'BMS, BACS, Field Controllers & Energy Monitoring',
  'Estate Infrastructure & Grounds': 'Underground Drainage, Roadways, Boundary Gates & Utilities',
  'Electrical & Heritage Fabric': 'Specialist Conservation Lighting & Historic Infrastructure',
  'General Estate Equipment': 'Facility Reserves, Compactors & Communal Plant',
  // Direct SFG20 Natural Language Mappings
  'Access Equipment (e.g., fall arrest, cradles)': 'Man-Safe systems, fall arrest, eyebolts, suspended cradles, abseil anchors, ladders & lifting winches',
  'Air Conditioning': 'Chillers, VRF/VRV systems, split units, fan coil units (FCUs), condenser coils & DX cooling',
  'Building Fabric': 'Roofs, cladding, curtain walling, doors, windows, structural brickwork, ceilings & envelope',
  'Catering Equipment': 'Commercial kitchen appliances, ovens, ranges, fryers, dishwashers, canopies & gas interlocks',
  'Combustion Equipment (e.g., commercial boilers)': 'Commercial gas/oil boilers, burners, flues, pressure vessels & combustion safety',
  'Controls (e.g., BMS)': 'Building Management Systems (BMS), outstations, DDC controllers, field sensors & actuators',
  'Heating': 'LPHW heating circuits, radiators, underfloor heating, radiant panels, calorifiers & circulation pumps',
  'Management (e.g., audits, risk assessments)': 'Statutory compliance audits, water hygiene logbooks, fire risk assessments & condition surveys',
  'Public Health (e.g., plumbing, sewage ejectors, drainage)': 'Above/below ground drainage, grease traps, sewage ejectors, sump pumps, soil stacks & sanitaryware',
  'Security Systems': 'CCTV cameras, access control, maglocks, biometric readers, intercoms & intruder alarms',
  'Water Systems': 'Cold water storage tanks (CWST), booster pumps, hot water calorifiers, UV filters & ACOP L8 compliance',
  'Ventilation (e.g., AHUs)': 'Air handling units (AHUs), supply & extract fans, smoke dampers, attenuators & ductwork',
  'Specialist / Miscellaneous / Other': 'Specialist estates plant, compactors, barriers, heritage lighting & miscellaneous fixtures',
};

/**
 * Returns human-readable list of industry disciplines and subsystems covered by the given Natural Language system.
 */
export function getSystemCoverage(systemName?: string): string {
  if (!systemName) return 'Facility Reserves, Compactors & Communal Plant';
  const resolved = toNaturalLanguageSystem(systemName);
  return SYSTEM_DISCIPLINE_COVERAGE[resolved] || 'General Engineering Plant & Facilities';
}

export const SYSTEM_ABBREVIATION_MAP: Record<string, string> = {
  // HVAC / Mechanical
  'HVAC': 'Heating, Ventilation, Air Conditioning & Mechanical',
  'HVAC & MECH': 'Heating, Ventilation, Air Conditioning & Mechanical',
  'HVAC & MECHANICAL': 'Heating, Ventilation, Air Conditioning & Mechanical',
  'HVAC/MECH': 'Heating, Ventilation, Air Conditioning & Mechanical',
  'HVAC/MECHANICAL': 'Heating, Ventilation, Air Conditioning & Mechanical',
  'MECH': 'Heating, Ventilation, Air Conditioning & Mechanical',
  'MECHANICAL': 'Heating, Ventilation, Air Conditioning & Mechanical',
  'M&E': 'Heating, Ventilation, Air Conditioning & Mechanical',
  'M & E': 'Heating, Ventilation, Air Conditioning & Mechanical',
  'AHU': 'Heating, Ventilation, Air Conditioning & Mechanical',
  'FCU': 'Heating, Ventilation, Air Conditioning & Mechanical',
  'VRF': 'Heating, Ventilation, Air Conditioning & Mechanical',
  'VRV': 'Heating, Ventilation, Air Conditioning & Mechanical',
  'AC': 'Heating, Ventilation, Air Conditioning & Mechanical',
  'A/C': 'Heating, Ventilation, Air Conditioning & Mechanical',
  'AIR CON': 'Heating, Ventilation, Air Conditioning & Mechanical',
  'AIR CONDITIONING': 'Heating, Ventilation, Air Conditioning & Mechanical',
  'CHILLER': 'Heating, Ventilation, Air Conditioning & Mechanical',
  'BOILER': 'Heating, Ventilation, Air Conditioning & Mechanical',
  'VENTILATION': 'Heating, Ventilation, Air Conditioning & Mechanical',
  'HEATING': 'Heating, Ventilation, Air Conditioning & Mechanical',

  // Fire & Life Safety
  'FLS': 'Fire & Life Safety',
  'FLS / FA': 'Fire & Life Safety',
  'FLS/FA': 'Fire & Life Safety',
  'FS / FP': 'Fire & Life Safety',
  'FS/FP': 'Fire & Life Safety',
  'FS': 'Fire & Life Safety',
  'FP': 'Fire & Life Safety',
  'FA': 'Fire & Life Safety',
  'FIRE': 'Fire & Life Safety',
  'FIRE & LIFE SAFETY': 'Fire & Life Safety',
  'FIRE AND LIFE SAFETY': 'Fire & Life Safety',
  'FIRE SAFETY & PROTECTION': 'Fire & Life Safety',
  'FIRE ALARM': 'Fire & Life Safety',
  'SPRINKLER': 'Fire & Life Safety',
  'SMOKE CONTROL': 'Fire & Life Safety',
  'FIRE DAMPERS': 'Fire & Life Safety',
  'EXTINGUISHERS': 'Fire & Life Safety',

  // Vertical Transportation
  'VT': 'Vertical Transportation',
  'VT / LOLER': 'Vertical Transportation',
  'VT/LOLER': 'Vertical Transportation',
  'LOLER': 'Vertical Transportation',
  'LIFT': 'Vertical Transportation',
  'LIFTS': 'Vertical Transportation',
  'ELEVATOR': 'Vertical Transportation',
  'ELEVATORS': 'Vertical Transportation',
  'PASSENGER LIFT': 'Vertical Transportation',
  'GOODS LIFT': 'Vertical Transportation',

  // Electrical & Power
  'ELEC': 'Electrical & Power Distribution',
  'ELEC / EPD': 'Electrical & Power Distribution',
  'ELEC/EPD': 'Electrical & Power Distribution',
  'EPD': 'Electrical & Power Distribution',
  'ELECTRICAL': 'Electrical & Power Distribution',
  'ELECTRICAL SYSTEMS': 'Electrical & Power Distribution',
  'ELECTRICAL & POWER DISTRIBUTION': 'Electrical & Power Distribution',
  'ELECTRICAL AND POWER DISTRIBUTION': 'Electrical & Power Distribution',
  'LV': 'Electrical & Power Distribution',
  'HV': 'Electrical & Power Distribution',
  'SWITCHGEAR': 'Electrical & Power Distribution',
  'DISTRIBUTION BOARD': 'Electrical & Power Distribution',
  'LIGHTING': 'Electrical & Power Distribution',
  'EMERGENCY LIGHTING': 'Electrical & Power Distribution',
  'UPS': 'Electrical & Power Distribution',
  'GENERATOR': 'Electrical & Power Distribution',

  // Water & Hygiene
  'WSH': 'Water Services & Hygiene',
  'WSH / L8': 'Water Services & Hygiene',
  'WSH/L8': 'Water Services & Hygiene',
  'WHP / WSH': 'Water Services & Hygiene',
  'WHP/WSH': 'Water Services & Hygiene',
  'WHP': 'Water Services & Hygiene',
  'L8': 'Water Services & Hygiene',
  'PLUMB': 'Water Services & Hygiene',
  'PLUMBING': 'Water Services & Hygiene',
  'WATER': 'Water Services & Hygiene',
  'WATER SERVICES & HYGIENE': 'Water Services & Hygiene',
  'WATER HYGIENE & PLUMBING': 'Water Services & Hygiene',
  'LEGIONELLA': 'Water Services & Hygiene',
  'CALORIFIERS': 'Water Services & Hygiene',
  'BOOSTER PUMPS': 'Water Services & Hygiene',

  // Safety & Fall Protection
  'SFP': 'Safety & Fall Protection',
  'SFP / SAF': 'Safety & Fall Protection',
  'SFP/SAF': 'Safety & Fall Protection',
  'SAF': 'Safety & Fall Protection',
  'SAFETY': 'Safety & Fall Protection',
  'SAFETY & FALL PROTECTION': 'Safety & Fall Protection',
  'SAFETY AND FALL PROTECTION': 'Safety & Fall Protection',
  'FALL PROTECTION': 'Safety & Fall Protection',
  'WAH': 'Safety & Fall Protection',
  'EYEBOLTS': 'Safety & Fall Protection',
  'MANSAFE': 'Safety & Fall Protection',
  'WORKING AT HEIGHT': 'Safety & Fall Protection',

  // Security & Access
  'SEC': 'Security & Access Control',
  'SEC / ACC': 'Security & Access Control',
  'SEC/ACC': 'Security & Access Control',
  'ACC': 'Security & Access Control',
  'SECURITY': 'Security & Access Control',
  'SECURITY & ACCESS CONTROL': 'Security & Access Control',
  'SECURITY AND ACCESS CONTROL': 'Security & Access Control',
  'CCTV': 'Security & Access Control',
  'ACCESS CONTROL': 'Security & Access Control',
  'INTRUDER ALARM': 'Security & Access Control',

  // Catering & Gas
  'CAT': 'Commercial Catering & Gas Safety',
  'CAT / GAS': 'Commercial Catering & Gas Safety',
  'CAT/GAS': 'Commercial Catering & Gas Safety',
  'CAT / CKS': 'Commercial Catering & Gas Safety',
  'CAT/CKS': 'Commercial Catering & Gas Safety',
  'GAS': 'Commercial Catering & Gas Safety',
  'CATERING': 'Commercial Catering & Gas Safety',
  'CATERING & GAS SAFETY': 'Commercial Catering & Gas Safety',
  'CATERING AND GAS SAFETY': 'Commercial Catering & Gas Safety',
  'CATERING & KITCHEN FACILITIES': 'Commercial Catering & Gas Safety',
  'COMMERCIAL CATERING & GAS SAFETY': 'Commercial Catering & Gas Safety',
  'KITCHEN': 'Commercial Catering & Gas Safety',
  'GAS INTERLOCK': 'Commercial Catering & Gas Safety',

  // Building Fabric
  'BFRS': 'Building Fabric & Roof Safety',
  'BFRS / FAB': 'Building Fabric & Roof Safety',
  'BFRS/FAB': 'Building Fabric & Roof Safety',
  'FAB': 'Building Fabric & Roof Safety',
  'FABRIC': 'Building Fabric & Roof Safety',
  'ROOF': 'Building Fabric & Roof Safety',
  'ROOFING': 'Building Fabric & Roof Safety',
  'STR': 'Building Fabric & Roof Safety',
  'STRUCTURAL': 'Building Fabric & Roof Safety',
  'BUILDING FABRIC': 'Building Fabric & Roof Safety',
  'BUILDING FABRIC & ROOF SAFETY': 'Building Fabric & Roof Safety',
  'BUILDING FABRIC AND ROOF SAFETY': 'Building Fabric & Roof Safety',

  // Lifting & Access Equipment
  'LAE': 'Lifting & Access Equipment',
  'LIFTING & ACCESS EQUIPMENT': 'Lifting & Access Equipment',
  'LIFTING AND ACCESS EQUIPMENT': 'Lifting & Access Equipment',
  'CRANE': 'Lifting & Access Equipment',
  'HOIST': 'Lifting & Access Equipment',

  // BMS / Controls
  'BMS': 'Building Management Systems & Automation',
  'BACS': 'Building Management Systems & Automation',
  'CONTROLS': 'Building Management Systems & Automation',
  'BUILDING MANAGEMENT SYSTEMS & AUTOMATION': 'Building Management Systems & Automation',
  'BUILDING MANAGEMENT SYSTEMS AND AUTOMATION': 'Building Management Systems & Automation',

  // Infrastructure & Grounds
  'INF': 'Estate Infrastructure & Grounds',
  'INF / EST': 'Estate Infrastructure & Grounds',
  'INF/EST': 'Estate Infrastructure & Grounds',
  'EST': 'Estate Infrastructure & Grounds',
  'ESTATE': 'Estate Infrastructure & Grounds',
  'GROUNDS': 'Estate Infrastructure & Grounds',
  'ESTATE INFRASTRUCTURE': 'Estate Infrastructure & Grounds',
  'ESTATE INFRASTRUCTURE & GROUNDS': 'Estate Infrastructure & Grounds',
  'ESTATE INFRASTRUCTURE AND GROUNDS': 'Estate Infrastructure & Grounds',

  // Heritage & Specialist
  'EHF': 'Electrical & Heritage Fabric',
  'ELECTRICAL & HERITAGE FABRIC': 'Electrical & Heritage Fabric',
  'ELECTRICAL AND HERITAGE FABRIC': 'Electrical & Heritage Fabric',
  'HERITAGE': 'Electrical & Heritage Fabric',

  // General Estate Equipment
  'GEE': 'General Estate Equipment',
  'GENERAL ESTATE EQUIPMENT': 'General Estate Equipment',
  'GENERAL': 'General Estate Equipment',
  'MISC': 'General Estate Equipment',

  // Standard SFG20 Codes to Natural Language Meanings
  'ACCE': 'Access Equipment (e.g., fall arrest, cradles)',
  'ACON': 'Air Conditioning',
  'BFAB': 'Building Fabric',
  'CATE': 'Catering Equipment',
  'COMB': 'Combustion Equipment (e.g., commercial boilers)',
  'CONT': 'Controls (e.g., BMS)',
  'HEAT': 'Heating',
  'MNGT': 'Management (e.g., audits, risk assessments)',
  'PUBH': 'Public Health (e.g., plumbing, sewage ejectors, drainage)',
  'SECU': 'Security Systems',
  'WATR': 'Water Systems',
  'VENT': 'Ventilation (e.g., AHUs)',
  'ZZ': 'Specialist / Miscellaneous / Other',
};

/**
 * Converts any raw abbreviated or short code system string into its full Natural Language equivalent.
 */
export function toNaturalLanguageSystem(rawSystem?: string): string {
  if (!rawSystem || !rawSystem.trim()) {
    return 'General Estate Equipment';
  }
  const clean = rawSystem.trim();
  const normalized = clean.replace(/^[0-9]+[.\-_\s]+/, '').replace(/^SYS[-_\s]+/i, '').trim();
  const upper = normalized.toUpperCase();

  // Direct map check
  if (SYSTEM_ABBREVIATION_MAP[upper]) {
    return SYSTEM_ABBREVIATION_MAP[upper];
  }

  // Exact standard match via O(1) lookup
  const exactMatch = STANDARD_ASSET_SYSTEMS_LOOKUP.get(clean.toLowerCase()) || STANDARD_ASSET_SYSTEMS_LOOKUP.get(normalized.toLowerCase());
  if (exactMatch) {
    return exactMatch;
  }

  // Substring / Keyword heuristic checks
  if (upper.includes('HVAC') || upper.includes('VENTILAT') || upper.includes('AIR COND') || upper.includes('CHILL') || upper.includes('BOILER')) {
    return 'Heating, Ventilation, Air Conditioning & Mechanical';
  }
  if (upper.includes('FIRE') || upper.includes('FLS') || upper.includes('ALARM') || upper.includes('SPRINKLER') || upper.includes('EXTINGUISH')) {
    return 'Fire & Life Safety';
  }
  if (upper.includes('LIFT') || upper.includes('ELEVATOR') || upper.includes('LOLER') || upper.includes('VERTICAL')) {
    return 'Vertical Transportation';
  }
  if (upper.includes('ELECT') || upper.includes('POWER') || upper.includes('SWITCHGEAR') || upper.includes('EPD') || upper.includes('LIGHTING')) {
    return 'Electrical & Power Distribution';
  }
  if (upper.includes('WATER') || upper.includes('PLUMB') || upper.includes('LEGIONELLA') || upper.includes('L8') || upper.includes('WSH') || upper.includes('WHP')) {
    return 'Water Services & Hygiene';
  }
  if (upper.includes('FALL') || upper.includes('SAFETY & FALL') || upper.includes('EYEBOLT') || upper.includes('MANSAFE') || upper.includes('SFP') || upper.includes('WAH')) {
    return 'Safety & Fall Protection';
  }
  if (upper.includes('SECUR') || upper.includes('ACCESS') || upper.includes('CCTV') || upper.includes('INTERCOM') || upper.includes('INTRUDER')) {
    return 'Security & Access Control';
  }
  if (upper.includes('CATER') || upper.includes('KITCHEN') || upper.includes('GAS')) {
    return 'Commercial Catering & Gas Safety';
  }
  if (upper.includes('FABRIC') || upper.includes('ROOF') || upper.includes('STRUCT') || upper.includes('ENVELOPE') || upper.includes('BFRS')) {
    return 'Building Fabric & Roof Safety';
  }
  if (upper.includes('LIFTING') || upper.includes('CRANE') || upper.includes('HOIST') || upper.includes('LAE')) {
    return 'Lifting & Access Equipment';
  }
  if (upper.includes('BMS') || upper.includes('AUTOMATION') || upper.includes('BACS') || upper.includes('CONTROLS')) {
    return 'Building Management Systems & Automation';
  }
  if (upper.includes('INFRASTRUCTURE') || upper.includes('GROUNDS') || upper.includes('CIVIL') || upper.includes('LANDSCAPE')) {
    return 'Estate Infrastructure & Grounds';
  }
  if (upper.includes('HERITAGE') || upper.includes('HISTORIC') || upper.includes('EHF')) {
    return 'Electrical & Heritage Fabric';
  }

  // Return formatted clean string if not matched
  return clean;
}
