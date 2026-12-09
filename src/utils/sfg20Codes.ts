import { PPMFrequency, SFG20Tier } from '../types';

/**
 * SFG20 Standard Industry Codes & Natural Language Meanings
 * Full taxonomy for planned preventative maintenance (PPM) CAFM alignment.
 */

export interface SFG20CodeItem {
  code: string;
  meaning: string;
  category: string;
}

export const SFG20_CODES: SFG20CodeItem[] = [
  {
    code: 'ACCE',
    meaning: 'Access Equipment (e.g., fall arrest, cradles)',
    category: 'Safety & Access',
  },
  {
    code: 'ACON',
    meaning: 'Air Conditioning',
    category: 'Mechanical / HVAC',
  },
  {
    code: 'BFAB',
    meaning: 'Building Fabric',
    category: 'Architectural / Envelope',
  },
  {
    code: 'CATE',
    meaning: 'Catering Equipment',
    category: 'Commercial Catering',
  },
  {
    code: 'COMB',
    meaning: 'Combustion Equipment (e.g., commercial boilers)',
    category: 'Mechanical / Heating',
  },
  {
    code: 'CONT',
    meaning: 'Controls (e.g., BMS)',
    category: 'Controls & Automation',
  },
  {
    code: 'HEAT',
    meaning: 'Heating',
    category: 'Mechanical / Heating',
  },
  {
    code: 'MNGT',
    meaning: 'Management (e.g., audits, risk assessments)',
    category: 'Estate Compliance',
  },
  {
    code: 'PUBH',
    meaning: 'Public Health (e.g., plumbing, sewage ejectors, drainage)',
    category: 'Plumbing & Drainage',
  },
  {
    code: 'SECU',
    meaning: 'Security Systems',
    category: 'Security & Access',
  },
  {
    code: 'WATR',
    meaning: 'Water Systems',
    category: 'Water & Hygiene',
  },
  {
    code: 'VENT',
    meaning: 'Ventilation (e.g., AHUs)',
    category: 'Mechanical / HVAC',
  },
  {
    code: 'ZZ',
    meaning: 'Specialist / Miscellaneous / Other',
    category: 'Specialist / General',
  },
];

export const SFG20_CODE_MAP: Record<string, string> = {
  ACCE: 'Access Equipment (e.g., fall arrest, cradles)',
  ACON: 'Air Conditioning',
  BFAB: 'Building Fabric',
  CATE: 'Catering Equipment',
  COMB: 'Combustion Equipment (e.g., commercial boilers)',
  CONT: 'Controls (e.g., BMS)',
  HEAT: 'Heating',
  MNGT: 'Management (e.g., audits, risk assessments)',
  PUBH: 'Public Health (e.g., plumbing, sewage ejectors, drainage)',
  SECU: 'Security Systems',
  WATR: 'Water Systems',
  VENT: 'Ventilation (e.g., AHUs)',
  ZZ: 'Specialist / Miscellaneous / Other',
};

const SFG20_MEANING_TO_CODE = new Map<string, string>();
const SFG20_ENTRIES = Object.entries(SFG20_CODE_MAP);

for (const [code, meaning] of SFG20_ENTRIES) {
  SFG20_MEANING_TO_CODE.set(meaning.toLowerCase(), code);
}

/**
 * Get natural language meaning for an SFG20 code.
 */
export function getSFG20Meaning(code?: string): string {
  if (!code) return 'Specialist / Miscellaneous / Other';
  const cleanCode = code.trim().toUpperCase();
  const directMatch = SFG20_CODE_MAP[cleanCode];
  if (directMatch) return directMatch;

  const lower = code.trim().toLowerCase();
  for (const [c, meaning] of SFG20_ENTRIES) {
    if (meaning.toLowerCase() === lower || cleanCode.startsWith(c)) {
      return meaning;
    }
  }
  return 'Specialist / Miscellaneous / Other';
}

/**
 * Get standard 2-4 letter SFG20 code from code or meaning.
 */
export function getSFG20Code(value?: string): string {
  if (!value) return 'ZZ';
  const clean = value.trim().toUpperCase();
  const directCode = SFG20_CODE_MAP[clean];
  if (directCode) return clean;

  const lower = value.trim().toLowerCase();
  const mappedCode = SFG20_MEANING_TO_CODE.get(lower);
  if (mappedCode) return mappedCode;

  for (const [code] of SFG20_ENTRIES) {
    if (clean.startsWith(code)) {
      return code;
    }
  }
  return 'ZZ';
}

/**
 * Formats SFG20 display label (e.g., "ACCE — Access Equipment (e.g., fall arrest, cradles)")
 */
export function formatSFG20Label(codeOrMeaning?: string): string {
  const code = getSFG20Code(codeOrMeaning);
  const meaning = getSFG20Meaning(code);
  return `${code} — ${meaning}`;
}

/**
 * Intelligently infer SFG20 code based on description, discipline, and equipment tags.
 */
export function inferSFG20Code(description?: string, system?: string, group?: string): string {
  const text = `${description || ''} ${system || ''} ${group || ''}`.toUpperCase();

  // ACCE - Access Equipment
  if (
    text.includes('EYEBOLT') ||
    text.includes('FALL ARREST') ||
    text.includes('MANSAFE') ||
    text.includes('MAN-SAFE') ||
    text.includes('CRADLE') ||
    text.includes('ABSEIL') ||
    text.includes('HARNESS') ||
    text.includes('LADDER') ||
    text.includes('GANTRY') ||
    text.includes('MEWP') ||
    text.includes('HOIST') ||
    text.includes('WINCH') ||
    text.includes('LIFTING')
  ) {
    return 'ACCE';
  }

  // ACON - Air Conditioning
  if (
    text.includes('CHILLER') ||
    text.includes('VRF') ||
    text.includes('VRV') ||
    text.includes('SPLIT') ||
    text.includes('AIR COND') ||
    text.includes('A/C') ||
    text.includes('FCU') ||
    text.includes('FAN COIL') ||
    text.includes('CONDENSER') ||
    text.includes('REFRIGERATION') ||
    text.includes('COLD ROOM')
  ) {
    return 'ACON';
  }

  // COMB - Combustion Equipment
  if (
    text.includes('BOILER') ||
    text.includes('BURNER') ||
    text.includes('COMBUSTION') ||
    text.includes('FLUE') ||
    text.includes('CALORIFIER COMBUSTION') ||
    text.includes('GAS BOILER') ||
    text.includes('OIL BOILER')
  ) {
    return 'COMB';
  }

  // CATE - Catering Equipment
  if (
    text.includes('CATERING') ||
    text.includes('KITCHEN') ||
    text.includes('RATIONAL') ||
    text.includes('OVEN') ||
    text.includes('RANGE') ||
    text.includes('FRYER') ||
    text.includes('DISHWASHER') ||
    text.includes('SERVER') ||
    text.includes('CANOPY') ||
    text.includes('GAS INTERLOCK')
  ) {
    return 'CATE';
  }

  // CONT - Controls / BMS
  if (
    text.includes('BMS') ||
    text.includes('BACS') ||
    text.includes('CONTROLLER') ||
    text.includes('OUTSTATION') ||
    text.includes('AUTOMATION') ||
    text.includes('TREND') ||
    text.includes('SUPERVISOR') ||
    text.includes('CONTROLS')
  ) {
    return 'CONT';
  }

  // HEAT - Heating
  if (
    text.includes('HEATING') ||
    text.includes('RADIATOR') ||
    text.includes('UNDERFLOOR') ||
    text.includes('RADIANT') ||
    text.includes('HEATING PUMP') ||
    text.includes('HEATING EXPANSION')
  ) {
    return 'HEAT';
  }

  // VENT - Ventilation
  if (
    text.includes('VENTILAT') ||
    text.includes('AHU') ||
    text.includes('AIR HANDLING') ||
    text.includes('EXTRACT FAN') ||
    text.includes('SUPPLY FAN') ||
    text.includes('SMOKE DAMPER') ||
    text.includes('FIRE DAMPER') ||
    text.includes('ATTENUATOR') ||
    text.includes('DUCTWORK') ||
    text.includes('HEAT RECOVERY')
  ) {
    return 'VENT';
  }

  // WATR - Water Systems
  if (
    text.includes('WATER') ||
    text.includes('LEGIONELLA') ||
    text.includes('CALORIFIER') ||
    text.includes('CWST') ||
    text.includes('STORAGE TANK') ||
    text.includes('BOOSTER SET') ||
    text.includes('EXPANSION VESSEL') ||
    text.includes('SOFTENER') ||
    text.includes('UV DISINFECTION') ||
    text.includes('ACOP L8') ||
    text.includes('SENTINEL')
  ) {
    return 'WATR';
  }

  // PUBH - Public Health / Drainage
  if (
    text.includes('PLUMBING') ||
    text.includes('DRAINAGE') ||
    text.includes('SEWAGE') ||
    text.includes('EJECTOR') ||
    text.includes('SUMP') ||
    text.includes('GREASE TRAP') ||
    text.includes('GULLY') ||
    text.includes('SOIL STACK') ||
    text.includes('WASTE') ||
    text.includes('MACERATOR')
  ) {
    return 'PUBH';
  }

  // SECU - Security Systems
  if (
    text.includes('SECURITY') ||
    text.includes('CCTV') ||
    text.includes('ACCESS CONTROL') ||
    text.includes('INTRUDER') ||
    text.includes('INTERCOM') ||
    text.includes('TURNSTILE') ||
    text.includes('MAGLOCK') ||
    text.includes('CARD READER') ||
    text.includes('BARRIER')
  ) {
    return 'SECU';
  }

  // BFAB - Building Fabric
  if (
    text.includes('FABRIC') ||
    text.includes('ROOF') ||
    text.includes('CLADDING') ||
    text.includes('GLAZING') ||
    text.includes('WINDOW') ||
    text.includes('DOOR') ||
    text.includes('MASONRY') ||
    text.includes('FACADE') ||
    text.includes('CEILING') ||
    text.includes('PARAPET')
  ) {
    return 'BFAB';
  }

  // MNGT - Management
  if (
    text.includes('MANAGEMENT') ||
    text.includes('AUDIT') ||
    text.includes('RISK ASSESSMENT') ||
    text.includes('LOGBOOK') ||
    text.includes('COMPLIANCE INSPECTION') ||
    text.includes('ASBESTOS') ||
    text.includes('FIRE RISK')
  ) {
    return 'MNGT';
  }

  return 'ZZ';
}

/**
 * Assigns PPM Frequency according to official SFG20 Maintenance Standard Guidelines.
 * Considers SFG20 discipline code, equipment description, system trade, and statutory tier.
 */
export function inferSFG20Frequency(
  description = '',
  system = '',
  group = '',
  sfg20Code?: string,
  tier?: SFG20Tier
): PPMFrequency {
  const code = (sfg20Code || inferSFG20Code(description, system, group)).toUpperCase();
  const text = `${description} ${system} ${group}`.toUpperCase();

  // 1. Water Systems & Legionella (WATR) - SFG20 / ACOP L8 Standard
  if (code === 'WATR' || text.includes('WATER') || text.includes('LEGIONELLA') || text.includes('CALORIFIER') || text.includes('CWST')) {
    if (text.includes('SENTINEL') || text.includes('CALORIFIER') || text.includes('TEMPERATURE') || text.includes('SOFTENER') || text.includes('DOSING')) {
      return 'Monthly'; // Monthly temperature logs & sentinel checks under ACOP L8
    }
    if (text.includes('SHOWER') || text.includes('DESCAL') || text.includes('BOOSTER') || text.includes('PUMP SET') || text.includes('EXPANSION')) {
      return 'Quarterly'; // Quarterly showerhead descale & booster checks
    }
    if (text.includes('CWST') || text.includes('STORAGE TANK') || text.includes('DISINFECT') || text.includes('CHLORIN')) {
      return 'Annual'; // Annual storage tank visual inspection & water testing
    }
    return 'Monthly';
  }

  // 2. Access Equipment & Lifting (ACCE) - SFG20 / LOLER 1998 Standard
  if (code === 'ACCE' || text.includes('LIFT') || text.includes('EYEBOLT') || text.includes('FALL ARREST') || text.includes('MANSAFE') || text.includes('CRADLE')) {
    if (text.includes('PASSENGER LIFT') || text.includes('GOODS LIFT') || text.includes('TRACTION') || text.includes('HYDRAULIC LIFT') || text.includes('ELEVATOR')) {
      return 'Monthly'; // Monthly routine lift maintenance (paired with 6-monthly LOLER examination)
    }
    if (text.includes('EYEBOLT') || text.includes('FALL ARREST') || text.includes('MANSAFE') || text.includes('MAN-SAFE') || text.includes('ABSEIL') || text.includes('HARNESS')) {
      return 'Semi-Annual'; // BS EN 795 / BS 7883 / LOLER 6-monthly anchor inspection & proof testing
    }
    if (text.includes('CRADLE') || text.includes('BMU') || text.includes('GANTRY') || text.includes('HOIST')) {
      return 'Quarterly';
    }
    return 'Semi-Annual';
  }

  // 3. Fire & Life Safety (SECU / CONT / VENT / MNGT) - SFG20 / BS 5839 / BS 5266 / BS 9999
  if (text.includes('FIRE ALARM') || text.includes('EMERGENCY LIGHT') || text.includes('FIRE DAMPER') || text.includes('SMOKE DAMPER') || text.includes('EXTINGUISHER') || text.includes('SPRINKLER')) {
    if (text.includes('EMERGENCY LIGHT') || text.includes('EML')) {
      return 'Monthly'; // BS 5266 Monthly short-duration flick test (annual 3-hr discharge)
    }
    if (text.includes('FIRE ALARM') || text.includes('DETECTOR') || text.includes('CALL POINT')) {
      return 'Quarterly'; // BS 5839-1 Quarterly servicing of detection zones and panels
    }
    if (text.includes('FIRE DAMPER') || text.includes('SMOKE DAMPER') || text.includes('FDAMP')) {
      return 'Annual'; // BS 9999 Annual drop testing & photographic verification
    }
    if (text.includes('EXTINGUISHER')) {
      return 'Annual'; // BS 5306 Annual inspection
    }
    if (text.includes('SPRINKLER') || text.includes('FLOW SWITCH')) {
      return 'Monthly';
    }
    return 'Quarterly';
  }

  // 4. Combustion Equipment (COMB) - SFG20 / Gas Safety (Installation and Use) Regs
  if (code === 'COMB' || text.includes('BOILER') || text.includes('BURNER') || text.includes('COMBUSTION') || text.includes('FLUE') || text.includes('GAS HEATER')) {
    if (text.includes('OIL BOILER') || text.includes('OFTEC')) {
      return 'Annual'; // Annual OFTEC nozzle change & combustion test
    }
    return 'Annual'; // Statutory annual gas safety inspection, combustion analysis, and burner overhaul
  }

  // 5. Air Conditioning & Chillers (ACON) - SFG20 / F-Gas Regulations
  if (code === 'ACON' || text.includes('CHILLER') || text.includes('VRF') || text.includes('VRV') || text.includes('SPLIT') || text.includes('AIR COND') || text.includes('A/C') || text.includes('FCU') || text.includes('CONDENSER')) {
    if (text.includes('CHILLER') || text.includes('VRF') || text.includes('VRV')) {
      return 'Bi-Monthly'; // Bi-monthly or quarterly F-Gas leak checks, compressor logs, coil cleans
    }
    if (text.includes('SPLIT') || text.includes('FCU') || text.includes('FAN COIL')) {
      return 'Quarterly'; // Quarterly filter cleaning, condensate tray treat, coil wash
    }
    if (text.includes('DEHUMIDIFIER') || text.includes('MOBILE')) {
      return 'Annual';
    }
    return 'Quarterly';
  }

  // 6. Ventilation & Air Handling Units (VENT) - SFG20 Standard
  if (code === 'VENT' || text.includes('AHU') || text.includes('AIR HANDLING') || text.includes('VENTILAT') || text.includes('EXTRACT FAN') || text.includes('SUPPLY FAN') || text.includes('HEAT RECOVERY')) {
    if (text.includes('AHU') || text.includes('AIR HANDLING') || text.includes('SUPPLY & EXTRACT')) {
      return 'Quarterly'; // Quarterly filter check, belt tension, and motor inspection
    }
    if (text.includes('CANOPY') || text.includes('KITCHEN EXTRACT') || text.includes('DUCT CLEAN')) {
      return 'Semi-Annual'; // BESA TR19 6-monthly deep clean for commercial kitchens
    }
    if (text.includes('EXTRACT FAN') || text.includes('SUPPLY FAN') || text.includes('ROOF FAN')) {
      return 'Quarterly';
    }
    return 'Quarterly';
  }

  // 7. Catering Equipment (CATE) - SFG20 Commercial Catering Standard
  if (code === 'CATE' || text.includes('CATERING') || text.includes('KITCHEN') || text.includes('OVEN') || text.includes('RANGE') || text.includes('FRYER') || text.includes('DISHWASHER') || text.includes('GAS INTERLOCK')) {
    if (text.includes('GAS INTERLOCK') || text.includes('CANOPY PROVING')) {
      return 'Semi-Annual'; // 6-monthly IGEM/UP/19 gas proving and solenoid test
    }
    if (text.includes('GREASE TRAP')) {
      return 'Monthly'; // Monthly grease trap pumping & enzyme dose check
    }
    if (text.includes('DISHWASHER') || text.includes('OVEN') || text.includes('RATIONAL') || text.includes('FRYER')) {
      return 'Quarterly'; // Quarterly descaling, thermostat calibration, safety checks
    }
    return 'Semi-Annual';
  }

  // 8. Controls & BMS (CONT) - SFG20 Automation Standard
  if (code === 'CONT' || text.includes('BMS') || text.includes('BACS') || text.includes('CONTROLLER') || text.includes('TREND') || text.includes('OUTSTATION')) {
    return 'Quarterly'; // Seasonal calibration of temperature/humidity sensors and control loops
  }

  // 9. Public Health & Drainage (PUBH) - SFG20 Public Health Standard
  if (code === 'PUBH' || text.includes('PLUMBING') || text.includes('DRAINAGE') || text.includes('SEWAGE') || text.includes('EJECTOR') || text.includes('SUMP') || text.includes('PUMP')) {
    if (text.includes('SUMP') || text.includes('SEWAGE') || text.includes('EJECTOR')) {
      return 'Quarterly'; // Quarterly dual pump alternation test, float switch cleaning
    }
    if (text.includes('GREASE TRAP')) {
      return 'Monthly';
    }
    if (text.includes('INTERCEPTOR') || text.includes('ATTENUATION') || text.includes('GULLY')) {
      return 'Semi-Annual';
    }
    return 'Quarterly';
  }

  // 10. Security Systems (SECU) - SFG20 Security Standard
  if (code === 'SECU' || text.includes('SECURITY') || text.includes('CCTV') || text.includes('ACCESS CONTROL') || text.includes('INTRUDER') || text.includes('BARRIER') || text.includes('TURNSTILE')) {
    if (text.includes('CCTV') || text.includes('NVR') || text.includes('SERVER')) {
      return 'Quarterly'; // Quarterly camera lens alignment, HDD SMART check, recording retention
    }
    if (text.includes('ACCESS CONTROL') || text.includes('MAGLOCK') || text.includes('TURNSTILE') || text.includes('INTRUDER') || text.includes('BARRIER')) {
      return 'Semi-Annual'; // 6-monthly battery test, break-glass check, door release force test
    }
    return 'Semi-Annual';
  }

  // 11. Building Fabric & Roofing (BFAB) - SFG20 Fabric Standard
  if (code === 'BFAB' || text.includes('FABRIC') || text.includes('ROOF') || text.includes('GUTTER') || text.includes('GLAZING') || text.includes('FACADE') || text.includes('MASONRY')) {
    if (text.includes('ROOF') || text.includes('GUTTER') || text.includes('PARAPET') || text.includes('OUTLET')) {
      return 'Semi-Annual'; // Pre-winter and post-winter debris clearance
    }
    if (text.includes('HERITAGE') || text.includes('LIGHTING') || text.includes('CHANDELIER') || text.includes('WINCH')) {
      return 'Annual';
    }
    if (text.includes('FACADE') || text.includes('MASONRY') || text.includes('STRUCTURAL')) {
      return '2-Year';
    }
    return 'Annual';
  }

  // 12. Management, Electrical & Compliance Testing (MNGT)
  if (code === 'MNGT' || text.includes('EICR') || text.includes('FIXED WIRE') || text.includes('ASBESTOS') || text.includes('FIRE RISK') || text.includes('PAT TEST') || text.includes('ELECTRICAL')) {
    if (text.includes('EICR') || text.includes('FIXED WIRE') || text.includes('5 YEAR') || text.includes('5-YEAR')) {
      return '5-Year'; // BS 7671 5-Year Electrical Installation Condition Report
    }
    if (text.includes('LEGIONELLA RISK ASSESSMENT') || text.includes('LRA')) {
      return '2-Year';
    }
    if (text.includes('ASBESTOS') || text.includes('FIRE RISK ASSESSMENT') || text.includes('FRA') || text.includes('PAT')) {
      return 'Annual';
    }
    return 'Annual';
  }

  // Tier-based fallback if code not matched
  if (tier === 'Statutory') return 'Semi-Annual';
  if (tier === 'Mandatory') return 'Quarterly';
  return 'Annual';
}

/**
 * Returns a detailed reference explanation of the SFG20 standard guideline for a frequency assignment.
 */
export function getSFG20FrequencyExplanation(freq: PPMFrequency, sfg20Code?: string): string {
  switch (freq) {
    case 'Daily':
      return 'SFG20 Daily: Operational inspections, daily plant walkarounds, pressure checks';
    case 'Weekly':
      return 'SFG20 Weekly: Fire alarm call point testing, weekly generator test runs, sprinkler valve checks';
    case 'Monthly':
      return 'SFG20 Monthly: ACOP L8 Legionella sentinel temperature monitoring, Emergency lighting 30-sec tests, Lift routine maintenance';
    case 'Bi-Monthly':
      return 'SFG20 Bi-Monthly (2-Month): Critical chiller F-Gas monitoring, heavy-duty condenser coil washes, commercial kitchen deep maintenance';
    case 'Quarterly':
      return 'SFG20 Quarterly (3-Month): AHU filter inspections & belt tensions, BMS sensor recalibrations, sump pump auto-changeovers, Fire alarm panel loop services';
    case 'Semi-Annual':
      return 'SFG20 Semi-Annual (6-Month): BS EN 795 / LOLER fall arrest & eyebolt proof testing, TR19 kitchen extract duct degreasing, CCTV & access control servicing, roof & gutter clearance';
    case 'Annual':
      return 'SFG20 Annual (12-Month): Gas Safety (Installation and Use) Regs commercial boiler CP12 overhauls, BS 9999 fire damper drop tests, CWST visual tank inspections, Emergency lighting 3-hr battery discharge';
    case '2-Year':
      return 'SFG20 2-Year: Legionella full risk assessment review, major building facade condition surveys';
    case '3-Year':
      return 'SFG20 3-Year: Specialist mechanical acoustic attenuation surveys, high-voltage transformer dielectric testing';
    case '5-Year':
      return 'SFG20 5-Year: BS 7671 Electrical Installation Condition Report (EICR) fixed wiring testing';
    case 'None':
      return 'SFG20 Discretionary: Run-to-failure / reactive maintenance with no statutory PPM requirement';
    default:
      return 'SFG20 Standard PPM Periodicity';
  }
}

