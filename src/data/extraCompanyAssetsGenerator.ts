import type {
  AssetItem,
  AssetStatus,
  BSRIARisk,
  ContractorSupplier,
  ContractorTrade,
  MaintenanceLogEntry,
  PPMFrequency,
  SFG20Tier,
} from '../types';
import { DEFAULT_COMPANY_ID } from '../utils/companyContext';

export const EXTRA_ASSETS_PER_COMPANY = 425;

interface SectorAssetProfile {
  codePrefix: string;
  clocLead: string;
  costCentres: string[];
  extraBuildings: string[];
  locationTemplates: string[];
}

interface ExtraAssetArchetype {
  shortCode: string;
  baseName: string;
  capacityVariants: string[];
  assetSystem: string;
  sfg20Tier: SFG20Tier;
  sfg20Code: string;
  bsriaRisk: BSRIARisk;
  ppmFrequency: PPMFrequency;
  permitRequired: string;
  estimatedHours: number;
  tradeMatch: ContractorTrade;
  maintenanceNotes: string;
  locationHints?: string[];
}

const SECTOR_PROFILES: Record<string, SectorAssetProfile> = {
  'co-meridian-estates': {
    codePrefix: 'MCE',
    clocLead: 'Hannah Brooks (Regional FM Lead)',
    costCentres: ['CC-MCE-HVAC', 'CC-MCE-ELEC', 'CC-MCE-LIFE', 'CC-MCE-LIFT', 'CC-MCE-FAB', 'CC-MCE-BMS'],
    extraBuildings: [
      'Meridian Tower North',
      'Meridian Tower South',
      'Bishopsgate Annex',
      'Skyline Conference Pavilion',
      'East Plaza Retail Arcade',
      'West Courtyard Offices',
      'Sub-Basement Energy Vault',
      'Multi-Storey Staff Car Park',
      'Executive Suites Building',
      'Heritage Gatehouse & Reception',
    ],
    locationTemplates: [
      'Level 18 Roof Plant Deck',
      'Level 16 East Plant Room',
      'Level 14 Executive Suites Floor',
      'Level 12 West Core Riser',
      'Level 10 Tenant Floorplate North',
      'Level 8 Comms & Server Patch Room',
      'Level 6 Open Plan South Wing',
      'Level 4 Trading & Operations Floor',
      'Level 3 Staff Brasserie & Kitchen',
      'Level 2 Conference Auditorium',
      'Level 1 Mezzanine Gallery',
      'Ground Floor Main Reception Lobby',
      'Ground Floor Security Control Room G04',
      'Basement B1 Primary LV Switchroom',
      'Basement B1 Domestic Water Tank Room',
      'Basement B2 Chiller & LTHW Hall',
      'Basement B2 Sprinkler Pump Vault',
      'South Lift Motor Room Pent-2',
      'North Stairwell Pressurisation Core',
      'Parking Deck Level P2 EV Charging Zone',
      'External Courtyard & Service Loading Bay',
      'Roof Perimeter Fall-Arrest Deck',
    ],
  },
  'co-northgate-health': {
    codePrefix: 'NHG',
    clocLead: 'Dr Claire Patel (Director of Estates & Compliance)',
    costCentres: ['CC-NHG-CLIN', 'CC-NHG-MGS', 'CC-NHG-WAT', 'CC-NHG-ELEC', 'CC-NHG-HVAC', 'CC-NHG-LIFE'],
    extraBuildings: [
      'St Jude Surgical Block',
      'Maternity & Neonatal Pavilion',
      'Oncology & Day Care Centre',
      'Pathology & Research Labs',
      'Acute Emergency Department',
      'Rehabilitation & Physio Wing',
      'Pharmacy & Cold-Store Annex',
      'Estates Energy & CHP Centre',
      'Staff Residences & Training Hub',
      'Ambulance Bay & Oxygen Compound',
    ],
    locationTemplates: [
      'Operating Theatre Suite 1-4 Plant',
      'ICU Critical Care Wing Bay A',
      'Level 3 Maternity Delivery Ward',
      'Level 2 Cardiology Outpatients Clinic',
      'Level 2 Paediatric Isolation Suites',
      'Level 1 Endoscopy Decontamination Unit',
      'Level 1 Pathology Bio-Safety Lab L2',
      'Ground Floor A&E Resuscitation Bay',
      'Ground Floor Imaging MRI & CT Plant',
      'Ground Floor Pharmacy Cleanroom & Vault',
      'Sterile Services Autoclave Plant Hall',
      'Medical Gas VIE & Manifold Compound',
      'Basement Main Calorifier & LTHW Plant',
      'Basement HTM 04-01 Potable Water Tank House',
      'Primary HV/LV Switchroom & IPS Panel Room',
      'Standby Generator Acoustic Compound',
      'Roof Clinical AHU Filtration Deck',
      'Bed-Lift Motor Room Core B',
      'Central Catering & Patient Kitchen Block',
      'Estates BMS & Fire Control Centre',
      'Ambulance Canopy & Oxygen Drop Zone',
      'Roof Access & Maintenance Walkway North',
    ],
  },
  'co-crestline-logistics': {
    codePrefix: 'CLP',
    clocLead: 'Gareth Hughes (National Engineering Manager)',
    costCentres: ['CC-CLP-COLD', 'CC-CLP-DOCK', 'CC-CLP-HV', 'CC-CLP-SPRK', 'CC-CLP-SORT', 'CC-CLP-YARD'],
    extraBuildings: [
      'Hub Beta Cross-Dock Facility',
      'Hub Gamma High-Bay Warehouse',
      'Chilled Produce Terminal 3',
      'Deep-Freeze Vault 4',
      'Fleet Maintenance & MOT Workshop',
      'Returns & Rework Mezzanine',
      'Transport Control & Welfare Block',
      'Solar Inverter & Battery Compound',
      'Perimeter Weighbridge & Lodge',
      'Pallet & Packaging Recycling Depot',
    ],
    locationTemplates: [
      'Loading Dock Apron Bays 1-14',
      'Loading Dock Apron Bays 15-28',
      'High-Bay Racking Aisles A-H',
      'High-Bay Racking Aisles J-P',
      'Cross-Dock Sortation Conveyor Deck',
      'Blast Chiller Chamber 2 Plant',
      'Deep-Freeze Evaporator & Condenser Deck',
      'MHE Lithium Charging Zone North',
      'MHE Charging & Extraction Zone South',
      'Automated Crane Control Gallery',
      'Roof Solar PV Array & G99 Switchgear',
      'ESFR Sprinkler Pump House & Tank Compound',
      'External HGV Yard & Fuel Island',
      'HV Substation Transformer Bay 2',
      'Fleet Workshop Inspection Pits 1-4',
      'Transport Office & ANPR CCTV Control',
      'Mezzanine Pick-Tower Level 2',
      'Driver Welfare Canteen & Shower Block',
      'Gatehouse Perimeter Security Barrier Lane',
      'Roof Syphonic Drainage & Safety Line Deck',
      'Waste Compactor & Baler Yard East',
      'Cold-Store Airlock & Rapid-Roll Doors',
    ],
  },
};

function buildGenericProfile(companyName: string, companyCode: string): SectorAssetProfile {
  const rawPrefix = (companyCode || companyName || 'ENT')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 4);
  const codePrefix = rawPrefix.length >= 2 ? rawPrefix : 'ENT';
  return {
    codePrefix,
    clocLead: `${companyName} Estates Lead`,
    costCentres: [
      `CC-${codePrefix}-HVAC`,
      `CC-${codePrefix}-ELEC`,
      `CC-${codePrefix}-LIFE`,
      `CC-${codePrefix}-WAT`,
      `CC-${codePrefix}-LIFT`,
      `CC-${codePrefix}-FAB`,
    ],
    extraBuildings: [
      'North Operations Building',
      'South Administration Wing',
      'East Engineering Centre',
      'West Technical Annex',
      'Central Energy & Plant House',
      'Innovation & Training Hub',
      'Logistics & Stores Depot',
      'Conference & Hospitality Pavilion',
      'Multi-Storey Park & EV Deck',
      'Perimeter Gatehouse & Substation',
    ],
    locationTemplates: [
      'Roof Main Plant Deck',
      'Level 5 Mechanical Riser North',
      'Level 4 Executive & Meeting Suites',
      'Level 3 Open Plan Operations Floor',
      'Level 2 IT Server & Comms Room',
      'Level 1 Training & Seminar Wing',
      'Ground Floor Main Reception Atrium',
      'Ground Floor Catering & Staff Refectory',
      'Ground Floor Security & BMS Control',
      'Basement B1 Primary LV Switchroom',
      'Basement B1 Boiler & LTHW Plant Room',
      'Basement B2 Chiller & Pump Hall',
      'Basement B2 Water Storage Tank Room',
      'Main Passenger Lift Motor Room',
      'Goods Lift Shaft & Pit Core B',
      'External Loading Bay & Goods Yard',
      'Standby Generator Acoustic Compound',
      'HV Transformer & Ring Main Unit Bay',
      'Car Park Level P1 EV Charger Deck',
      'Roof Perimeter Fall-Arrest Walkway',
    ],
  };
}

const EXTRA_ASSET_ARCHETYPES: ExtraAssetArchetype[] = [
  {
    shortCode: 'BLR',
    baseName: 'Condensing Gas LTHW Boiler',
    capacityVariants: ['350kW', '500kW', '650kW', '750kW'],
    assetSystem: 'Heating & Boilers',
    sfg20Tier: 'Statutory',
    sfg20Code: 'HEAT',
    bsriaRisk: 'Critical',
    ppmFrequency: 'Quarterly',
    permitRequired: 'Gas Safe / Hot Work',
    estimatedHours: 3.5,
    tradeMatch: 'HVAC',
    maintenanceNotes: 'Combustion flue gas analysis, burner safety interlock check, expansion vessel pressure test and Gas Safe CP15 log.',
  },
  {
    shortCode: 'CHP',
    baseName: 'Plate Heat Exchanger & Primary Pump Skid',
    capacityVariants: ['250kW Duty', '400kW Duty/Standby', '600kW Twin-Head'],
    assetSystem: 'Heating & Boilers',
    sfg20Tier: 'Mandatory',
    sfg20Code: 'HEAT',
    bsriaRisk: 'High',
    ppmFrequency: 'Semi-Annual',
    permitRequired: 'Isolation / LOTO',
    estimatedHours: 2.5,
    tradeMatch: 'HVAC',
    maintenanceNotes: 'Verify differential pressure across heat exchanger plates, clean strainers, test inverter speed modulation and check glycol concentration.',
  },
  {
    shortCode: 'CHL',
    baseName: 'Air-Cooled Turbocor Chiller Unit',
    capacityVariants: ['320kW R1234ze', '480kW R513A', '620kW Free-Cooling'],
    assetSystem: 'Chillers & Cooling',
    sfg20Tier: 'Statutory',
    sfg20Code: 'ACON',
    bsriaRisk: 'Critical',
    ppmFrequency: 'Quarterly',
    permitRequired: 'F-Gas Certified',
    estimatedHours: 4.0,
    tradeMatch: 'HVAC',
    maintenanceNotes: 'Statutory F-Gas leak detection inspection, condenser coil clean, refrigerant subcooling verification and logbook update.',
  },
  {
    shortCode: 'VRV',
    baseName: 'Heat Recovery VRV/VRF Condenser & FCU Zone',
    capacityVariants: ['45kW 16-Port', '56kW 20-Port', '72kW 24-Port'],
    assetSystem: 'Chillers & Cooling',
    sfg20Tier: 'Statutory',
    sfg20Code: 'ACON',
    bsriaRisk: 'High',
    ppmFrequency: 'Semi-Annual',
    permitRequired: 'F-Gas Certified',
    estimatedHours: 3.0,
    tradeMatch: 'HVAC',
    maintenanceNotes: 'F-Gas leak check, indoor cassette filter & condensate pump sanitisation, BS box valve operation test and TM44 energy review.',
  },
  {
    shortCode: 'AHU',
    baseName: 'Supply & Extract Air Handling Unit (Heat Wheel)',
    capacityVariants: ['4.5 m3/s', '7.2 m3/s', '11.0 m3/s'],
    assetSystem: 'Ventilation & Air Handling',
    sfg20Tier: 'Mandatory',
    sfg20Code: 'VENT',
    bsriaRisk: 'High',
    ppmFrequency: 'Quarterly',
    permitRequired: 'Isolation / LOTO',
    estimatedHours: 3.0,
    tradeMatch: 'HVAC',
    maintenanceNotes: 'Replace G4/F7 panel & bag filters, check EC fan drive currents, inspect thermal wheel belt tension and clean condensate drain tray.',
  },
  {
    shortCode: 'FDP',
    baseName: 'Motorised Fire & Smoke Damper Zone Bank',
    capacityVariants: ['12-Unit Riser Bank', '18-Unit Floor Bank', '24-Unit Core Bank'],
    assetSystem: 'Life Safety & Compliance',
    sfg20Tier: 'Statutory',
    sfg20Code: 'COMB',
    bsriaRisk: 'Critical',
    ppmFrequency: 'Annual',
    permitRequired: 'Fire System Isolation',
    estimatedHours: 4.0,
    tradeMatch: 'Fire & Security',
    maintenanceNotes: 'BS 9999 annual drop-test of motorised and fusible fire dampers with photographic open/closed proof and actuator reset confirmation.',
  },
  {
    shortCode: 'FAP',
    baseName: 'Addressable L1 Fire Alarm Control Panel & Loops',
    capacityVariants: ['4-Loop 500-Device', '8-Loop 950-Device', '2-Loop Repeater'],
    assetSystem: 'Life Safety & Compliance',
    sfg20Tier: 'Statutory',
    sfg20Code: 'COMB',
    bsriaRisk: 'Critical',
    ppmFrequency: 'Quarterly',
    permitRequired: 'Fire System Isolation',
    estimatedHours: 3.5,
    tradeMatch: 'Fire & Security',
    maintenanceNotes: 'BS 5839-1 quarterly inspection of 25% detection zones, standby battery load test, sounder/beacon dB verification and cause-and-effect audit.',
  },
  {
    shortCode: 'EML',
    baseName: 'Addressable Emergency Lighting Central Battery & Luminaires',
    capacityVariants: ['Zone A-C 60 Fittings', 'Zone D-F 85 Fittings', 'Escape Core 48 Fittings'],
    assetSystem: 'Life Safety & Compliance',
    sfg20Tier: 'Statutory',
    sfg20Code: 'ELEC',
    bsriaRisk: 'Critical',
    ppmFrequency: 'Monthly',
    permitRequired: 'None',
    estimatedHours: 2.0,
    tradeMatch: 'Electrical',
    maintenanceNotes: 'BS 5266-1 monthly flick test and annual 3-hour full-duration discharge test with luminaire battery autonomy verification.',
  },
  {
    shortCode: 'SPR',
    baseName: 'Automatic Sprinkler Diesel/Electric Pump Set & Valve Room',
    capacityVariants: ['LPC Dual-Pump 4500L/min', 'EN 12845 Duty/Standby', 'Pre-Action Zone Control'],
    assetSystem: 'Life Safety & Compliance',
    sfg20Tier: 'Statutory',
    sfg20Code: 'COMB',
    bsriaRisk: 'Critical',
    ppmFrequency: 'Monthly',
    permitRequired: 'Fire System Isolation',
    estimatedHours: 2.5,
    tradeMatch: 'Fire & Security',
    maintenanceNotes: 'BS EN 12845 wet alarm valve test, pump churn run pressure check, jockey pump cut-in verification and trace heating thermostat audit.',
  },
  {
    shortCode: 'CWT',
    baseName: 'Sectional GRP Cold Water Storage Tank & Booster Set',
    capacityVariants: ['12,000L Twin-Cell', '24,000L Potable', '35,000L Break Tank'],
    assetSystem: 'Water Hygiene & L8',
    sfg20Tier: 'Statutory',
    sfg20Code: 'WATR',
    bsriaRisk: 'Critical',
    ppmFrequency: 'Semi-Annual',
    permitRequired: 'Confined Space / Water Hygiene',
    estimatedHours: 3.0,
    tradeMatch: 'Water Hygiene & Legionella',
    maintenanceNotes: 'HSG274 Part 2 / ACOP L8 internal tank inspection, temperature profiling (<20C), ball-valve turnover check and chlorination if sediment >2mm.',
  },
  {
    shortCode: 'TMV',
    baseName: 'TMV3 Thermostatic Mixing Valve & Sentinel Outlets',
    capacityVariants: ['16-Valve Wing Group', '22-Valve Floor Group', '10-Valve Welfare Group'],
    assetSystem: 'Water Hygiene & L8',
    sfg20Tier: 'Statutory',
    sfg20Code: 'WATR',
    bsriaRisk: 'High',
    ppmFrequency: 'Monthly',
    permitRequired: 'Water Hygiene Permit',
    estimatedHours: 2.0,
    tradeMatch: 'Water Hygiene & Legionella',
    maintenanceNotes: 'Monthly L8 sentinel hot (>50C) and cold (<20C) temperature logging plus semi-annual TMV3 fail-safe cold-water shutoff validation.',
  },
  {
    shortCode: 'CAL',
    baseName: 'Direct-Fired Domestic Hot Water Calorifier & Shunt Pump',
    capacityVariants: ['1,500L Copper-Lined', '2,500L Stainless', '3,000L Plate DHW'],
    assetSystem: 'Water Hygiene & L8',
    sfg20Tier: 'Statutory',
    sfg20Code: 'WATR',
    bsriaRisk: 'High',
    ppmFrequency: 'Quarterly',
    permitRequired: 'Hot Work / Water Hygiene',
    estimatedHours: 2.5,
    tradeMatch: 'Water Hygiene & Legionella',
    maintenanceNotes: 'Pasteurisation check (>=60C flow, >=50C return), purge base drain for sediment clarity, verify destratification pump and pressure relief valve.',
  },
  {
    shortCode: 'LVS',
    baseName: 'Main LV Switchboard, ACB & Sub-Distribution Panel',
    capacityVariants: ['1600A Form 4B', '2500A Dual-Incomer', '800A Rising Busbar'],
    assetSystem: 'Electrical & Distribution',
    sfg20Tier: 'Statutory',
    sfg20Code: 'ELEC',
    bsriaRisk: 'Critical',
    ppmFrequency: 'Annual',
    permitRequired: 'High Voltage / LOTO',
    estimatedHours: 4.5,
    tradeMatch: 'Electrical',
    maintenanceNotes: 'EAWR 1989 thermographic infrared load scan, ACB mechanical trip exercise, earth loop impedance check and 5-year EICR rolling schedule.',
  },
  {
    shortCode: 'GEN',
    baseName: 'Standby Diesel Generator & Automatic Transfer Switch',
    capacityVariants: ['500kVA Acoustic', '850kVA Prime-Rated', '1250kVA Synchronised'],
    assetSystem: 'Electrical & Distribution',
    sfg20Tier: 'Mandatory',
    sfg20Code: 'ELEC',
    bsriaRisk: 'Critical',
    ppmFrequency: 'Monthly',
    permitRequired: 'High Voltage / LOTO',
    estimatedHours: 3.0,
    tradeMatch: 'Electrical',
    maintenanceNotes: 'Monthly off-load / quarterly on-load ATS changeover run, bulk fuel polishing & water-trap check, jacket heater and starter battery impedance test.',
  },
  {
    shortCode: 'UPS',
    baseName: 'Modular Online Double-Conversion UPS System',
    capacityVariants: ['80kVA N+1', '160kVA N+1', '250kVA Dual-Bus'],
    assetSystem: 'Electrical & Distribution',
    sfg20Tier: 'Mandatory',
    sfg20Code: 'ELEC',
    bsriaRisk: 'Critical',
    ppmFrequency: 'Semi-Annual',
    permitRequired: 'Electrical Isolation / LOTO',
    estimatedHours: 3.0,
    tradeMatch: 'Electrical',
    maintenanceNotes: 'VRLA battery cell conductance impedance testing, static bypass transfer test, capacitor thermal check and firmware event log review.',
  },
  {
    shortCode: 'EVC',
    baseName: 'Commercial Fleet & Staff EV Fast Charger Pedestal Bank',
    capacityVariants: ['4x 22kW Dual-Post', '6x 22kW Load-Balanced', '2x 50kW DC Rapid'],
    assetSystem: 'Electrical & Distribution',
    sfg20Tier: 'Mandatory',
    sfg20Code: 'ELEC',
    bsriaRisk: 'Medium',
    ppmFrequency: 'Semi-Annual',
    permitRequired: 'Electrical Isolation / LOTO',
    estimatedHours: 2.0,
    tradeMatch: 'Electrical',
    maintenanceNotes: 'BS 7671 Section 722 RCD Type-B trip timing test, PEN fault protection verification, tether plug integrity and OCPP telemetry check.',
  },
  {
    shortCode: 'LFT',
    baseName: 'MRL Gearless Passenger / Service Lift Car',
    capacityVariants: ['1000kg 13-Person', '1600kg 21-Person', '2500kg Heavy Goods'],
    assetSystem: 'Vertical Transportation (LOLER)',
    sfg20Tier: 'Statutory',
    sfg20Code: 'ACCE',
    bsriaRisk: 'Critical',
    ppmFrequency: 'Monthly',
    permitRequired: 'LOLER / Lift Shaft Permit',
    estimatedHours: 2.5,
    tradeMatch: 'Lifts & Escalators',
    maintenanceNotes: 'Monthly preventive service plus 6-monthly statutory LOLER thorough examination, autodialler GSM test, door light-curtain and brake gap check.',
  },
  {
    shortCode: 'DKL',
    baseName: 'Hydraulic Dock Leveller & Sectional Overhead Door',
    capacityVariants: ['6,000kg Swing-Lip', '8,000kg Telescopic', '4x3.5m Insulated Door'],
    assetSystem: 'Building Fabric & Estates',
    sfg20Tier: 'Statutory',
    sfg20Code: 'BFAB',
    bsriaRisk: 'High',
    ppmFrequency: 'Semi-Annual',
    permitRequired: 'PUWER / Bay Lockout',
    estimatedHours: 2.5,
    tradeMatch: 'Building Fabric & Roofing',
    maintenanceNotes: 'PUWER thorough inspection, safety velocity-fuse drop test, hydraulic hose & ram seal inspection, torsion spring balance and photocell test.',
  },
  {
    shortCode: 'AUT',
    baseName: 'Automatic Revolving / Bi-Parting Entrance Door System',
    capacityVariants: ['3.6m 4-Wing Revolving', 'Double Sliding Break-Out', 'High-Speed Airlock'],
    assetSystem: 'Building Fabric & Estates',
    sfg20Tier: 'Mandatory',
    sfg20Code: 'BFAB',
    bsriaRisk: 'Medium',
    ppmFrequency: 'Semi-Annual',
    permitRequired: 'Pedestrian Segregation',
    estimatedHours: 1.5,
    tradeMatch: 'Building Fabric & Roofing',
    maintenanceNotes: 'BS EN 16005 force-limitation safety audit, microwave/infrared sensor range calibration, fire-alarm fail-open verification and track cleaning.',
  },
  {
    shortCode: 'RFA',
    baseName: 'Mansafe Roof Fall-Arrest Wire & Abseil Eyebolt Line',
    capacityVariants: ['45m Horizontal Lifeline', '12-Point Latchways Array', '60m Perimeter System'],
    assetSystem: 'Roof Safety & Fall Arrest',
    sfg20Tier: 'Statutory',
    sfg20Code: 'ACCE',
    bsriaRisk: 'Critical',
    ppmFrequency: 'Annual',
    permitRequired: 'Roof Permit (WAH)',
    estimatedHours: 3.0,
    tradeMatch: 'Fall Protection & Access',
    maintenanceNotes: 'BS 7883 / Work at Height Regs annual pull-load certification (6kN), swage tensioner inspection, shock absorber seal check and tag update.',
  },
  {
    shortCode: 'LPR',
    baseName: 'BS EN 62305 Lightning Protection Earthing Network',
    capacityVariants: ['14-Pit Earth Array', '20-Pit Mesh & Down-Tape', 'SPD Surge Protection'],
    assetSystem: 'Electrical & Distribution',
    sfg20Tier: 'Statutory',
    sfg20Code: 'ELEC',
    bsriaRisk: 'High',
    ppmFrequency: 'Annual',
    permitRequired: 'Roof Permit (WAH)',
    estimatedHours: 2.5,
    tradeMatch: 'Electrical',
    maintenanceNotes: 'Annual earth resistance testing (<10 ohms per pit), roof air-termination tape continuity check and main switchboard SPD indicator inspection.',
  },
  {
    shortCode: 'BMS',
    baseName: 'Trend / Schneider BMS Outstation & Field Sensor Network',
    capacityVariants: ['IQ4E 96-Point Panel', 'AS-P 128-Point Controller', 'BACnet Energy Gateway'],
    assetSystem: 'BMS & Controls',
    sfg20Tier: 'Mandatory',
    sfg20Code: 'CONT',
    bsriaRisk: 'High',
    ppmFrequency: 'Quarterly',
    permitRequired: 'BMS Change Control',
    estimatedHours: 2.0,
    tradeMatch: 'HVAC',
    maintenanceNotes: 'Verify time schedules, deadband setpoints, sensor calibration against handheld reference, alarm routing priorities and strategy backup.',
  },
  {
    shortCode: 'ACS',
    baseName: 'Access Control Controller, Maglocks & Intercom Gates',
    capacityVariants: ['16-Door IP Controller', '24-Door Turnstile Bank', 'ANPR Barrier & Gate'],
    assetSystem: 'Security & Access Control',
    sfg20Tier: 'Mandatory',
    sfg20Code: 'SECU',
    bsriaRisk: 'Medium',
    ppmFrequency: 'Semi-Annual',
    permitRequired: 'Security Escort',
    estimatedHours: 2.0,
    tradeMatch: 'Fire & Security',
    maintenanceNotes: 'Verify fire-alarm break-glass fail-safe release on all secured doors, maglock holding force check, UPS backup runtime and reader audit.',
  },
  {
    shortCode: 'CTV',
    baseName: 'IP CCTV NVR Rack & Perimeter PTZ Camera Array',
    capacityVariants: ['32-Channel 4K NVR', '48-Channel Thermal/PTZ', '16-Channel ANPR Suite'],
    assetSystem: 'Security & Access Control',
    sfg20Tier: 'Discretionary',
    sfg20Code: 'SECU',
    bsriaRisk: 'Low',
    ppmFrequency: 'Semi-Annual',
    permitRequired: 'None',
    estimatedHours: 2.0,
    tradeMatch: 'Fire & Security',
    maintenanceNotes: 'Confirm 31-day RAID storage retention, NTP clock sync, clean external dome housings, verify IR night illumination and GDPR signage.',
  },
  {
    shortCode: 'CAT',
    baseName: 'Commercial Kitchen Canopy Extract & Gas Interlock',
    capacityVariants: ['4.2m Stainless Canopy', '6.0m Induction & Gas Suite', 'Combi Oven & Hood Bank'],
    assetSystem: 'Commercial Catering & Gas',
    sfg20Tier: 'Statutory',
    sfg20Code: 'CATE',
    bsriaRisk: 'High',
    ppmFrequency: 'Semi-Annual',
    permitRequired: 'Gas Safe / Hot Work',
    estimatedHours: 3.5,
    tradeMatch: 'Catering & Kitchen Equipment',
    maintenanceNotes: 'TR19 Grease duct hygiene deep-clean certification, gas proving interlock shutoff test, Ansul suppression link check and CP42 gas safety log.',
  },
  {
    shortCode: 'SUM',
    baseName: 'Foul & Storm Basement Twin Submersible Sump Pump Station',
    capacityVariants: ['Dual 4kW Vortex Chamber', 'Dual 7.5kW Macerator', 'Petrol Interceptor & Pump'],
    assetSystem: 'Water Hygiene & L8',
    sfg20Tier: 'Mandatory',
    sfg20Code: 'PUBH',
    bsriaRisk: 'High',
    ppmFrequency: 'Quarterly',
    permitRequired: 'Confined Space',
    estimatedHours: 2.5,
    tradeMatch: 'Plumbing',
    maintenanceNotes: 'Wet-well silt jetting, duty/assist float switch cycling, high-level BMS alarm simulation and non-return flap valve seating check.',
  },
  {
    shortCode: 'PVS',
    baseName: 'Rooftop Solar PV Inverter String & G99 Protection Relay',
    capacityVariants: ['110kW 3-Phase Inverter', '250kW Commercial String', '50kWh BESS Inverter'],
    assetSystem: 'Electrical & Distribution',
    sfg20Tier: 'Mandatory',
    sfg20Code: 'ELEC',
    bsriaRisk: 'Medium',
    ppmFrequency: 'Annual',
    permitRequired: 'Roof Permit (WAH) / LOTO',
    estimatedHours: 2.5,
    tradeMatch: 'Electrical',
    maintenanceNotes: 'DC string isolation & VOC curve verification, inverter heat-sink fan cleaning, G99 loss-of-mains relay check and AC fireman switch test.',
  },
  {
    shortCode: 'DRN',
    baseName: 'Syphonic Roof Drainage Outlets & Gutters Perimeter',
    capacityVariants: ['18-Outlet North Deck', '24-Outlet Main Roof', '12-Outlet Annex Roof'],
    assetSystem: 'Building Fabric & Estates',
    sfg20Tier: 'Discretionary',
    sfg20Code: 'BFAB',
    bsriaRisk: 'Medium',
    ppmFrequency: 'Semi-Annual',
    permitRequired: 'Roof Permit (WAH)',
    estimatedHours: 2.5,
    tradeMatch: 'Building Fabric & Roofing',
    maintenanceNotes: 'Clear leaf guards and syphonic baffle plates, inspect membrane seams and perimeter flashings, and flush downpipe rodding points.',
  },
  {
    shortCode: 'LEV',
    baseName: 'Local Exhaust Ventilation (LEV) & Fume Extraction Hood',
    capacityVariants: ['Workshop Weld Extract', 'Lab Fume Cupboard Trio', 'Battery Room Acid Extract'],
    assetSystem: 'Ventilation & Air Handling',
    sfg20Tier: 'Statutory',
    sfg20Code: 'VENT',
    bsriaRisk: 'High',
    ppmFrequency: 'Annual',
    permitRequired: 'COSHH / Isolation',
    estimatedHours: 3.0,
    tradeMatch: 'HVAC',
    maintenanceNotes: 'COSHH Reg 9 14-monthly statutory LEV thorough examination, face velocity anemometer test, smoke capture test and HEPA differential pressure log.',
  },
  {
    shortCode: 'PVL',
    baseName: 'Pressurised Steam / Expansion Vessel & PSSR Safety Valve',
    capacityVariants: ['500L Reflex Vessel', '1000L Expansion Bank', '250L Compressed Air Receiver'],
    assetSystem: 'Heating & Boilers',
    sfg20Tier: 'Statutory',
    sfg20Code: 'HEAT',
    bsriaRisk: 'High',
    ppmFrequency: 'Annual',
    permitRequired: 'PSSR Written Scheme',
    estimatedHours: 2.0,
    tradeMatch: 'HVAC',
    maintenanceNotes: 'PSSR 2000 Written Scheme of Examination by competent engineer, bladder pre-charge calibration, PRV lift test and pressure gauge verification.',
  },
];

// Deterministic PRNG (Mulberry32) so generated 425 assets are varied yet repeatable per company
function createSeededRandom(seedStr: string): () => number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seededInt(rng: () => number, min: number, max: number): number {
  return Math.floor(rng() * (max - min + 1)) + min;
}

function formatDateYMD(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function shiftDaysFromToday(daysOffset: number): string {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + daysOffset);
  return formatDateYMD(d);
}

function bsriaScoreFromRisk(risk: BSRIARisk, rng: () => number): number {
  switch (risk) {
    case 'Critical':
      return seededInt(rng, 20, 25);
    case 'High':
      return seededInt(rng, 14, 19);
    case 'Medium':
      return seededInt(rng, 7, 13);
    case 'Low':
    default:
      return seededInt(rng, 2, 6);
  }
}

export function isJamCollegeCompany(companyId: string, companyName?: string): boolean {
  const normId = (companyId || '').trim().toLowerCase();
  const normName = (companyName || '').trim().toLowerCase();
  return (
    normId === DEFAULT_COMPANY_ID ||
    normId === 'goodenough' ||
    normName === 'jam college' ||
    normName === 'goodenough college'
  );
}

/**
 * Generates 425+ rich, multi-building, multi-location CAFM assets for any non-JAM company.
 * Strictly returns an empty array if called for JAM College (`goodenough`).
 */
export function generateExtraAssetsForCompany(params: {
  companyId: string;
  companyName: string;
  companyCode: string;
  contractors?: ContractorSupplier[];
  count?: number;
}): AssetItem[] {
  const {
    companyId,
    companyName,
    companyCode,
    contractors = [],
    count = EXTRA_ASSETS_PER_COMPANY,
  } = params;

  // Hard guard: NEVER generate extra assets for JAM College
  if (isJamCollegeCompany(companyId, companyName)) {
    return [];
  }

  const profile =
    SECTOR_PROFILES[companyId] || buildGenericProfile(companyName, companyCode);
  const rng = createSeededRandom(`${companyId}::extra-assets-v1`);
  const nowIso = new Date().toISOString();

  // Keep doc IDs strictly compliant with firestore.rules isValidId: ^[a-zA-Z0-9_\-]+$
  const safePrefix = profile.codePrefix.replace(/[^A-Z0-9]/g, '').slice(0, 6) || 'ENT';

  // Track per-archetype unit numbers so every asset has a realistic sequential tag
  const unitCounters = new Map<string, number>();

  const generated: AssetItem[] = [];

  for (let i = 0; i < count; i++) {
    const seq = i + 1;
    const archetype = EXTRA_ASSET_ARCHETYPES[i % EXTRA_ASSET_ARCHETYPES.length];
    const unitNum = (unitCounters.get(archetype.shortCode) || 0) + 1;
    unitCounters.set(archetype.shortCode, unitNum);

    // Spread evenly across all extra buildings and rich locations
    const buildingIndex = (i + Math.floor(i / EXTRA_ASSET_ARCHETYPES.length) * 3) % profile.extraBuildings.length;
    const building = profile.extraBuildings[buildingIndex];

    const locationIndex = (i * 5 + buildingIndex * 3) % profile.locationTemplates.length;
    const baseLocation = profile.locationTemplates[locationIndex];
    const zoneTag = ['Zone A', 'Zone B', 'Zone C', 'North', 'South', 'East', 'West'][
      (i + buildingIndex) % 7
    ];
    const location = `${baseLocation} — ${zoneTag}`;

    const variant = archetype.capacityVariants[(unitNum - 1) % archetype.capacityVariants.length];
    const description = `${archetype.baseName} (${variant}) #${String(unitNum).padStart(2, '0')}`;

    // Match contractor by trade, or cycle company contractors, or fallback to In-House Estates
    const matchedContractor =
      contractors.find((c) => c.tradeCategory === archetype.tradeMatch) ||
      (contractors.length > 0 ? contractors[i % contractors.length] : undefined);
    const assignedTo = matchedContractor ? matchedContractor.companyName : 'In-House Estates';

    // Realistic distribution across Overdue (~8%), Due within 30 days (~15%), and Scheduled across next 12 months (~77%)
    const bucket = rng();
    let dueOffsetDays: number;
    if (bucket < 0.08) {
      dueOffsetDays = -seededInt(rng, 2, 34); // Overdue
    } else if (bucket < 0.23) {
      dueOffsetDays = seededInt(rng, 1, 29); // Due soon (next 30 days)
    } else {
      dueOffsetDays = seededInt(rng, 30, 355); // Spread across the full 12-month schedule
    }

    const lastCompletedOffset = -seededInt(rng, 25, 240);
    const lastCompletedDate = shiftDaysFromToday(lastCompletedOffset);
    const nextDueDate = shiftDaysFromToday(dueOffsetDays);

    // Realistic status mix: ~96% Active, ~3% Under Repair, ~1% Inactive
    const statusRoll = rng();
    let assetStatus: AssetStatus = 'Active';
    if (statusRoll < 0.03) {
      assetStatus = 'Under Repair';
    } else if (statusRoll < 0.04) {
      assetStatus = 'Inactive';
    }

    const id = `EXP-${safePrefix}-${String(seq).padStart(4, '0')}`;
    const assetCode = `${safePrefix}-${archetype.shortCode}-${String(100 + seq).padStart(3, '0')}`;
    const costCentre = profile.costCentres[i % profile.costCentres.length];
    const quantity =
      archetype.sfg20Tier === 'Discretionary'
        ? seededInt(rng, 1, 6)
        : seededInt(rng, 1, 2);

    const maintenanceLogs: MaintenanceLogEntry[] = [
      {
        id: `LOG-EXP-${safePrefix}-${String(seq).padStart(4, '0')}`,
        completedDate: lastCompletedDate,
        notes: `Routine ${archetype.ppmFrequency} SFG20 (${archetype.sfg20Code}) preventive inspection completed at ${building}.`,
        performedBy: assignedTo,
        workOrderNumber: `WO-${safePrefix}-${String(5000 + seq)}`,
        conditionFound: assetStatus === 'Under Repair' ? 'Follow-up Required' : 'Satisfactory',
        createdAt: nowIso,
      },
    ];

    generated.push({
      id,
      assetCode,
      assetDescription: description,
      building,
      location,
      assetSystem: archetype.assetSystem,
      assetStatus,
      assetGroup: 'Physical Asset',
      isVirtualParent: false,
      assetQuantity: quantity,
      sfg20Tier: archetype.sfg20Tier,
      sfg20Code: archetype.sfg20Code,
      bsriaRisk: archetype.bsriaRisk,
      bsriaScore: bsriaScoreFromRisk(archetype.bsriaRisk, rng),
      costCentre,
      ppmFrequency: archetype.ppmFrequency,
      lastCompletedDate,
      nextDueDate,
      assignedTo,
      permitRequired: archetype.permitRequired,
      estimatedHours: archetype.estimatedHours,
      maintenanceNotes: archetype.maintenanceNotes,
      clocOwner: profile.clocLead,
      maintenanceLogs,
      updatedAt: nowIso,
    });
  }

  return generated;
}

export function getExtraBuildingsCountForCompany(companyId: string): number {
  const profile = SECTOR_PROFILES[companyId];
  return profile ? profile.extraBuildings.length : 10;
}
