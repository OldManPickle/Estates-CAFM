import { collection, doc, getDoc, getDocs, writeBatch } from 'firebase/firestore';
import type { User } from 'firebase/auth';
import type {
  AssetItem,
  AssetStatus,
  BSRIARisk,
  CalloutPriority,
  CalloutRecord,
  CalloutStatus,
  CompanyRecord,
  ContractorSupplier,
  ContractorTrade,
  MaintenanceLogEntry,
  ManagedTeamMember,
  PersonalJob,
  PersonalJobPriority,
  PersonalJobStage,
  PPMFrequency,
  SessionChangeLogEntry,
  SFG20Tier,
} from '../types';
import {
  COMPANIES_PATH,
  COMPANY_CODES_PATH,
  db,
  extractPpmScheduleItems,
  fetchContractorsFromCloud,
  fetchTeamMembersFromCloud,
  getCloudAssetCount,
  provisionPinAccountForUser,
  purgeCollectionFromCloud,
  replacePersonalJobsInCloud,
  saveTeamMemberToCloud,
  seedAssetsToCloud,
  seedCalloutsToCloud,
  seedChangeLogsToCloud,
  seedContractorsToCloud,
  seedPpmSchedulesToCloud,
  seedTeamMembersToCloud,
  upsertUserMembership,
} from '../firebase';
import {
  loadStoredAssets,
  saveAssetsToStorage,
  saveContractorsToStorage,
  clearPurgedSentinel,
} from '../utils/storage';
import { saveCalloutsToStorage } from '../utils/calloutStorage';
import {
  markPersonalJobExamplesSeeded,
  savePersonalJobsForUser,
} from '../utils/personalJobsStorage';
import {
  DEFAULT_MANAGED_TEAM_MEMBERS,
  formatTeamUsernameFromName,
  setTeamMembersRosterCleared,
  teamMemberDocIdFromUsername,
} from '../utils/userAuth';
import {
  DEFAULT_COMPANY_CODE,
  DEFAULT_COMPANY_ID,
  DEFAULT_COMPANY_NAME,
} from '../utils/companyContext';
import { loadSessionChanges, saveSessionChanges } from './appChanges';
import {
  EXTRA_ASSETS_PER_COMPANY,
  generateExtraAssetsForCompany,
  getExtraBuildingsCountForCompany,
  isJamCollegeCompany,
} from './extraCompanyAssetsGenerator';
import {
  normalizeAssetsPpmList,
  normalizeCalloutsList,
  normalizePersonalJobsList,
} from '../utils/jobCompletionRules';
import { buildWorkingYearEnrichmentForCompany } from '../utils/workingCompanyYearData';
import {
  saveLocalReactiveJobs,
  seedReactiveJobsBatchToCloud,
} from '../services/reactiveJobsService';
import {
  saveLocalPpmRegimes,
  upsertCompanyPpmRegime,
} from '../services/ppmRegimeService';
import {
  saveLocalCostCodes,
  saveLocalPurchaseOrders,
  upsertCompanyCostCode,
  upsertCompanyPurchaseOrder,
} from '../services/jobCostingService';
import { saveLocalComplianceDocuments } from '../services/documentVaultService';
import { saveComplianceDocumentToCloud } from '../firebase';

const DEMO_COMPANIES_SEEDED_KEY = 'estates_cafm_demo_3_companies_seeded_v1';
const PIN_USERS_SEEDED_KEY = 'estates_cafm_pin123456_users_seeded_v1';
const EXTRA_ASSETS_EXPANDED_ALL_KEY = 'estates_cafm_non_jam_425_assets_expanded_v1';
const EXTRA_ASSETS_COMPANY_PREFIX = 'estates_cafm_company_425_expanded_v1_';
export const DEFAULT_PROVISIONED_PIN = '123456';
const PIN_PROVISIONER_TAG = 'Auto-Provisioned (PIN 123456)';

export interface DemoCompanyBlueprint {
  id: string;
  name: string;
  code: string;
  industry: string;
  notes: string;
  codePrefix: string;
  buildings: string[];
  clocLead: string;
  teamMembers: Array<{
    name: string;
    username: string;
    role: 'company_admin' | 'manager' | 'engineer' | 'standard';
    jobTitle: string;
  }>;
  contractorPool: Array<{
    companyName: string;
    tradeCategory: ContractorTrade;
    primaryContactName: string;
    domain: string;
    address: string;
    slaLevel: string;
    notes: string;
  }>;
  assetPool: Array<{
    shortCode: string;
    description: string;
    location: string;
    assetSystem: string;
    sfg20Tier: SFG20Tier;
    sfg20Code: string;
    bsriaRisk: BSRIARisk;
    ppmFrequency: PPMFrequency;
    permitRequired: string;
    estimatedHours: number;
    tradeMatch: ContractorTrade;
    maintenanceNotes: string;
  }>;
  calloutTemplates: Array<{
    tradeMatch: ContractorTrade;
    priority: CalloutPriority;
    defect: string;
    engineerNotes: string;
    partsRequired: string;
    mitigations: string;
    resolutionNotes: string;
    unresolvedReason: string;
  }>;
  jobTemplates: Array<{
    title: string;
    notes: string;
    priority: PersonalJobPriority;
  }>;
}

export const DEMO_COMPANY_BLUEPRINTS: DemoCompanyBlueprint[] = [
  {
    id: 'co-meridian-estates',
    name: 'Meridian Commercial Estates',
    code: 'MERIDIAN-FM',
    industry: 'Commercial Office Portfolio',
    notes: 'Multi-tenant Grade A commercial towers & central plant portfolio.',
    codePrefix: 'MCE',
    buildings: [
      'Meridian Tower East',
      'Meridian Tower West',
      'Atrium Exchange',
      'Podium Energy Centre',
    ],
    clocLead: 'Hannah Brooks',
    teamMembers: [
      {
        name: 'Hannah Brooks',
        username: 'hannah.brooks',
        role: 'company_admin',
        jobTitle: 'Head of Commercial Estates',
      },
      {
        name: 'Liam Patel',
        username: 'liam.patel',
        role: 'engineer',
        jobTitle: 'Lead M&E Building Engineer',
      },
      {
        name: 'Owen Gallagher',
        username: 'owen.gallagher',
        role: 'engineer',
        jobTitle: 'Senior HVAC & Plant Engineer',
      },
      {
        name: 'Sophie Clark',
        username: 'sophie.clark',
        role: 'engineer',
        jobTitle: 'Electrical & BMS Engineer',
      },
    ],
    contractorPool: [
      {
        companyName: 'Apex Climate & Chiller Services Ltd',
        tradeCategory: 'HVAC',
        primaryContactName: 'Martin Gallagher',
        domain: 'apexclimate.co.uk',
        address: 'Unit 14, Docklands Business Park, London E14 9XP',
        slaLevel: 'Gold - 2hr Emergency / 24hr Urgent',
        notes: 'F-Gas certified centrifugal chillers, AHU inverters, and VRF maintenance.',
      },
      {
        companyName: 'Thameside Switchgear & Power Engineering',
        tradeCategory: 'Electrical',
        primaryContactName: 'Rebecca Vance',
        domain: 'thamesidepower.co.uk',
        address: '42 Bermondsey Trading Estate, London SE16 3LL',
        slaLevel: 'Critical - 2hr Power Loss Response',
        notes: 'NICEIC approved LV/HV distribution, UPS servicing, and thermal imaging.',
      },
      {
        companyName: 'Citadel Fire & Life Safety Systems',
        tradeCategory: 'Fire & Security',
        primaryContactName: 'Owen Pritchard',
        domain: 'citadelfiresafety.co.uk',
        address: '88 Clerkenwell Workshops, London EC1R 0AT',
        slaLevel: 'Statutory - 4hr Emergency Callout',
        notes: 'BAFE SP203-1 accredited addressable fire alarms, AOVs, and dry risers.',
      },
      {
        companyName: 'Vertical Motion Lifts UK',
        tradeCategory: 'Lifts & Escalators',
        primaryContactName: 'Sonia Alverez',
        domain: 'verticalmotion.co.uk',
        address: 'Unit 6, Park Royal Industrial Hub, London NW10 7PN',
        slaLevel: 'Gold - 1hr Entrapment / 4hr Shutdown',
        notes: 'High-speed traction passenger lifts, goods lifts, and LOLER exam coordination.',
      },
      {
        companyName: 'PureFlow Water Hygiene Specialists',
        tradeCategory: 'Water Hygiene & Legionella',
        primaryContactName: 'Callum Reid',
        domain: 'pureflowhygiene.co.uk',
        address: '19 Stratford Enterprise Court, London E15 2GW',
        slaLevel: 'Silver - 24hr Water Quality Response',
        notes: 'LCA registered ACOP L8 monitoring, TMV3 servicing, and CWST chlorination.',
      },
    ],
    assetPool: [
      {
        shortCode: 'CHLR-01',
        description: 'Air-Cooled Magnetic Bearing Chiller #1 (650kW)',
        location: 'Roof Plant Deck Level 18',
        assetSystem: 'Chillers & Cooling',
        sfg20Tier: 'Mandatory',
        sfg20Code: 'ACON',
        bsriaRisk: 'Critical',
        ppmFrequency: 'Quarterly',
        permitRequired: 'Roof Permit (WAH)',
        estimatedHours: 4,
        tradeMatch: 'HVAC',
        maintenanceNotes: 'Check glycol concentration, compressor oil pressures, and F-Gas leak log.',
      },
      {
        shortCode: 'AHU-04',
        description: 'Main Supply & Extract Air Handling Unit AHU-04',
        location: 'Level 10 Plantroom North',
        assetSystem: 'Ventilation & Air Handling',
        sfg20Tier: 'Mandatory',
        sfg20Code: 'VENT',
        bsriaRisk: 'High',
        ppmFrequency: 'Quarterly',
        permitRequired: 'Electrical Isolation',
        estimatedHours: 3,
        tradeMatch: 'HVAC',
        maintenanceNotes: 'Replace F7 bag filters, inspect thermal wheel belt tension, verify BMS dampers.',
      },
      {
        shortCode: 'UPS-01',
        description: '160kVA Three-Phase Central Backup UPS Battery Bank',
        location: 'Basement B2 Switchroom',
        assetSystem: 'Electrical & Distribution',
        sfg20Tier: 'Statutory',
        sfg20Code: 'ELEC',
        bsriaRisk: 'Critical',
        ppmFrequency: 'Semi-Annual',
        permitRequired: 'High Voltage / Electrical Permit',
        estimatedHours: 3.5,
        tradeMatch: 'Electrical',
        maintenanceNotes: 'Conduct impedance check on VRLA cells and simulate controlled bypass transfer.',
      },
      {
        shortCode: 'LVSW-02',
        description: 'Main LV Switchboard & Rising Busbar Tap-Offs',
        location: 'Basement B1 Intake Room',
        assetSystem: 'Electrical & Distribution',
        sfg20Tier: 'Statutory',
        sfg20Code: 'ELEC',
        bsriaRisk: 'Critical',
        ppmFrequency: 'Annual',
        permitRequired: 'Electrical Isolation',
        estimatedHours: 6,
        tradeMatch: 'Electrical',
        maintenanceNotes: 'Annual thermographic survey and ACB protection relay trip calibration.',
      },
      {
        shortCode: 'FIRE-01',
        description: 'Addressable 8-Loop Fire Alarm Control Panel & Voice Evac',
        location: 'Ground Floor Concierge Security Desk',
        assetSystem: 'Life Safety & Compliance',
        sfg20Tier: 'Statutory',
        sfg20Code: 'FIRE',
        bsriaRisk: 'Critical',
        ppmFrequency: 'Quarterly',
        permitRequired: 'None',
        estimatedHours: 4,
        tradeMatch: 'Fire & Security',
        maintenanceNotes: 'BS 5839-1 quarterly zone sampling, standby battery load test, and cause-and-effect check.',
      },
      {
        shortCode: 'SPRK-01',
        description: 'Dual Diesel & Electric Life Safety Sprinkler Pump Set',
        location: 'Basement B2 Sprinkler Tank Room',
        assetSystem: 'Life Safety & Compliance',
        sfg20Tier: 'Statutory',
        sfg20Code: 'FIRE',
        bsriaRisk: 'Critical',
        ppmFrequency: 'Monthly',
        permitRequired: 'Confined Space Awareness',
        estimatedHours: 2,
        tradeMatch: 'Fire & Security',
        maintenanceNotes: 'LPC TB203 weekly/monthly churn test, verify jockey pump cut-in pressure.',
      },
      {
        shortCode: 'LIFT-P1',
        description: 'High-Speed Gearless Passenger Lift Car #1 (16-Person)',
        location: 'Core A Lift Motor Room',
        assetSystem: 'Vertical Transportation (LOLER)',
        sfg20Tier: 'Statutory',
        sfg20Code: 'LIFT',
        bsriaRisk: 'High',
        ppmFrequency: 'Monthly',
        permitRequired: 'Lift Shaft Access Permit',
        estimatedHours: 2.5,
        tradeMatch: 'Lifts & Escalators',
        maintenanceNotes: 'Inspect door interlocks, autodialler GSM link, overspeed governor, and ride quality.',
      },
      {
        shortCode: 'LIFT-G2',
        description: 'Heavy Duty Goods & Fire-Fighting Lift #2 (2500kg)',
        location: 'Service Core B Loading Bay',
        assetSystem: 'Vertical Transportation (LOLER)',
        sfg20Tier: 'Statutory',
        sfg20Code: 'LIFT',
        bsriaRisk: 'High',
        ppmFrequency: 'Monthly',
        permitRequired: 'Lift Shaft Access Permit',
        estimatedHours: 2.5,
        tradeMatch: 'Lifts & Escalators',
        maintenanceNotes: 'Verify fireman override switch operation and 6-monthly LOLER thorough exam readiness.',
      },
      {
        shortCode: 'CWST-01',
        description: 'Twin-Compartment Sectional Potable Cold Water Tank (24,000L)',
        location: 'Basement B1 Tank Room',
        assetSystem: 'Water Hygiene & L8',
        sfg20Tier: 'Statutory',
        sfg20Code: 'WATR',
        bsriaRisk: 'High',
        ppmFrequency: 'Semi-Annual',
        permitRequired: 'Water Hygiene Permit',
        estimatedHours: 3,
        tradeMatch: 'Water Hygiene & Legionella',
        maintenanceNotes: 'Inspect inlet ball valves, insect screens, thermal insulation, and sample TVC/Legionella.',
      },
      {
        shortCode: 'BOIL-01',
        description: 'Cascade Condensing Gas Boiler Module Bank (3 x 300kW)',
        location: 'Energy Centre Boiler Room',
        assetSystem: 'Heating & Boilers',
        sfg20Tier: 'Statutory',
        sfg20Code: 'HEAT',
        bsriaRisk: 'High',
        ppmFrequency: 'Semi-Annual',
        permitRequired: 'Gas Safe Permit',
        estimatedHours: 4,
        tradeMatch: 'HVAC',
        maintenanceNotes: 'Combustion flue gas analysis, condensate trap flush, and gas solenoid slam-shut test.',
      },
      {
        shortCode: 'FCU-L07',
        description: 'Floor 7 Tenant Open-Plan Fan Coil Unit Bank (18 Units)',
        location: 'Level 7 Ceiling Void',
        assetSystem: 'Chillers & Cooling',
        sfg20Tier: 'Discretionary',
        sfg20Code: 'ACON',
        bsriaRisk: 'Medium',
        ppmFrequency: 'Semi-Annual',
        permitRequired: 'Working at Height',
        estimatedHours: 5,
        tradeMatch: 'HVAC',
        maintenanceNotes: 'Clean return grilles, flush condensate pumps, and verify 2-port actuator response.',
      },
      {
        shortCode: 'BMS-01',
        description: 'Trend IQ4 Building Management Head-End & Outstations',
        location: 'FM Control Room Mezzanine',
        assetSystem: 'BMS & Controls',
        sfg20Tier: 'Mandatory',
        sfg20Code: 'CONT',
        bsriaRisk: 'Medium',
        ppmFrequency: 'Quarterly',
        permitRequired: 'None',
        estimatedHours: 3,
        tradeMatch: 'HVAC',
        maintenanceNotes: 'Back up strategy files, check sensor drift calibration, and review alarm routing.',
      },
      {
        shortCode: 'GEN-01',
        description: '500kVA Acoustic Standby Life-Safety Diesel Generator',
        location: 'Podium Compound North',
        assetSystem: 'Electrical & Distribution',
        sfg20Tier: 'Statutory',
        sfg20Code: 'ELEC',
        bsriaRisk: 'Critical',
        ppmFrequency: 'Monthly',
        permitRequired: 'Electrical Isolation',
        estimatedHours: 2,
        tradeMatch: 'Electrical',
        maintenanceNotes: 'Monthly on-load test run, polish fuel sampling, check jacket heater & starter batteries.',
      },
      {
        shortCode: 'AOV-03',
        description: 'Stairwell Smoke Ventilation AOV Dampers & Roof Louvres',
        location: 'Core A & Core B Stairwells',
        assetSystem: 'Life Safety & Compliance',
        sfg20Tier: 'Statutory',
        sfg20Code: 'FIRE',
        bsriaRisk: 'High',
        ppmFrequency: 'Quarterly',
        permitRequired: 'Roof Permit (WAH)',
        estimatedHours: 2.5,
        tradeMatch: 'Fire & Security',
        maintenanceNotes: 'Verify actuator travel time under 60 seconds and check manual override break-glasses.',
      },
    ],
    calloutTemplates: [
      {
        tradeMatch: 'HVAC',
        priority: 'Urgent',
        defect: 'Chiller #1 tripped on high condenser discharge pressure during peak afternoon cooling load.',
        engineerNotes: 'Condenser fan #3 VSD fault code F004 detected; unit operating on reduced capacity via circuit B.',
        partsRequired: 'Replacement 4kW EC condenser fan inverter module (OEM ref AX-4402).',
        mitigations: 'Load shifted to standby chiller #2; BMS setpoint raised by 1.0C temporarily.',
        resolutionNotes: 'Replaced failed inverter drive, verified subcooling pressures and cleared BMS alarm.',
        unresolvedReason: 'Awaiting OEM inverter delivery from Birmingham depot.',
      },
      {
        tradeMatch: 'Lifts & Escalators',
        priority: 'Emergency',
        defect: 'Passenger Lift #1 doors stuck half-open on Level 8 with intermittent door operator fault.',
        engineerNotes: 'Photocell light curtain misaligned and door drive belt showing heavy fraying.',
        partsRequired: 'Kone-compatible toothed door drive belt and infrared curtain receiver strip.',
        mitigations: 'Lift isolated safely at ground floor; signage posted directing tenants to Lift #2 & #3.',
        resolutionNotes: 'Installed new toothed belt, recalibrated door close force, completed 20 test cycles.',
        unresolvedReason: 'Door belt fitted; waiting on replacement photocell strip for final sign-off.',
      },
      {
        tradeMatch: 'Fire & Security',
        priority: 'Urgent',
        defect: 'Loop 4 ground fault warning flashing intermittently on main reception fire panel.',
        engineerNotes: 'Isolated earth leakage to Level 6 East kitchen lobby heat detector base.',
        partsRequired: 'Addressable optical/heat multi-sensor head and waterproof mounting base.',
        mitigations: 'Affected sub-zone monitored by fire marshals on 30-minute patrols.',
        resolutionNotes: 'Replaced corroded detector base after minor ceiling condensation leak; loop voltage normal.',
        unresolvedReason: 'Roofing contractor clearing condensate drip above ceiling tile before final refit.',
      },
      {
        tradeMatch: 'Electrical',
        priority: 'Routine',
        defect: 'UPS Battery Bank #1 reporting single-string cell imbalance alert on supervisory panel.',
        engineerNotes: 'Cell #14 voltage sagging under 12.1V during self-test; remaining 39 cells healthy.',
        partsRequired: '12V 90Ah Yuasa VRLA AGM monobloc battery replacement.',
        mitigations: 'Static bypass verified healthy; secondary string carrying full critical load.',
        resolutionNotes: 'Replaced weak battery cell, equalised float charge, completed 15-min discharge test.',
        unresolvedReason: 'Replacement monobloc scheduled for weekend out-of-hours shutdown.',
      },
      {
        tradeMatch: 'Water Hygiene & Legionella',
        priority: 'Routine',
        defect: 'Cold water storage tank high-level alarm triggered on BMS following pressure surge.',
        engineerNotes: 'Delayed-action equilibrium ball valve diaphragm split allowing slow weep past shut-off.',
        partsRequired: '50mm WRAS-approved equilibrium float valve rebuild kit.',
        mitigations: 'Tank isolation valve throttled to maintain 65% working volume safely.',
        resolutionNotes: 'Rebuilt float valve assembly, verified clean shut-off and cleared BMS high-water alert.',
        unresolvedReason: 'Waiting on out-of-hours tank drop window to swap main float assembly.',
      },
    ],
    jobTemplates: [
      {
        title: 'Review Q3 tenant chiller sub-metering recharge figures',
        notes: 'Cross-check BMS kWh pulse readings against utility invoice before monthly service charge sign-off.',
        priority: 'Medium',
      },
      {
        title: 'Coordinate weekend LV switchboard thermal imaging shutdown',
        notes: 'Issue 14-day tenant notice for Sunday 06:00-09:00 power isolation window and confirm security cover.',
        priority: 'High',
      },
      {
        title: 'Audit roof fall-arrest eyebolt certificates ahead of facade clean',
        notes: 'Ensure BS 7883 pull-test certificates are uploaded and current before cradle team arrives.',
        priority: 'Urgent',
      },
      {
        title: 'Sign off Lift #1 & #2 LOLER thorough examination reports',
        notes: 'Check insurer inspector report for any Category B advisories and assign to Vertical Motion.',
        priority: 'High',
      },
      {
        title: 'Update basement plantroom O&M manuals and asset QR labels',
        notes: 'Replace weathered laminated QR tags on booster pumps and calorifiers.',
        priority: 'Low',
      },
    ],
  },
  {
    id: 'co-northgate-health',
    name: 'Northgate Healthcare Group',
    code: 'NORTHGATE-HC',
    industry: 'Clinical & Healthcare Facilities',
    notes: 'Acute diagnostics wing, outpatient theatres, and sterile HTM compliance sites.',
    codePrefix: 'NHG',
    buildings: [
      'Northgate Clinical Wing',
      'St Jude Outpatients',
      'Diagnostic Imaging Hub',
      'Central Sterile Plant',
    ],
    clocLead: 'Dr Claire Henderson',
    teamMembers: [
      {
        name: 'Dr Claire Henderson',
        username: 'claire.henderson',
        role: 'company_admin',
        jobTitle: 'Director of Clinical Estates',
      },
      {
        name: 'David Okafor',
        username: 'david.okafor',
        role: 'standard',
        jobTitle: 'Compliance & Water Safety Officer',
      },
      {
        name: 'Nadia Rahman',
        username: 'nadia.rahman',
        role: 'engineer',
        jobTitle: 'Clinical HVAC & Water Systems Engineer',
      },
      {
        name: 'Ben Carter',
        username: 'ben.carter',
        role: 'engineer',
        jobTitle: 'Medical Gas & Electrical Engineer',
      },
    ],
    contractorPool: [
      {
        companyName: 'MedAir Clinical Ventilation Ltd',
        tradeCategory: 'HVAC',
        primaryContactName: 'Fiona MacLeod',
        domain: 'medairclinical.co.uk',
        address: 'Unit 9, BioScience Innovation Park, Cambridge CB4 0WS',
        slaLevel: 'Clinical Critical - 2hr Theatre AHU Response',
        notes: 'HTM 03-01 ultra-clean theatre ventilation, HEPA DOP testing, and pressure cascade validation.',
      },
      {
        companyName: 'Aegis Medical Power & IPS Systems',
        tradeCategory: 'Electrical',
        primaryContactName: 'Tariq Mahmood',
        domain: 'aegismedpower.co.uk',
        address: '27 Spire Industrial Way, Reading RG2 0TG',
        slaLevel: 'Clinical Critical - 1hr IPS / UPS Response',
        notes: 'HTM 06-01 isolated power supply (IPS) panels, clinical UPS, and emergency lighting.',
      },
      {
        companyName: 'AquaShield Healthcare Water Safety',
        tradeCategory: 'Water Hygiene & Legionella',
        primaryContactName: 'Eleanor Wright',
        domain: 'aquashieldhc.co.uk',
        address: 'Suite 4, Trent Water House, Nottingham NG2 3AA',
        slaLevel: 'Statutory HTM 04-01 - 4hr Emergency',
        notes: 'HTM 04-01 Pseudomonas & Legionella sampling, copper-silver ionisation, and TMV3 audits.',
      },
      {
        companyName: 'Sentinel Clinical Fire & Evacuation',
        tradeCategory: 'Fire & Security',
        primaryContactName: 'Kieran Byrne',
        domain: 'sentinelclinicalfire.co.uk',
        address: '12 Beacon Way, Milton Keynes MK1 1DX',
        slaLevel: 'Statutory HTM 05 - 2hr Callout',
        notes: 'Sub-compartmentation fire dampers, HTM 05-03 L1 fire detection, and bed-evac alarms.',
      },
      {
        companyName: 'MedLift Patient Access Engineering',
        tradeCategory: 'Lifts & Escalators',
        primaryContactName: 'Nadia Kowalski',
        domain: 'medliftuk.co.uk',
        address: 'Unit 3, Midlands Tech Centre, Coventry CV3 4FJ',
        slaLevel: 'Critical - 1hr Bed-Lift Entrapment',
        notes: 'HTM 08-02 clinical bed/trolley lifts with emergency priority key-switch recall.',
      },
    ],
    assetPool: [
      {
        shortCode: 'TH-AHU1',
        description: 'Operating Theatre 1 Ultra-Clean Laminar Flow AHU (HTM 03-01)',
        location: 'Clinical Wing Roof Plantroom A',
        assetSystem: 'Ventilation & Air Handling',
        sfg20Tier: 'Statutory',
        sfg20Code: 'VENT',
        bsriaRisk: 'Critical',
        ppmFrequency: 'Quarterly',
        permitRequired: 'Clinical Infection Control Permit',
        estimatedHours: 5,
        tradeMatch: 'HVAC',
        maintenanceNotes: 'Verify +25Pa positive pressure cascade, HEPA filter differential pressure, and air change rates.',
      },
      {
        shortCode: 'MRI-CH1',
        description: 'MRI Scanner Dedicated Process Cooling Chiller #1 (Dual Circuit)',
        location: 'Diagnostic Hub External Compound',
        assetSystem: 'Chillers & Cooling',
        sfg20Tier: 'Statutory',
        sfg20Code: 'ACON',
        bsriaRisk: 'Critical',
        ppmFrequency: 'Quarterly',
        permitRequired: 'MRI Quench & Cryogen Safety Brief',
        estimatedHours: 3.5,
        tradeMatch: 'HVAC',
        maintenanceNotes: 'Verify helium compressor water flow rate (65 L/min) and automatic municipal water backup valve.',
      },
      {
        shortCode: 'IPS-TH1',
        description: 'Theatre 1 & Recovery Isolated Power Supply (IPS) & UPS Panel',
        location: 'Clinical Wing Level 2 Theatre Corridor',
        assetSystem: 'Electrical & Distribution',
        sfg20Tier: 'Statutory',
        sfg20Code: 'ELEC',
        bsriaRisk: 'Critical',
        ppmFrequency: 'Semi-Annual',
        permitRequired: 'HTM 06-01 Electrical Permit',
        estimatedHours: 4,
        tradeMatch: 'Electrical',
        maintenanceNotes: 'Test insulation monitoring alarm at 50kOhm, verify zero-break change-over under 0.5s.',
      },
      {
        shortCode: 'WTR-RO1',
        description: 'Endoscopy & Sterile Services Reverse Osmosis Water Plant',
        location: 'Central Sterile Plantroom B',
        assetSystem: 'Water Hygiene & L8',
        sfg20Tier: 'Statutory',
        sfg20Code: 'WATR',
        bsriaRisk: 'Critical',
        ppmFrequency: 'Monthly',
        permitRequired: 'Clinical Water Hygiene Permit',
        estimatedHours: 3,
        tradeMatch: 'Water Hygiene & Legionella',
        maintenanceNotes: 'Weekly endotoxin & TVC verification, monthly UV lamp intensity check, membrane sanitization.',
      },
      {
        shortCode: 'TMV-W02',
        description: 'Augmented Care Ward TMV3 Clinical Basin Blending Valves (24 Units)',
        location: 'Northgate Clinical Wing Wards 1-3',
        assetSystem: 'Water Hygiene & L8',
        sfg20Tier: 'Statutory',
        sfg20Code: 'WATR',
        bsriaRisk: 'High',
        ppmFrequency: 'Semi-Annual',
        permitRequired: 'Ward Access & Infection Control',
        estimatedHours: 4,
        tradeMatch: 'Water Hygiene & Legionella',
        maintenanceNotes: 'HTM 04-01 fail-safe cold-supply shutoff test and outlet temperature check (38-41C).',
      },
      {
        shortCode: 'FIRE-L1',
        description: 'HTM 05-03 Category L1 Hospital Fire Detection & Progressive Evac',
        location: 'Main Hospital Switchboard & Fire Control',
        assetSystem: 'Life Safety & Compliance',
        sfg20Tier: 'Statutory',
        sfg20Code: 'FIRE',
        bsriaRisk: 'Critical',
        ppmFrequency: 'Quarterly',
        permitRequired: 'Fire System Impairment Permit',
        estimatedHours: 5,
        tradeMatch: 'Fire & Security',
        maintenanceNotes: 'Verify phased horizontal evacuation sounders and fire door magnetic hold-open release.',
      },
      {
        shortCode: 'FDMP-01',
        description: 'Motorised Fire & Smoke Duct Dampers (Clinical Compartments)',
        location: 'Clinical Wing Risers 1-4',
        assetSystem: 'Life Safety & Compliance',
        sfg20Tier: 'Statutory',
        sfg20Code: 'FIRE',
        bsriaRisk: 'Critical',
        ppmFrequency: 'Annual',
        permitRequired: 'Ceiling Void Infection Control Permit',
        estimatedHours: 6,
        tradeMatch: 'Fire & Security',
        maintenanceNotes: 'BS 9999 drop-test, blade seal inspection, and BMS closed-limit switch verification.',
      },
      {
        shortCode: 'BLFT-01',
        description: 'Clinical Patient Bed & Trolley Lift #1 (2600kg Dual-Entry)',
        location: 'Clinical Wing Central Core',
        assetSystem: 'Vertical Transportation (LOLER)',
        sfg20Tier: 'Statutory',
        sfg20Code: 'LIFT',
        bsriaRisk: 'Critical',
        ppmFrequency: 'Monthly',
        permitRequired: 'Lift Shaft Access Permit',
        estimatedHours: 2.5,
        tradeMatch: 'Lifts & Escalators',
        maintenanceNotes: 'Test emergency theatre priority recall keyswitch, levelling accuracy (+/-3mm), and backup battery.',
      },
      {
        shortCode: 'GEN-HC1',
        description: '800kVA Essential Clinical Load Standby Generator #1',
        location: 'Central Plant Acoustic Enclosure',
        assetSystem: 'Electrical & Distribution',
        sfg20Tier: 'Statutory',
        sfg20Code: 'ELEC',
        bsriaRisk: 'Critical',
        ppmFrequency: 'Monthly',
        permitRequired: 'HTM 06-01 Electrical Permit',
        estimatedHours: 2.5,
        tradeMatch: 'Electrical',
        maintenanceNotes: 'Monthly 1-hour synchronised load test (HTM 06-01), verify 72-hour bulk fuel reserve.',
      },
      {
        shortCode: 'CAL-DHW',
        description: 'Duplex Plate Heat Exchanger & Pasteurisation DHW Calorifiers',
        location: 'Central Sterile Plantroom A',
        assetSystem: 'Water Hygiene & L8',
        sfg20Tier: 'Statutory',
        sfg20Code: 'WATR',
        bsriaRisk: 'High',
        ppmFrequency: 'Quarterly',
        permitRequired: 'Hot Surface & Water Permit',
        estimatedHours: 3,
        tradeMatch: 'Water Hygiene & Legionella',
        maintenanceNotes: 'Confirm flow >=60C and return >=55C across all sentinel loops; descaling check.',
      },
      {
        shortCode: 'EMLT-02',
        description: 'Central Battery Clinical Emergency Lighting Inverter System',
        location: 'St Jude Outpatients Switchroom',
        assetSystem: 'Life Safety & Compliance',
        sfg20Tier: 'Statutory',
        sfg20Code: 'ELEC',
        bsriaRisk: 'High',
        ppmFrequency: 'Monthly',
        permitRequired: 'None',
        estimatedHours: 2,
        tradeMatch: 'Electrical',
        maintenanceNotes: 'BS 5266 monthly flicker test and annual 3-hour full discharge autonomy audit.',
      },
      {
        shortCode: 'HVAC-OP',
        description: 'Outpatient Consultation Wing VRF Heat Recovery Condenser Bank',
        location: 'St Jude Roof Compound',
        assetSystem: 'Chillers & Cooling',
        sfg20Tier: 'Mandatory',
        sfg20Code: 'ACON',
        bsriaRisk: 'Medium',
        ppmFrequency: 'Semi-Annual',
        permitRequired: 'Roof Permit (WAH)',
        estimatedHours: 4,
        tradeMatch: 'HVAC',
        maintenanceNotes: 'Check refrigerant charge, clean coil fins, verify consultation room fresh-air interlock.',
      },
      {
        shortCode: 'BMS-HC',
        description: 'Clinical Environmental Telemetry & Pressure Monitoring BMS',
        location: 'Estates Control Hub',
        assetSystem: 'BMS & Controls',
        sfg20Tier: 'Mandatory',
        sfg20Code: 'CONT',
        bsriaRisk: 'High',
        ppmFrequency: 'Quarterly',
        permitRequired: 'None',
        estimatedHours: 3,
        tradeMatch: 'HVAC',
        maintenanceNotes: 'Calibrate differential pressure transducers in isolation rooms and pharmacy cold stores.',
      },
    ],
    calloutTemplates: [
      {
        tradeMatch: 'HVAC',
        priority: 'Emergency',
        defect: 'Operating Theatre 1 positive room pressure dropped from +25Pa to +11Pa on theatre display.',
        engineerNotes: 'Extract damper actuator slipped on spindle; supply AHU pre-filter pressure drop elevated.',
        partsRequired: 'Belimo 24V modulating damper actuator and F9 secondary filter cassette.',
        mitigations: 'Afternoon elective list paused pending pressure restoration; Theatre 2 unaffected.',
        resolutionNotes: 'Replaced actuator, fitted clean pre-filters, re-balanced room cascade to +26Pa.',
        unresolvedReason: 'Temporary pressure restored to +22Pa; full HTM 03-01 particle count scheduled tonight.',
      },
      {
        tradeMatch: 'Water Hygiene & Legionella',
        priority: 'Urgent',
        defect: 'Endoscopy RO water plant conductivity alarm exceeded 25 uS/cm threshold.',
        engineerNotes: 'Softener brine draw valve jammed causing elevated feed hardness onto RO membrane.',
        partsRequired: 'Duplex softener brine injector assembly and carbon pre-filter cartridge.',
        mitigations: 'Switched endoscopy washers to validated secondary RO loop B.',
        resolutionNotes: 'Cleared brine injector, regenerated resin bed, conductivity restored to 4.2 uS/cm.',
        unresolvedReason: 'Awaiting microbiology TVC clearance sample (48hr incubation).',
      },
      {
        tradeMatch: 'Electrical',
        priority: 'Emergency',
        defect: 'Theatre Recovery IPS panel triggered insulation fault amber alarm at 44kOhm.',
        engineerNotes: 'Fault traced to portable warming blanket plugged into Circuit 4 medical socket.',
        partsRequired: 'Replacement medical-grade socket outlet RCD test check (no panel parts failed).',
        mitigations: 'Faulty portable equipment quarantined by EBME clinical engineering team.',
        resolutionNotes: 'Panel insulation resistance returned to >500kOhm; full IPS alarm test passed.',
        unresolvedReason: 'Monitoring Circuit 4 overnight with data logger before final sign-off.',
      },
      {
        tradeMatch: 'Lifts & Escalators',
        priority: 'Urgent',
        defect: 'Patient Bed Lift #1 levelling 18mm low at Level 2 surgical ward landing.',
        engineerNotes: 'Magnetic floor levelling vane sensor loose on shaft bracket.',
        partsRequired: 'Shaft levelling magnetic reed switch and mounting clip.',
        mitigations: 'Ward porters routing beds via Clinical Lift #2 until re-levelled.',
        resolutionNotes: 'Secured magnetic vane, re-taught shaft floor heights, levelling within +/-2mm.',
        unresolvedReason: 'Awaiting calibrated shaft encoder kit from MedLift depot.',
      },
      {
        tradeMatch: 'Fire & Security',
        priority: 'Routine',
        defect: 'St Jude Outpatients corridor fire door hold-open magnet failing to latch securely.',
        engineerNotes: 'Keeper plate hinge loose and 24V coil drawing under-voltage due to loose terminal.',
        partsRequired: '24V DC electromagnetic fire door retainer (EN 1155 approved).',
        mitigations: 'Door kept closed manually; fire safety signage checked.',
        resolutionNotes: 'Fitted new EN 1155 retainer magnet and verified release on fire panel test.',
        unresolvedReason: 'Waiting for evening clinic close to drill and remount fire-rated keeper plate.',
      },
    ],
    jobTemplates: [
      {
        title: 'Prepare HTM 04-01 Water Safety Group monthly compliance pack',
        notes: 'Collate sentinel outlet temperatures, RO TVC results, and TMV3 pass/fail metrics.',
        priority: 'Urgent',
      },
      {
        title: 'Schedule annual Theatre 1 & 2 HEPA DOP integrity validation',
        notes: 'Agree Sunday theatre closure window with Clinical Director and book MedAir engineer.',
        priority: 'High',
      },
      {
        title: 'Inspect MRI chiller municipal water failover solenoid',
        notes: 'Confirm automated backup water pressure valve exercises cleanly without triggering false flow alarm.',
        priority: 'High',
      },
      {
        title: 'Review clinical generator 72-hour diesel fuel polishing lab report',
        notes: 'Verify microbial contamination test is negative and update fuel tank bund inspection log.',
        priority: 'Medium',
      },
      {
        title: 'Audit outpatient fire compartmentation stopping certificates',
        notes: 'Check IT cabling contractor fire-stopping sign-offs in St Jude Level 1 risers.',
        priority: 'Medium',
      },
    ],
  },
  {
    id: 'co-crestline-logistics',
    name: 'Crestline Logistics Parks',
    code: 'CRESTLINE-LP',
    industry: 'Industrial & Distribution Warehousing',
    notes: 'Automated regional fulfilment hubs, cold-chain bays, and HV substations.',
    codePrefix: 'CLP',
    buildings: [
      'Hub Alpha Distribution',
      'Cold-Chain Bay 2',
      'Automated Sortation Hall',
      'Gatehouse & HV Compound',
    ],
    clocLead: 'Gareth Turner',
    teamMembers: [
      {
        name: 'Gareth Turner',
        username: 'gareth.turner',
        role: 'company_admin',
        jobTitle: 'Regional Facilities Director',
      },
      {
        name: 'Priya Nair',
        username: 'priya.nair',
        role: 'standard',
        jobTitle: 'Industrial Maintenance Supervisor',
      },
      {
        name: 'Kieran Walsh',
        username: 'kieran.walsh',
        role: 'engineer',
        jobTitle: 'Refrigeration & Cold-Chain Engineer',
      },
      {
        name: 'Tessa Morgan',
        username: 'tessa.morgan',
        role: 'engineer',
        jobTitle: 'Automation & Electrical Engineer',
      },
    ],
    contractorPool: [
      {
        companyName: 'ArcticCore Industrial Refrigeration Ltd',
        tradeCategory: 'HVAC',
        primaryContactName: 'Declan Shaw',
        domain: 'arcticcore.co.uk',
        address: 'Unit 22, Magna Park Distribution Estate, Lutterworth LE17 4XR',
        slaLevel: 'Critical Cold-Chain - 2hr Emergency',
        notes: 'Ammonia/CO2 cold-store refrigeration packs, evaporator defrost controls, and F-Gas audits.',
      },
      {
        companyName: 'GridLine HV & Industrial Electrical',
        tradeCategory: 'Electrical',
        primaryContactName: 'Hannah Kowalczyk',
        domain: 'gridlinehv.co.uk',
        address: 'Plot 5, East Midlands Gateway, Derby DE74 2BB',
        slaLevel: 'Critical - 2hr HV/LV Substation Response',
        notes: '11kV transformer maintenance, forklift rapid-charger bays, and high-bay LED lighting.',
      },
      {
        companyName: 'DockMaster Doors & Levellers UK',
        tradeCategory: 'Building Fabric & Roofing',
        primaryContactName: 'Craig Bennett',
        domain: 'dockmasteruk.co.uk',
        address: '16 Logistics Way, Northampton NN4 7HT',
        slaLevel: 'Gold - 4hr Loading Bay Response',
        notes: 'Hydraulic dock levellers, rapid-roll freezer doors, scissor lifts, and PUWER inspections.',
      },
      {
        companyName: 'BlazeGuard ESFR Warehouse Fire Systems',
        tradeCategory: 'Fire & Security',
        primaryContactName: 'Simon Patel',
        domain: 'blazeguardesfr.co.uk',
        address: 'Unit 8, Daventry Rail Freight Terminal, NN6 7GX',
        slaLevel: 'Statutory - 4hr Sprinkler & VESDA Callout',
        notes: 'ESFR high-rack sprinkler pump houses, VESDA aspirating smoke detection, and perimeter CCTV.',
      },
      {
        companyName: 'SafeRoof Fall Arrest & Access Ltd',
        tradeCategory: 'Fall Protection & Access',
        primaryContactName: 'Laura Jenkins',
        domain: 'saferoofaccess.co.uk',
        address: '31 Severn Industrial Park, Bristol BS11 8ES',
        slaLevel: 'Silver - 48hr Remedial Response',
        notes: 'BS EN 795 mansafe latchways, cat ladders, skylight edge protection, and roof drainage.',
      },
    ],
    assetPool: [
      {
        shortCode: 'COLD-PK1',
        description: 'Transcritical CO2 Cold-Store Refrigeration Pack #1 (-22C)',
        location: 'Cold-Chain Plantroom East',
        assetSystem: 'Chillers & Cooling',
        sfg20Tier: 'Statutory',
        sfg20Code: 'ACON',
        bsriaRisk: 'Critical',
        ppmFrequency: 'Monthly',
        permitRequired: 'Refrigeration Gas Safety Permit',
        estimatedHours: 4,
        tradeMatch: 'HVAC',
        maintenanceNotes: 'Check CO2 gas leak detectors, high-pressure relief valve dates, and defrost heater amps.',
      },
      {
        shortCode: 'HV-TX01',
        description: '11kV / 400V 1600kVA Cast-Resin HV Substation Transformer #1',
        location: 'Gatehouse & HV Compound',
        assetSystem: 'Electrical & Distribution',
        sfg20Tier: 'Statutory',
        sfg20Code: 'ELEC',
        bsriaRisk: 'Critical',
        ppmFrequency: 'Annual',
        permitRequired: 'HV Authorised Person Permit',
        estimatedHours: 6,
        tradeMatch: 'Electrical',
        maintenanceNotes: 'Partial discharge ultrasound scan, winding temperature alarm test, and earthing resistance check.',
      },
      {
        shortCode: 'DOCK-B12',
        description: 'Hydraulic Dock Levellers & Sectional Doors Bays 1-12',
        location: 'Hub Alpha South Loading Apron',
        assetSystem: 'Building Fabric & Estates',
        sfg20Tier: 'Statutory',
        sfg20Code: 'BFAB',
        bsriaRisk: 'High',
        ppmFrequency: 'Quarterly',
        permitRequired: 'Traffic Yard Isolation Permit',
        estimatedHours: 5,
        tradeMatch: 'Building Fabric & Roofing',
        maintenanceNotes: 'PUWER & LOLER check on hydraulic rams, lip hinge pins, safety wheel-lock interlocks.',
      },
      {
        shortCode: 'RAP-FZ2',
        description: 'Heated High-Speed Insulated Freezer Rapid-Roll Door #2',
        location: 'Cold-Chain Bay 2 Airlock',
        assetSystem: 'Building Fabric & Estates',
        sfg20Tier: 'Mandatory',
        sfg20Code: 'BFAB',
        bsriaRisk: 'High',
        ppmFrequency: 'Quarterly',
        permitRequired: 'Forklift Exclusion Zone',
        estimatedHours: 2.5,
        tradeMatch: 'Building Fabric & Roofing',
        maintenanceNotes: 'Verify heated threshold trace tape, radar activation sensors, and soft bottom edge safety.',
      },
      {
        shortCode: 'ESFR-P1',
        description: 'Twin Diesel ESFR High-Rack Sprinkler Pump House & 450m3 Tank',
        location: 'Hub Alpha North Pump Compound',
        assetSystem: 'Life Safety & Compliance',
        sfg20Tier: 'Statutory',
        sfg20Code: 'FIRE',
        bsriaRisk: 'Critical',
        ppmFrequency: 'Monthly',
        permitRequired: 'Fire Impairment Notification',
        estimatedHours: 3,
        tradeMatch: 'Fire & Security',
        maintenanceNotes: 'Run both diesel engines for 30 mins, verify flow-meter curve, and check tank frost heaters.',
      },
      {
        shortCode: 'VESDA-01',
        description: 'VESDA Aspirating Early-Warning Smoke Detection Network (6 Zones)',
        location: 'Automated Sortation Hall High-Bay',
        assetSystem: 'Life Safety & Compliance',
        sfg20Tier: 'Statutory',
        sfg20Code: 'FIRE',
        bsriaRisk: 'Critical',
        ppmFrequency: 'Quarterly',
        permitRequired: 'MEWP High-Level Access Permit',
        estimatedHours: 4,
        tradeMatch: 'Fire & Security',
        maintenanceNotes: 'Verify capillary pipe airflow percentages, replace aspirator dust filters, smoke-wire test.',
      },
      {
        shortCode: 'MHE-CHG',
        description: 'Lithium-Ion Forklift Rapid Charging Bay Distribution Board (24 Bays)',
        location: 'Hub Alpha MHE Charging Zone',
        assetSystem: 'Electrical & Distribution',
        sfg20Tier: 'Mandatory',
        sfg20Code: 'ELEC',
        bsriaRisk: 'High',
        ppmFrequency: 'Semi-Annual',
        permitRequired: 'Electrical Isolation',
        estimatedHours: 3.5,
        tradeMatch: 'Electrical',
        maintenanceNotes: 'Thermal scan charging connectors, test emergency mushroom-stop shunt trip and extract fan.',
      },
      {
        shortCode: 'ROOF-FA1',
        description: 'Warehouse Roof Mansafe Latchway Cable System (640m Span)',
        location: 'Hub Alpha & Sortation Hall Roofs',
        assetSystem: 'Roof Safety & Fall Arrest',
        sfg20Tier: 'Statutory',
        sfg20Code: 'ACCE',
        bsriaRisk: 'High',
        ppmFrequency: 'Annual',
        permitRequired: 'Roof Permit (WAH)',
        estimatedHours: 5,
        tradeMatch: 'Fall Protection & Access',
        maintenanceNotes: 'BS EN 795 annual swage tension test, intermediate bracket pull test, and energy absorber check.',
      },
      {
        shortCode: 'DEST-01',
        description: 'High-Bay Gas Radiant & Destratification Fan Heating Network',
        location: 'Automated Sortation Hall Ceiling',
        assetSystem: 'Heating & Boilers',
        sfg20Tier: 'Mandatory',
        sfg20Code: 'HEAT',
        bsriaRisk: 'Medium',
        ppmFrequency: 'Annual',
        permitRequired: 'MEWP High-Level Access Permit',
        estimatedHours: 4,
        tradeMatch: 'HVAC',
        maintenanceNotes: 'Gas Safe radiant plaque service, verify CO sensors and frost-protection BMS staging.',
      },
      {
        shortCode: 'GATE-01',
        description: 'ANPR Heavy-Goods Vehicle Entry Barriers & Weighbridge Interlock',
        location: 'Gatehouse Main Security Entry',
        assetSystem: 'Security & Access Control',
        sfg20Tier: 'Mandatory',
        sfg20Code: 'SECU',
        bsriaRisk: 'Medium',
        ppmFrequency: 'Quarterly',
        permitRequired: 'Traffic Yard Isolation Permit',
        estimatedHours: 2.5,
        tradeMatch: 'Fire & Security',
        maintenanceNotes: 'Test induction ground loops, photocell crush protection, and hydraulic barrier spring tension.',
      },
      {
        shortCode: 'SOLR-PV',
        description: '1.2MWp Rooftop Solar PV Inverter Bank & G99 Export Relay',
        location: 'Gatehouse & HV Compound Inverter Wall',
        assetSystem: 'Electrical & Distribution',
        sfg20Tier: 'Mandatory',
        sfg20Code: 'ELEC',
        bsriaRisk: 'High',
        ppmFrequency: 'Semi-Annual',
        permitRequired: 'Electrical Isolation',
        estimatedHours: 4,
        tradeMatch: 'Electrical',
        maintenanceNotes: 'Verify DC isolator thermal profile, clean inverter heatsink fans, check G99 loss-of-mains trip.',
      },
      {
        shortCode: 'EVAP-C2',
        description: 'Cold-Chain Bay 2 Ceiling Evaporator Coils & Condensate Trace Heating',
        location: 'Cold-Chain Bay 2 Chamber',
        assetSystem: 'Chillers & Cooling',
        sfg20Tier: 'Mandatory',
        sfg20Code: 'ACON',
        bsriaRisk: 'High',
        ppmFrequency: 'Quarterly',
        permitRequired: 'Cold-Store PPE & MEWP Permit',
        estimatedHours: 3.5,
        tradeMatch: 'HVAC',
        maintenanceNotes: 'Inspect ice build-up on fins, test heated drain lines, verify evaporator fan overload relays.',
      },
      {
        shortCode: 'CCTV-YD',
        description: 'Perimeter Thermal CCTV Mast Array & Yard Floodlight Columns',
        location: 'External HGV Apron Perimeter',
        assetSystem: 'Security & Access Control',
        sfg20Tier: 'Discretionary',
        sfg20Code: 'SECU',
        bsriaRisk: 'Low',
        ppmFrequency: 'Semi-Annual',
        permitRequired: 'Working at Height',
        estimatedHours: 3,
        tradeMatch: 'Fire & Security',
        maintenanceNotes: 'Clean camera domes, verify 30-day NVR retention health, and test dusk-to-dawn photocells.',
      },
    ],
    calloutTemplates: [
      {
        tradeMatch: 'HVAC',
        priority: 'Emergency',
        defect: 'Cold-Chain Bay 2 chamber temperature drifted up to -16.8C (alarm threshold -18.0C).',
        engineerNotes: 'Evaporator #2 defrost heater contactor welded open causing heavy coil icing.',
        partsRequired: '3-pole 32A defrost contactor and replacement coil termination sensor.',
        mitigations: 'Manual hot-gas defrost cycle initiated; inbound pallet doors restricted to rapid-cycle only.',
        resolutionNotes: 'Replaced defrost contactor, cleared ice build-up, chamber back at -22.1C steady state.',
        unresolvedReason: 'Temporary bypass keeping chamber at -20.5C; new sensor arriving 07:00 tomorrow.',
      },
      {
        tradeMatch: 'Building Fabric & Roofing',
        priority: 'Urgent',
        defect: 'Loading Bay 7 hydraulic dock leveller lip failing to extend fully onto HGV trailer bed.',
        engineerNotes: 'Hydraulic lift cylinder bypass seal leaking internally; low fluid level in power pack.',
        partsRequired: 'Dock leveller lip cylinder seal kit and 20L ISO VG32 hydraulic oil.',
        mitigations: 'Bay 7 locked out with red-cone exclusion; HGV slots reallocated to Bays 8 & 9.',
        resolutionNotes: 'Rebuilt lip cylinder seals, bled hydraulic circuit, load-tested to 6,000kg SWL.',
        unresolvedReason: 'Cylinder removed to workshop for honing; bay remaining locked out until Thursday.',
      },
      {
        tradeMatch: 'Fire & Security',
        priority: 'Urgent',
        defect: 'VESDA Zone 3 high-bay aspirating unit displaying low-airflow fault on main fire panel.',
        engineerNotes: 'Sampling pipe end-cap dislodged near racking aisle C after high-reach forklift bump.',
        partsRequired: '25mm ABS red fire-rated sampling pipe elbow and calibrated end-cap.',
        mitigations: 'Adjacent VESDA Zone 2 & 4 sensitivity temporarily boosted; aisle fire watch active.',
        resolutionNotes: 'Reconnected sampling pipe via scissor lift, confirmed 100% airflow balance and cleared fault.',
        unresolvedReason: 'Scissor lift booked for night-shift aisle closure to refit high-level bracket.',
      },
      {
        tradeMatch: 'Electrical',
        priority: 'Routine',
        defect: 'MHE Charging Bays 19-22 lost power following afternoon rapid-charge surge.',
        engineerNotes: '100A MCCB tripped on thermal overload; loose neutral lug found on sub-board busbar.',
        partsRequired: '100A 3-pole MCCB and torque-verified terminal kit.',
        mitigations: 'Reach trucks rotating across Bays 1-18 with staggered shift charging schedule.',
        resolutionNotes: 'Replaced MCCB, re-terminated busbar lugs, verified thermal image below 34C under load.',
        unresolvedReason: 'Sub-board isolated safely pending delivery of replacement 100A MCCB.',
      },
      {
        tradeMatch: 'Fall Protection & Access',
        priority: 'Routine',
        defect: 'Roof access hatch gas strut leaking oil making roof entry heavy for contractors.',
        engineerNotes: 'Left-hand 450N gas spring lost pressure; safety stay latch still operational.',
        partsRequired: 'Matched pair of stainless steel 450N roof hatch gas struts.',
        mitigations: 'Two-person roof access control implemented until new struts fitted.',
        resolutionNotes: 'Installed matched pair of stainless gas struts and lubricated hatch perimeter seal.',
        unresolvedReason: 'Matched stainless struts on 48-hour courier from supplier.',
      },
    ],
    jobTemplates: [
      {
        title: 'Audit Cold-Chain Bay 2 F-Gas & CO2 leak detector calibration logs',
        notes: 'Confirm quarterly bump-test certificates are signed and saved before BRCGS warehouse audit.',
        priority: 'Urgent',
      },
      {
        title: 'Schedule Q4 PUWER inspection across all 12 Hub Alpha dock levellers',
        notes: 'Book 2 bays out-of-service per morning with Transport Manager to avoid HGV turnaround delays.',
        priority: 'High',
      },
      {
        title: 'Review 1.2MWp rooftop solar PV yield vs HV substation import meter',
        notes: 'Verify inverter #4 string output after recent G99 relay check.',
        priority: 'Medium',
      },
      {
        title: 'Walk external HGV yard perimeter ahead of winter gritting contract',
        notes: 'Check gulley interceptor silt levels, floodlight aiming, and salt bin stocks.',
        priority: 'Low',
      },
      {
        title: 'Confirm ESFR sprinkler tank trace heating readiness before frost',
        notes: 'Verify immersion heaters and lagged riser valves trigger correctly below 4C.',
        priority: 'High',
      },
    ],
  },
];

// ---- Randomization Utilities ----
function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function formatDateYMD(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function shiftDays(daysFromToday: number): string {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + daysFromToday);
  return formatDateYMD(d);
}

function shiftHoursIso(hoursAgo: number): string {
  const d = new Date(Date.now() - hoursAgo * 3600 * 1000);
  return d.toISOString();
}

function randomPhone(isMobile: boolean): string {
  if (isMobile) {
    return `07${randInt(700, 999)} ${randInt(100, 999)} ${randInt(100, 999)}`;
  }
  const area = pickRandom(['020 7946', '0121 496', '0161 496', '0117 496', '0113 496']);
  return `${area} ${randInt(1000, 9999)}`;
}

function scoreForBsriaRisk(risk: BSRIARisk): number {
  switch (risk) {
    case 'Critical':
      return randInt(20, 25);
    case 'High':
      return randInt(14, 19);
    case 'Medium':
      return randInt(7, 13);
    case 'Low':
    default:
      return randInt(2, 6);
  }
}

function buildRandomizedCompanyDataset(
  bp: DemoCompanyBlueprint,
  currentUser: User,
  createdByIdentity: string
): {
  contractors: ContractorSupplier[];
  assets: AssetItem[];
  callouts: CalloutRecord[];
  personalJobs: PersonalJob[];
  teamMembers: ManagedTeamMember[];
  changeLogs: SessionChangeLogEntry[];
} {
  const nowIso = new Date().toISOString();
  const runToken = Math.random().toString(36).slice(2, 6);

  // 1. Contractors (5 domain-authentic specialists with randomized refs & expiry dates)
  const contractors: ContractorSupplier[] = bp.contractorPool.map((tpl, idx) => {
    const id = `CON-${bp.codePrefix}-${String(idx + 1).padStart(3, '0')}`;
    const firstName = tpl.primaryContactName.split(' ')[0].toLowerCase();
    return {
      id,
      companyName: tpl.companyName,
      tradeCategory: tpl.tradeCategory,
      accountNumber: `${bp.codePrefix}-${randInt(1000, 9999)}`,
      status: 'Active',
      primaryContactName: tpl.primaryContactName,
      email: `${firstName}@${tpl.domain}`,
      officePhone: randomPhone(false),
      emergencyPhone: randomPhone(true),
      address: tpl.address,
      slaLevel: tpl.slaLevel,
      insuranceExpiry: shiftDays(randInt(110, 390)),
      contractRenewalDate: shiftDays(randInt(160, 520)),
      notes: tpl.notes,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  });

  // 2. Randomized Assets (10-12 drawn & shuffled from blueprint pool)
  const assetCount = Math.min(bp.assetPool.length, randInt(10, 12));
  const selectedAssets = shuffleArray(bp.assetPool).slice(0, assetCount);

  const assets: AssetItem[] = selectedAssets.map((tpl, idx) => {
    const matchedContractor =
      contractors.find((c) => c.tradeCategory === tpl.tradeMatch) || pickRandom(contractors);

    // Mix of Overdue (~20%), Due Soon within 30 days (~30%), and Scheduled Upcoming (~50%)
    let dueOffsetDays: number;
    if (idx < 2) {
      dueOffsetDays = -randInt(4, 26); // Overdue
    } else if (idx < 5) {
      dueOffsetDays = randInt(3, 27); // Due within 30 days
    } else {
      dueOffsetDays = randInt(35, 165); // Scheduled upcoming
    }

    const lastCompletedOffset = -(randInt(45, 190));
    const assetStatus: AssetStatus =
      idx === 1 && Math.random() < 0.45 ? 'Under Repair' : 'Active';

    const assetCode = `${bp.codePrefix}-${tpl.shortCode}-${String(randInt(10, 99))}`;
    const id = `AST-${bp.codePrefix}-${String(idx + 1).padStart(3, '0')}-${runToken}`;
    const building = bp.buildings[idx % bp.buildings.length];
    const lastCompletedDate = shiftDays(lastCompletedOffset);

    const maintenanceLogs: MaintenanceLogEntry[] = [
      {
        id: `LOG-${bp.codePrefix}-${idx + 1}-${runToken}`,
        completedDate: lastCompletedDate,
        notes: `Routine ${tpl.ppmFrequency} SFG20 (${tpl.sfg20Code}) inspection completed with no critical defects.`,
        performedBy: matchedContractor.companyName,
        workOrderNumber: `WO-${bp.codePrefix}-${randInt(4100, 9899)}`,
        conditionFound: 'Satisfactory',
        createdAt: nowIso,
      },
    ];

    return {
      id,
      assetCode,
      assetDescription: tpl.description,
      building,
      location: tpl.location,
      assetSystem: tpl.assetSystem,
      assetStatus,
      assetGroup: 'Physical Asset',
      isVirtualParent: false,
      assetQuantity: randInt(1, tpl.sfg20Tier === 'Discretionary' ? 6 : 2),
      sfg20Tier: tpl.sfg20Tier,
      sfg20Code: tpl.sfg20Code,
      bsriaRisk: tpl.bsriaRisk,
      bsriaScore: scoreForBsriaRisk(tpl.bsriaRisk),
      ppmFrequency: tpl.ppmFrequency,
      lastCompletedDate,
      nextDueDate: shiftDays(dueOffsetDays),
      assignedTo: matchedContractor.companyName,
      permitRequired: tpl.permitRequired,
      estimatedHours: tpl.estimatedHours,
      maintenanceNotes: tpl.maintenanceNotes,
      clocOwner: bp.clocLead,
      maintenanceLogs,
      updatedAt: nowIso,
    };
  });

  // Append 425 extra multi-building, multi-location assets for every non-JAM demo company
  const extraAssets = generateExtraAssetsForCompany({
    companyId: bp.id,
    companyName: bp.name,
    companyCode: bp.code,
    contractors,
    count: EXTRA_ASSETS_PER_COMPANY,
  });
  assets.push(...extraAssets);

  // 3. Randomized Reactive Callouts (4 per company: active, ongoing, ongoing/active, closed)
  const chosenCallouts = shuffleArray(bp.calloutTemplates).slice(0, 4);
  const statusPattern: CalloutStatus[] = ['active', 'ongoing', 'closed', pickRandom(['active', 'ongoing', 'closed'])];
  const engineerNames = ['M. Thompson', 'R. Singh', 'J. O’Connor', 'A. Davies', 'K. Walsh', 'T. Evans'];

  const callouts: CalloutRecord[] = chosenCallouts.map((tpl, idx) => {
    const status = statusPattern[idx];
    const matchedContractor =
      contractors.find((c) => c.tradeCategory === tpl.tradeMatch) || pickRandom(contractors);
    const physicalCompanyAssets = assets.filter((a) => !a.isVirtualParent);
    const assetPool = physicalCompanyAssets.length > 0 ? physicalCompanyAssets : assets;
    const matchedAsset =
      assetPool.find((a) => a.assignedTo === matchedContractor.companyName) ||
      assetPool[idx % assetPool.length];

    const hoursAgo = randInt(8, 220);
    const calloutDateTime = shiftHoursIso(hoursAgo);
    const contractorAttended = status !== 'active' || Math.random() < 0.4;
    const isResolved = status === 'closed';
    const refNum = `CAL-${bp.codePrefix}-${new Date().getFullYear()}-${String(randInt(100, 999))}`;
    const id = `CAL-${bp.codePrefix}-${idx + 1}-${runToken}`;

    return {
      id,
      referenceNumber: refNum,
      calloutDateTime,
      contractorId: matchedContractor.id,
      contractorName: matchedContractor.companyName,
      contractorPhone: matchedContractor.emergencyPhone || matchedContractor.officePhone,
      tradeCategory: matchedContractor.tradeCategory,
      assetId: matchedAsset.id,
      assetCode: matchedAsset.assetCode,
      assetDescription: matchedAsset.assetDescription,
      building: matchedAsset.building,
      location: matchedAsset.location,
      assetSystem: matchedAsset.assetSystem,
      defectDescription: tpl.defect,
      priority: tpl.priority,
      contractorAttended,
      attendedDateTime: contractorAttended ? shiftHoursIso(Math.max(2, hoursAgo - randInt(1, 4))) : undefined,
      attendingEngineerName: contractorAttended ? pickRandom(engineerNames) : undefined,
      engineerNotes: contractorAttended ? tpl.engineerNotes : undefined,
      isResolved,
      status,
      unresolvedReason: status === 'ongoing' ? tpl.unresolvedReason : undefined,
      partsRequired: status === 'ongoing' ? tpl.partsRequired : undefined,
      temporaryMitigations: status !== 'closed' ? tpl.mitigations : undefined,
      nextScheduledVisit: status === 'ongoing' ? shiftDays(randInt(1, 5)) : undefined,
      resolvedDateTime: isResolved ? shiftHoursIso(Math.max(1, hoursAgo - randInt(4, 18))) : undefined,
      resolutionNotes: isResolved ? tpl.resolutionNotes : undefined,
      signedOffBy: isResolved ? bp.clocLead : undefined,
      loggedBy: createdByIdentity,
      updatedAt: nowIso,
      updatedBy: createdByIdentity,
      orgId: bp.id,
    };
  });

  // 4. Private My Jobs (4 per company, 1 per workflow stage, owned strictly by currentUser.uid)
  const ownerName = (currentUser.displayName || currentUser.email || createdByIdentity || 'Super Admin').slice(0, 128);
  const chosenJobs = shuffleArray(bp.jobTemplates).slice(0, 4);
  const stages: PersonalJobStage[] = ['aware', 'started', 'ongoing', 'completed'];

  const personalJobs: PersonalJob[] = chosenJobs.map((tpl, idx) => {
    const stage = stages[idx];
    const linkedAsset = assets[idx % assets.length];
    const createdIso = shiftHoursIso(randInt(12, 160));
    const dueOffset = stage === 'completed' ? -randInt(1, 6) : randInt(2, 24);

    return {
      id: `job-${bp.codePrefix.toLowerCase()}-${idx + 1}-${runToken}`,
      ownerUid: currentUser.uid,
      ownerName,
      companyId: bp.id,
      title: tpl.title,
      stage,
      priority: tpl.priority,
      dueDate: shiftDays(dueOffset),
      notes: tpl.notes,
      linkedAssetId: linkedAsset.id,
      linkedAssetCode: linkedAsset.assetCode,
      linkedBuilding: linkedAsset.building,
      createdAt: createdIso,
      updatedAt: nowIso,
      completedAt: stage === 'completed' ? nowIso : undefined,
    };
  });

  // 5. Company Team Members (1 Company Admin + 1 Standard User per company)
  const teamMembers: ManagedTeamMember[] = bp.teamMembers.map((m) => ({
    id: teamMemberDocIdFromUsername(m.username),
    username: m.username,
    name: m.name,
    role: m.role,
    companyId: bp.id,
    status: 'active',
    jobTitle: m.jobTitle,
    hasPinConfigured: false,
    createdAt: nowIso,
    createdBy: createdByIdentity,
    updatedAt: nowIso,
  }));

  // 6. Initial Change Log entry for the company workspace
  const changeLogs: SessionChangeLogEntry[] = [
    {
      id: `CHG-${bp.codePrefix}-INIT-${runToken}`,
      timestamp: new Date().toLocaleString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }),
      isoTimestamp: nowIso,
      userName: createdByIdentity,
      action: 'create',
      title: `Workspace Initialised: ${bp.name}`,
      details: `Populated ${assets.length} randomized assets, ${contractors.length} contractors, ${callouts.length} callouts, ${personalJobs.length} My Jobs, and ${teamMembers.length} company users.`,
      count: assets.length,
      orgId: bp.id,
    },
  ];

  const normalizedAssets = normalizeAssetsPpmList(assets, new Date(), createdByIdentity).assets;
  const normalizedCallouts = normalizeCalloutsList(callouts, new Date(), createdByIdentity).callouts;
  const normalizedPersonalJobs = normalizePersonalJobsList(personalJobs, new Date()).jobs;

  return {
    contractors,
    assets: normalizedAssets,
    callouts: normalizedCallouts,
    personalJobs: normalizedPersonalJobs,
    teamMembers,
    changeLogs,
  };
}

export function hasAutoSeededThreeDemoCompanies(): boolean {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(DEMO_COMPANIES_SEEDED_KEY) === 'true';
  } catch {
    return false;
  }
}

export function markAutoSeededThreeDemoCompanies(): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(DEMO_COMPANIES_SEEDED_KEY, 'true');
    }
  } catch {
    // ignore storage errors
  }
}

export interface SeedDemoCompaniesResult {
  createdCount: number;
  refreshedCount: number;
  skippedCount: number;
  companies: CompanyRecord[];
}

/**
 * Idempotently creates 3 isolated multi-tenant demo companies in Firestore with randomized
 * assets, PPM schedules, contractors, reactive callouts, private My Jobs, and team users.
 *
 * - When `forceRegenerate` is false (default auto-seed on Super Admin sign-in), any company
 *   that already exists in Firestore is skipped cleanly without overwriting user edits.
 * - When `forceRegenerate` is true (triggered manually from the Companies tab), each of the
 *   3 companies gets a fresh randomized set of assets, contractors, callouts, and My Jobs.
 */
export async function seedThreeDemoCompanies(params: {
  currentUser: User;
  createdByIdentity: string;
  forceRegenerate?: boolean;
}): Promise<SeedDemoCompaniesResult> {
  const { currentUser, createdByIdentity, forceRegenerate = false } = params;
  const nowIso = new Date().toISOString();

  let createdCount = 0;
  let refreshedCount = 0;
  let skippedCount = 0;
  const seededCompanies: CompanyRecord[] = [];

  for (const bp of DEMO_COMPANY_BLUEPRINTS) {
    const companyRef = doc(db, COMPANIES_PATH, bp.id);
    const existingSnap = await getDoc(companyRef);
    const alreadyExists = existingSnap.exists();

    if (alreadyExists && !forceRegenerate) {
      skippedCount += 1;
      seededCompanies.push(existingSnap.data() as CompanyRecord);
      continue;
    }

    // Create company metadata & private Company Code lookup if not yet created
    let companyRecord: CompanyRecord;
    if (!alreadyExists) {
      // Ensure code lookup does not collide with an unrelated company
      const codeRef = doc(db, COMPANY_CODES_PATH, bp.code);
      const existingCodeSnap = await getDoc(codeRef);
      const effectiveCode =
        existingCodeSnap.exists() && existingCodeSnap.data()?.companyId !== bp.id
          ? `${bp.code}-${Math.floor(10 + Math.random() * 89)}`
          : bp.code;

      companyRecord = {
        id: bp.id,
        name: bp.name,
        code: effectiveCode,
        status: 'active',
        industry: bp.industry,
        notes: bp.notes,
        createdAt: nowIso,
        createdBy: createdByIdentity.slice(0, 128),
        updatedAt: nowIso,
      };

      const batch = writeBatch(db);
      batch.set(companyRef, companyRecord);
      batch.set(doc(db, COMPANY_CODES_PATH, effectiveCode), {
        code: effectiveCode,
        companyId: bp.id,
        companyName: bp.name,
        status: 'active',
        updatedAt: nowIso,
      });
      await batch.commit();
      createdCount += 1;
    } else {
      companyRecord = existingSnap.data() as CompanyRecord;
      refreshedCount += 1;

      // Clear previous randomized operational collections before seeding fresh ones
      await Promise.all([
        purgeCollectionFromCloud('assets', bp.id),
        purgeCollectionFromCloud('ppm_schedules', bp.id),
        purgeCollectionFromCloud('contractors', bp.id),
        purgeCollectionFromCloud('callouts', bp.id),
        purgeCollectionFromCloud('changelog', bp.id),
      ]);
    }

    seededCompanies.push(companyRecord);

    // Build randomized domain-authentic dataset & enrich with full-year working operations
    const baseDataset = buildRandomizedCompanyDataset(bp, currentUser, createdByIdentity);
    const enriched = buildWorkingYearEnrichmentForCompany({
      company: companyRecord,
      existingUsers: baseDataset.teamMembers,
      existingContractors: baseDataset.contractors,
      existingAssets: baseDataset.assets,
      existingCallouts: baseDataset.callouts,
      existingReactiveJobs: [],
      existingPpmRegimes: [],
      existingPurchaseOrders: [],
      existingCostCodes: [],
      existingDocuments: [],
      existingChangeLogs: baseDataset.changeLogs,
    });

    const ppmSchedules = extractPpmScheduleItems(enriched.assets).map((item) => ({
      ...item,
      orgId: bp.id,
    }));

    // Write operational subcollections in parallel
    await Promise.all([
      seedAssetsToCloud(enriched.assets, createdByIdentity, bp.id),
      seedPpmSchedulesToCloud(ppmSchedules, bp.id),
      seedContractorsToCloud(enriched.contractors, createdByIdentity, bp.id),
      seedCalloutsToCloud(enriched.callouts, createdByIdentity, bp.id),
      seedReactiveJobsBatchToCloud(bp.id, enriched.reactiveJobs),
      seedChangeLogsToCloud(enriched.changeLogs, bp.id),
      replacePersonalJobsInCloud(baseDataset.personalJobs, currentUser.uid, bp.id),
      Promise.all(
        enriched.ppmRegimes.map((reg) =>
          upsertCompanyPpmRegime(reg, { companyId: bp.id }).catch(() => {})
        )
      ),
      Promise.all(
        enriched.costCodes.map((cc) =>
          upsertCompanyCostCode(cc, { companyId: bp.id }).catch(() => {})
        )
      ),
      Promise.all(
        enriched.purchaseOrders.map((po) =>
          upsertCompanyPurchaseOrder(po, { companyId: bp.id }).catch(() => {})
        )
      ),
      Promise.all(
        enriched.documents.map((d) => saveComplianceDocumentToCloud(d, bp.id).catch(() => {}))
      ),
    ]);

    // Seed team members without overwriting existing accounts (preserves createdAt & configured PINs)
    const existingMembers = alreadyExists
      ? await fetchTeamMembersFromCloud(bp.id).catch(() => [])
      : [];
    const existingMemberIds = new Set(existingMembers.map((m) => m.id));
    const missingMembers = enriched.users.filter((m) => !existingMemberIds.has(m.id));
    if (missingMembers.length > 0) {
      await seedTeamMembersToCloud(missingMembers, bp.id);
    }

    // Prime scoped localStorage caches so switching to any of these companies renders immediately
    clearPurgedSentinel(bp.id);
    setTeamMembersRosterCleared(false, bp.id);
    saveAssetsToStorage(enriched.assets, bp.id);
    saveContractorsToStorage(enriched.contractors, bp.id);
    saveCalloutsToStorage(enriched.callouts, bp.id);
    saveLocalReactiveJobs(bp.id, enriched.reactiveJobs);
    saveLocalPpmRegimes(enriched.ppmRegimes, bp.id);
    saveLocalCostCodes(enriched.costCodes, bp.id);
    saveLocalPurchaseOrders(enriched.purchaseOrders, bp.id);
    saveLocalComplianceDocuments(enriched.documents, bp.id);
    savePersonalJobsForUser(currentUser.uid, baseDataset.personalJobs, bp.id);
    markPersonalJobExamplesSeeded(currentUser.uid, bp.id);
    saveSessionChanges(enriched.changeLogs, bp.id);
  }

  markAutoSeededThreeDemoCompanies();

  return {
    createdCount,
    refreshedCount,
    skippedCount,
    companies: seededCompanies,
  };
}

const RANDOM_FIRST_NAMES = [
  'Oliver', 'Amelia', 'George', 'Isla', 'Noah', 'Freya', 'Arthur', 'Maya',
  'Leo', 'Grace', 'Theo', 'Sienna', 'Jack', 'Evie', 'Callum', 'Zara',
  'Ethan', 'Chloe', 'Lucas', 'Ruby', 'Daniel', 'Imogen', 'Sam', 'Nadia',
  'Nathan', 'Ellie', 'Toby', 'Tessa', 'Kieran', 'Rory',
];

const RANDOM_LAST_NAMES = [
  'Bennett', 'Dawson', 'Fletcher', 'Grant', 'Hayes', 'Kerr', 'Lawson', 'Marsh',
  'Norton', 'Palmer', 'Quinn', 'Reid', 'Sutton', 'Thorne', 'Vaughan', 'Walsh',
  'Barker', 'Clarke', 'Ellis', 'Frost', 'Griffin', 'Houghton', 'Lowe', 'Pearson',
  'shaw', 'Spencer', 'Ward', 'Yates',
].map((n) => n.charAt(0).toUpperCase() + n.slice(1));

const RANDOM_JOB_TITLES = [
  'Facilities Coordinator',
  'Estates Maintenance Technician',
  'Site Compliance Officer',
  'Building Services Engineer',
  'Operations Support Officer',
  'PPM Scheduling Assistant',
];

function generateUniqueRandomPerson(takenUsernames: Set<string>): {
  name: string;
  username: string;
  jobTitle: string;
} {
  for (let attempt = 0; attempt < 40; attempt++) {
    const first = pickRandom(RANDOM_FIRST_NAMES);
    const last = pickRandom(RANDOM_LAST_NAMES);
    const fullName = `${first} ${last}`;
    const username = formatTeamUsernameFromName(fullName);
    if (username && !takenUsernames.has(username)) {
      takenUsernames.add(username);
      return {
        name: fullName,
        username,
        jobTitle: pickRandom(RANDOM_JOB_TITLES),
      };
    }
  }
  const suffix = randInt(10, 99);
  const fallbackName = `Alex Mercer ${suffix}`;
  const fallbackHandle = formatTeamUsernameFromName(fallbackName);
  takenUsernames.add(fallbackHandle);
  return {
    name: fallbackName,
    username: fallbackHandle,
    jobTitle: 'Facilities Coordinator',
  };
}

export function hasAutoProvisionedPinUsers(): boolean {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(PIN_USERS_SEEDED_KEY) === 'true';
  } catch {
    return false;
  }
}

export function markAutoProvisionedPinUsers(): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(PIN_USERS_SEEDED_KEY, 'true');
    }
  } catch {
    // ignore storage errors
  }
}

export interface ProvisionedCompanyPinUser {
  companyId: string;
  companyName: string;
  companyCode: string;
  member: ManagedTeamMember;
  pin: string;
  newlyCreated: boolean;
}

export interface ProvisionPinUsersResult {
  createdCount: number;
  existingCount: number;
  users: ProvisionedCompanyPinUser[];
}

/**
 * Ensures EVERY active company in Firestore (Primary default company + the 3 sample
 * companies + any custom companies created by the Super Admin) has a random-named
 * Standard User with Firebase Auth PIN `123456` and an active `/user_memberships/{uid}`
 * binding so they can sign in immediately via Company Code + User + PIN 123456.
 */
export async function ensureRandomPinUserForEveryCompany(params?: {
  companies?: CompanyRecord[];
  forceCreateNew?: boolean;
}): Promise<ProvisionPinUsersResult> {
  const forceCreateNew = params?.forceCreateNew ?? false;

  // Fetch authoritative company list from Firestore so no company is missed
  const companyMap = new Map<string, CompanyRecord>();
  if (params?.companies) {
    for (const c of params.companies) {
      if (c && c.id) companyMap.set(c.id, c);
    }
  }

  try {
    const snap = await getDocs(collection(db, COMPANIES_PATH));
    snap.forEach((docSnap) => {
      const data = docSnap.data() as CompanyRecord;
      if (data && data.id) {
        companyMap.set(data.id, data);
      }
    });
  } catch (err) {
    console.warn('Could not read companies collection while provisioning PIN users:', err);
  }

  // Always guarantee the default primary company is included
  if (!companyMap.has(DEFAULT_COMPANY_ID)) {
    const now = new Date().toISOString();
    companyMap.set(DEFAULT_COMPANY_ID, {
      id: DEFAULT_COMPANY_ID,
      name: DEFAULT_COMPANY_NAME,
      code: DEFAULT_COMPANY_CODE,
      status: 'active',
      createdAt: now,
      updatedAt: now,
    });
  }

  const targetCompanies = Array.from(companyMap.values()).filter((c) => c.status !== 'suspended');
  const results: ProvisionedCompanyPinUser[] = [];
  let createdCount = 0;
  let existingCount = 0;

  for (const company of targetCompanies) {
    const existingMembers = await fetchTeamMembersFromCloud(company.id).catch(() => []);

    // Preserve baseline default team members if default company roster hasn't been written yet
    if (company.id === DEFAULT_COMPANY_ID && existingMembers.length === 0) {
      const defaults = DEFAULT_MANAGED_TEAM_MEMBERS.map((m) => ({
        ...m,
        companyId: DEFAULT_COMPANY_ID,
      }));
      await seedTeamMembersToCloud(defaults, DEFAULT_COMPANY_ID).catch(() => {});
      existingMembers.push(...defaults);
    }

    const alreadyProvisioned = existingMembers.find(
      (m) => m.createdBy === PIN_PROVISIONER_TAG && m.status !== 'suspended'
    );

    if (alreadyProvisioned && !forceCreateNew) {
      existingCount += 1;
      results.push({
        companyId: company.id,
        companyName: company.name,
        companyCode: company.code,
        member: alreadyProvisioned,
        pin: DEFAULT_PROVISIONED_PIN,
        newlyCreated: false,
      });
      continue;
    }

    const takenUsernames = new Set(
      existingMembers.map((m) => (m.username || '').toLowerCase().trim()).filter(Boolean)
    );

    // Pick a fresh random person and provision Firebase Auth with PIN 123456
    let person = generateUniqueRandomPerson(takenUsernames);
    let provisioned = await provisionPinAccountForUser(
      person.username,
      DEFAULT_PROVISIONED_PIN,
      company.id
    );

    if (provisioned.status === 'already_exists') {
      person = generateUniqueRandomPerson(takenUsernames);
      provisioned = await provisionPinAccountForUser(
        person.username,
        DEFAULT_PROVISIONED_PIN,
        company.id
      );
    }

    const nowIso = new Date().toISOString();
    const newMember: ManagedTeamMember = {
      id: teamMemberDocIdFromUsername(person.username),
      username: person.username,
      name: person.name,
      role: 'standard',
      companyId: company.id,
      authUid: provisioned.uid,
      status: 'active',
      jobTitle: person.jobTitle,
      hasPinConfigured: true,
      createdAt: nowIso,
      createdBy: PIN_PROVISIONER_TAG,
      updatedAt: nowIso,
    };

    await saveTeamMemberToCloud(newMember, company.id);

    if (provisioned.uid) {
      await upsertUserMembership({
        uid: provisioned.uid,
        companyId: company.id,
        memberId: newMember.id,
        username: newMember.username,
        displayName: newMember.name,
        role: 'standard',
        status: 'active',
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    }

    createdCount += 1;
    results.push({
      companyId: company.id,
      companyName: company.name,
      companyCode: company.code,
      member: newMember,
      pin: DEFAULT_PROVISIONED_PIN,
      newlyCreated: true,
    });
  }

  markAutoProvisionedPinUsers();

  return {
    createdCount,
    existingCount,
    users: results,
  };
}

// =========================================================================
// 400+ Extra Multi-Building Assets Expansion (All Non-JAM Companies Only)
// =========================================================================

export function hasAutoExpandedNonJamAssets(): boolean {
  try {
    return (
      typeof localStorage !== 'undefined' &&
      localStorage.getItem(EXTRA_ASSETS_EXPANDED_ALL_KEY) === 'true'
    );
  } catch {
    return false;
  }
}

export function markAutoExpandedNonJamAssets(): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(EXTRA_ASSETS_EXPANDED_ALL_KEY, 'true');
    }
  } catch {
    // ignore storage errors
  }
}

export function hasExpandedCompanyAssetsLocally(companyId: string): boolean {
  if (isJamCollegeCompany(companyId)) return true;
  try {
    return (
      typeof localStorage !== 'undefined' &&
      localStorage.getItem(`${EXTRA_ASSETS_COMPANY_PREFIX}${companyId}`) === 'true'
    );
  } catch {
    return false;
  }
}

export function markExpandedCompanyAssetsLocally(companyId: string): void {
  if (isJamCollegeCompany(companyId)) return;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(`${EXTRA_ASSETS_COMPANY_PREFIX}${companyId}`, 'true');
    }
  } catch {
    // ignore storage errors
  }
}

export interface CompanyAssetExpansionSummary {
  companyId: string;
  companyName: string;
  addedCount: number;
  extraBuildingsCount: number;
  skipped: boolean;
}

export interface ExpandNonJamAssetsResult {
  expandedCount: number;
  skippedCount: number;
  totalAssetsAdded: number;
  updatedCompanyIds: string[];
  summaries: CompanyAssetExpansionSummary[];
}

function mergeAssetsById(existing: AssetItem[], incoming: AssetItem[]): AssetItem[] {
  const byId = new Map<string, AssetItem>();
  for (const item of existing) {
    if (item && item.id) byId.set(item.id, item);
  }
  for (const item of incoming) {
    if (item && item.id) byId.set(item.id, item);
  }
  return Array.from(byId.values());
}

/**
 * Expands a single non-JAM company with 425 extra multi-building assets (never touches JAM College).
 * Uses deterministic IDs (`EXP-...`) and `{ merge: true }` so existing company assets are preserved.
 */
export async function expandSingleNonJamCompanyWithExtraAssets(params: {
  company: CompanyRecord;
  createdByIdentity: string;
  forceExpand?: boolean;
}): Promise<CompanyAssetExpansionSummary> {
  const { company, createdByIdentity, forceExpand = false } = params;

  // Hard exclusion for JAM College
  if (isJamCollegeCompany(company.id, company.name)) {
    return {
      companyId: company.id,
      companyName: company.name,
      addedCount: 0,
      extraBuildingsCount: 0,
      skipped: true,
    };
  }

  if (!forceExpand) {
    const existingCount = await getCloudAssetCount(company.id).catch(() => 0);
    if (existingCount >= EXTRA_ASSETS_PER_COMPANY) {
      markExpandedCompanyAssetsLocally(company.id);
      return {
        companyId: company.id,
        companyName: company.name,
        addedCount: 0,
        extraBuildingsCount: getExtraBuildingsCountForCompany(company.id),
        skipped: true,
      };
    }
  }

  const contractors = await fetchContractorsFromCloud(company.id).catch(() => []);
  const extraAssets = generateExtraAssetsForCompany({
    companyId: company.id,
    companyName: company.name,
    companyCode: company.code,
    contractors,
    count: EXTRA_ASSETS_PER_COMPANY,
  });

  if (extraAssets.length === 0) {
    return {
      companyId: company.id,
      companyName: company.name,
      addedCount: 0,
      extraBuildingsCount: 0,
      skipped: true,
    };
  }

  const ppmSchedules = extractPpmScheduleItems(extraAssets).map((item) => ({
    ...item,
    orgId: company.id,
  }));

  const nowIso = new Date().toISOString();
  const extraBuildingsCount = getExtraBuildingsCountForCompany(company.id);
  const safeSuffix = company.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24);
  const changeLogEntry: SessionChangeLogEntry = {
    id: `CHG-EXP425-${safeSuffix}`,
    timestamp: new Date().toLocaleString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }),
    isoTimestamp: nowIso,
    userName: createdByIdentity.slice(0, 128),
    action: 'create',
    title: `Expanded Register: +${extraAssets.length} Multi-Building Assets`,
    details: `Added ${extraAssets.length} SFG20/BSRIA assets across ${extraBuildingsCount} extra buildings and multi-zone locations for ${company.name}.`,
    count: extraAssets.length,
    orgId: company.id,
  };

  await seedAssetsToCloud(extraAssets, createdByIdentity, company.id);
  await seedPpmSchedulesToCloud(ppmSchedules, company.id);
  await seedChangeLogsToCloud([changeLogEntry], company.id).catch(() => {});

  // Keep scoped localStorage cache synchronized immediately
  clearPurgedSentinel(company.id);
  const existingLocal = loadStoredAssets(company.id);
  const mergedLocal = mergeAssetsById(existingLocal, extraAssets);
  saveAssetsToStorage(mergedLocal, company.id);

  const existingLogs = loadSessionChanges(company.id);
  const nextLogs = [
    changeLogEntry,
    ...existingLogs.filter((entry) => entry.id !== changeLogEntry.id),
  ];
  saveSessionChanges(nextLogs, company.id);

  markExpandedCompanyAssetsLocally(company.id);

  return {
    companyId: company.id,
    companyName: company.name,
    addedCount: extraAssets.length,
    extraBuildingsCount,
    skipped: false,
  };
}

/**
 * Adds 425 extra multi-building assets to EVERY active non-JAM company in Firestore.
 * Strictly excludes JAM College (`goodenough`).
 */
export async function expandAllNonJamCompaniesWithExtraAssets(params: {
  createdByIdentity: string;
  companies?: CompanyRecord[];
  forceExpand?: boolean;
}): Promise<ExpandNonJamAssetsResult> {
  const { createdByIdentity, forceExpand = false } = params;

  const companyMap = new Map<string, CompanyRecord>();
  if (params.companies) {
    for (const c of params.companies) {
      if (c && c.id && !isJamCollegeCompany(c.id, c.name)) {
        companyMap.set(c.id, c);
      }
    }
  }

  try {
    const snap = await getDocs(collection(db, COMPANIES_PATH));
    snap.forEach((docSnap) => {
      const data = docSnap.data() as CompanyRecord;
      if (data && data.id && !isJamCollegeCompany(data.id, data.name)) {
        companyMap.set(data.id, data);
      }
    });
  } catch (err) {
    console.warn('Could not list companies collection while expanding non-JAM assets:', err);
  }

  const targetCompanies = Array.from(companyMap.values()).filter(
    (c) => c.status !== 'suspended' && !isJamCollegeCompany(c.id, c.name)
  );

  const summaries: CompanyAssetExpansionSummary[] = [];
  const updatedCompanyIds: string[] = [];
  let expandedCount = 0;
  let skippedCount = 0;
  let totalAssetsAdded = 0;

  for (const company of targetCompanies) {
    const summary = await expandSingleNonJamCompanyWithExtraAssets({
      company,
      createdByIdentity,
      forceExpand,
    });
    summaries.push(summary);
    if (summary.skipped) {
      skippedCount += 1;
    } else {
      expandedCount += 1;
      totalAssetsAdded += summary.addedCount;
      updatedCompanyIds.push(company.id);
    }
  }

  markAutoExpandedNonJamAssets();

  return {
    expandedCount,
    skippedCount,
    totalAssetsAdded,
    updatedCompanyIds,
    summaries,
  };
}

/**
 * Returns default blueprint engineer accounts for a known seeded demo company.
 */
export function getBlueprintEngineersForCompany(
  companyId: string,
  createdBy: string = 'System Default'
): ManagedTeamMember[] {
  const bp = DEMO_COMPANY_BLUEPRINTS.find((b) => b.id === companyId);
  if (!bp) return [];
  const nowIso = new Date().toISOString();
  return bp.teamMembers
    .filter((m) => m.role === 'engineer')
    .map((m) => ({
      id: teamMemberDocIdFromUsername(m.username),
      username: m.username,
      name: m.name,
      role: m.role,
      companyId: bp.id,
      status: 'active' as const,
      jobTitle: m.jobTitle,
      hasPinConfigured: false,
      createdAt: nowIso,
      createdBy: createdBy.slice(0, 128),
      updatedAt: nowIso,
    }));
}
