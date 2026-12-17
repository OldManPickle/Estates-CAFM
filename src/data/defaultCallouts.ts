import { AssetItem, CalloutRecord } from '../types';
import { reconcileCalloutsWithAssets } from '../utils/calloutAssetLink';
import { normalizeCalloutsList } from '../utils/jobCompletionRules';

// Curated templates of realistic estate callout scenarios across JAM College
interface CalloutTemplate {
  contractorId: string;
  contractorName: string;
  contractorPhone: string;
  tradeCategory: string;
  assetId: string;
  assetCode: string;
  assetDescription: string;
  building: 'London House' | 'JAM College House';
  location: string;
  assetSystem: string;
  defectDescription: string;
  priority: 'Emergency' | 'Urgent' | 'Routine';
  engineerNotes?: string;
  unresolvedReason?: string;
  partsRequired?: string;
  temporaryMitigations?: string;
  resolutionNotes?: string;
}

const TEMPLATES: CalloutTemplate[] = [
  // 1: Primary Heating Boiler Lockout
  {
    contractorId: 'CON-002',
    contractorName: 'Daikin Certified Contractor (Apex HVAC)',
    contractorPhone: '+44 800 442 9911',
    tradeCategory: 'HVAC',
    assetId: 'BOIL-LH-01',
    assetCode: 'GC-LH-BOIL-01',
    assetDescription: 'Hamworthy Wessex ModuMax Modular Gas Condensing Boiler 01',
    building: 'London House',
    location: 'Basement Main Plant Room',
    assetSystem: 'Heating, Ventilation, Air Conditioning & Mechanical',
    defectDescription: 'Primary gas boiler tripped on high flue temperature alarm (Lockout E-44). Flow temp dropping rapidly.',
    priority: 'Emergency',
    engineerNotes: 'Attended plant room. Inspected flue gas sensor and burner modulation actuator. Found flue sensor resistance out of tolerance.',
    unresolvedReason: 'Replacement Hamworthy OEM flue thermistor probe on emergency courier order from Poole distribution hub.',
    partsRequired: 'Hamworthy Wessex ModuMax Flue Sensor Assembly (Part #56291)',
    temporaryMitigations: 'Boiler 02 stepped up to 100% capacity to maintain domestic hot water and radiator circuits.',
    resolutionNotes: 'Fitted new flue temperature probe, recalibrated burner air-fuel ratio, flue gas CO2 verified at 9.2%. System signed off.',
  },
  // 2: Passenger Lift Trap / Door Sensor
  {
    contractorId: 'CON-004',
    contractorName: 'Otis UK Lift Engineers',
    contractorPhone: '+44 800 333 4990',
    tradeCategory: 'Lifts & Escalators',
    assetId: 'LIFT-WGH-01',
    assetCode: 'GC-WGH-LIFT-01',
    assetDescription: 'Otis Gen2 8-Passenger Traction Passenger Lift 01',
    building: 'JAM College House',
    location: 'Main Core Shaft Core A',
    assetSystem: 'Vertical Transportation',
    defectDescription: 'Car doors failed to reopen on obstruction sensor at 2nd floor. Safety edge microswitch intermittent.',
    priority: 'Emergency',
    engineerNotes: 'Safety edge infra-red multi-beam curtain cable fatigued at door header hinge bracket.',
    unresolvedReason: 'Optical beam curtain replacement spool required. Van stock spare incompatible with Otis Gen2 controller.',
    partsRequired: 'Formula Systems SafeRay 40-diode infrared light curtain kit',
    temporaryMitigations: 'Lift taken out of passenger service with "Out of Order - Engineer Attending" floor barriers.',
    resolutionNotes: 'Fitted replacement light curtain and rewound trailing flex. Car tested under 15 consecutive floor cycles. Operational signoff complete.',
  },
  // 3: Water Hygiene Sentinel Hot Water Calorifier Return Low Temp Alert
  {
    contractorId: 'CON-003',
    contractorName: 'Aqua Legionella Hygiene Ltd',
    contractorPhone: '+44 800 771 2200',
    tradeCategory: 'Water Hygiene & Legionella',
    assetId: 'CAL-WGH-01',
    assetCode: 'GC-WGH-CAL-01',
    assetDescription: 'Domestic Hot Water Calorifier Vessel 500L with Destratification Pump',
    building: 'JAM College House',
    location: 'South Plant Room Level -1',
    assetSystem: 'Water Services & Hygiene',
    defectDescription: 'Hot water return temperature dropped below statutory 50°C (reading 44.2°C at 08:00 log). Potential circulation stall.',
    priority: 'Urgent',
    engineerNotes: 'Checked secondary bronze return pump and balancing valves. Heavy calcification clogging thermal wax regulating cartridge.',
    unresolvedReason: 'Danfoss 20mm MTCV cartridge calcified beyond solvent cleaning; replacement cartridge required.',
    partsRequired: 'Danfoss MTCV 20mm thermal cartridge kit (PN: 003Z1027)',
    temporaryMitigations: 'Manual bypass valve cracked open 25% to sustain 51.5°C circulation loop.',
    resolutionNotes: 'Installed new Danfoss MTCV cartridge, flushed strainer, and verified 53.2°C continuous loop return. Passed hygiene check.',
  },
  // 4: Fire Alarm Addressable Detector False Alarms
  {
    contractorId: 'CON-006',
    contractorName: 'Chubb Fire & Security',
    contractorPhone: '+44 800 555 1199',
    tradeCategory: 'Fire & Security',
    assetId: 'FA-MAIN-LH',
    assetCode: 'GC-LH-FA-PANEL',
    assetDescription: 'Advanced Electronics MxPro 5 Addressable Fire Alarm Panel',
    building: 'London House',
    location: 'Porters Lodge / Reception',
    assetSystem: 'Fire & Life Safety',
    defectDescription: 'Loop 2 Device 48 (3rd floor student kitchen optical detector) reporting dirty chamber fault and intermittent false alarm.',
    priority: 'Urgent',
    engineerNotes: 'Inspected detector head; contaminated with cooking vapor and fine dust from adjacent bathroom re-tiling.',
    unresolvedReason: 'Optical-heat multi-sensor detector head replacement awaiting supplier delivery.',
    partsRequired: 'Ziton ZP730-2 optical smoke detector head',
    temporaryMitigations: 'Device temporarily isolated under 4-hour hot-work permit; porters conducting 30-minute physical fire patrols.',
    resolutionNotes: 'Replaced detector head, reset address switch, polled panel Loop 2. Sensitivity verified at 2.4% obs/m. Cleared fire panel.',
  },
  // 5: Commercial Kitchen Gas Interlock & Canopy Extract Fault
  {
    contractorId: 'CON-010',
    contractorName: 'Commercial Catering Specialist (Hobart & Rational Care)',
    contractorPhone: '+44 800 221 4400',
    tradeCategory: 'Catering & Kitchen Equipment',
    assetId: 'GAS-INTER-KIT',
    assetCode: 'GC-LH-KIT-GAS01',
    assetDescription: 'Commercial Kitchen Gas Interlock & Canopy Extract Proving Panel',
    building: 'London House',
    location: 'London House Kitchen',
    assetSystem: 'Commercial Catering & Gas Safety',
    defectDescription: 'Kitchen gas interlock solenoid tripped during lunch prep cycle. Extract airflow proving pressure switch dropping out intermittently.',
    priority: 'Emergency',
    engineerNotes: 'Differential pressure proving switch diaphragm perished, causing false airflow loss shutdown on gas solenoid valve.',
    unresolvedReason: 'Replacement S&S Northern gas proving differential pressure switch assembly on urgent dispatch.',
    partsRequired: 'S&S Northern Merlin Air Pressure Proving Switch & Silicone Tubing Kit',
    temporaryMitigations: 'Canopy extract fan locked at high speed; portable electric induction ranges deployed for dinner service.',
    resolutionNotes: 'Fitted new pressure proving switch, calibrated airflow threshold, and verified gas shut-off response under simulated fan failure.',
  },
  // 6: Roof Fall Protection Eyebolt Anchor Proof Test Defect
  {
    contractorId: 'CON-001',
    contractorName: 'Specialist Fall Protection Ltd',
    contractorPhone: '+44 800 892 0110',
    tradeCategory: 'Fall Protection & Access',
    assetId: 'EYE-LH-001',
    assetCode: 'GC-LH-EYE-001',
    assetDescription: 'Safety Eyebolt Anchor - North Quad Parapet Point A1',
    building: 'London House',
    location: 'North Quad Roof Level 4',
    assetSystem: 'Safety & Fall Protection',
    defectDescription: 'Eyebolt anchor collar loose. Portland stone coping substrate hairline fracture spotted around mounting sleeve.',
    priority: 'Urgent',
    engineerNotes: 'Conducted pull test. Anchor slipped 4mm at 3.5kN; failed required 6kN BS EN 795 proof load.',
    unresolvedReason: 'Masonry coping stone requires structural resin grout injection before anchor can be re-drilled.',
    partsRequired: 'Hilti HIT-RE 500 V4 epoxy anchor resin and M16 A4 stainless steel eye bolt',
    temporaryMitigations: 'Anchor tagged with high-visibility red Lockout warning tag. Window cleaning access redirected.',
    resolutionNotes: 'Substrate repaired with structural mortar, core-drilled new pilot hole, chemically set anchor. Passed 6kN axial load test for 3 mins.',
  },
  // 7: Main LV Electrical Distribution Board Breaker Thermal Trip
  {
    contractorId: 'CON-007',
    contractorName: 'NICEIC Approved Electrical Contractor (City Power Ltd)',
    contractorPhone: '+44 800 994 3310',
    tradeCategory: 'Electrical',
    assetId: 'EICR-EST-5YR',
    assetCode: 'GC-LH-EICR-MAIN',
    assetDescription: 'Main Electrical Distribution Board & Fixed Wiring Network (EICR)',
    building: 'London House',
    location: 'Basement Main Switchroom',
    assetSystem: 'Electrical & Power Distribution',
    defectDescription: 'Feeder breaker 4B tripped on over-temperature alert during peak study hall load. Thermal camera showed 78°C on Phase L2 busbar clamp.',
    priority: 'Emergency',
    engineerNotes: 'Loose mechanical lug bolt on L2 outgoing copper busbar connection caused localized resistive heating.',
    unresolvedReason: 'Thermal damage to copper busbar fishplate requires bespoke fabricated replacement bar.',
    partsRequired: 'Custom 40mm x 10mm tin-plated copper busbar link plate',
    temporaryMitigations: 'Load shed non-critical library branch circuits to sub-panel C. Thermographic monitoring every 2 hours.',
    resolutionNotes: 'Installed new busbar link, torqued all connection bolts to 45Nm, applied Belleville spring washers. Thermography normal (28°C under load).',
  },
  // 8: Chiller Condenser Fan Inverter Fault
  {
    contractorId: 'CON-002',
    contractorName: 'Daikin Certified Contractor (Apex HVAC)',
    contractorPhone: '+44 800 442 9911',
    tradeCategory: 'HVAC',
    assetId: 'CHILL-LH-01',
    assetCode: 'GC-LH-CHILL-01',
    assetDescription: 'Daikin Air-Cooled Liquid Chiller 120kW R32',
    building: 'London House',
    location: 'Roof Enclosure Plant Area',
    assetSystem: 'Heating, Ventilation, Air Conditioning & Mechanical',
    defectDescription: 'Condenser Fan 3 VFD tripped on DC bus over-voltage (Code F002). High head pressure during warm ambient afternoon.',
    priority: 'Urgent',
    engineerNotes: 'VFD cooling fan seized causing internal semiconductor bridge over-temperature trip.',
    unresolvedReason: 'Omron 4kW inverter module awaiting dispatch from distributor.',
    partsRequired: 'Daikin/Omron 4kW IP54 Inverter Drive Module (PN: 2P304918-1)',
    temporaryMitigations: 'Fans 1, 2, and 4 locked to 100% fixed speed via BMS bypass override.',
    resolutionNotes: 'Replaced inverter module, programmed motor parameters, tested ramp profile. Chiller head pressure stabilized at 14.2 bar.',
  },
  // 9: Basement Sump Drainage Pump Float Switch Stall
  {
    contractorId: 'CON-012',
    contractorName: 'Specialist Drainage Services (Metro Flow Ltd)',
    contractorPhone: '+44 800 722 0044',
    tradeCategory: 'Plumbing',
    assetId: 'SEW-PUMP-LH',
    assetCode: 'GC-LH-SEW-01',
    assetDescription: 'Duplex Submersible Sewage Ejector & Sump Pump Set (ABS Sulzer)',
    building: 'London House',
    location: 'Basement Drainage Pit - Level -2',
    assetSystem: 'Public Health & Drainage',
    defectDescription: 'High water level audible beacon flashing. Duty pump failed to start automatically; water within 150mm of motor casings.',
    priority: 'Emergency',
    engineerNotes: 'Primary mechanical tilt float switch tangled in fibrous rag debris. Standby pump contactor stuck open.',
    unresolvedReason: 'Dual ultrasonic level controller ordered to replace unreliable mercury tilt floats.',
    partsRequired: 'Pulsar Ultra 4 Non-Contact Ultrasonic Level Controller with dBi transducer',
    temporaryMitigations: 'Duty pump set to continuous manual override on timer. Vacuum tanker cleared sump pit.',
    resolutionNotes: 'Installed ultrasonic level sensor, freed standby contactor, cleared pump impellers. Auto cycling tested 10 times under water load.',
  },
  // 10: Potable Cold Water Booster Pump Mechanical Seal Leak
  {
    contractorId: 'CON-013',
    contractorName: 'Grundfos Authorised Partner (Pumps UK)',
    contractorPhone: '+44 800 488 9012',
    tradeCategory: 'Plumbing',
    assetId: 'PUMP-CW-WGH',
    assetCode: 'GC-WGH-PUMP-CW01',
    assetDescription: 'Cold Water Booster Pump Set Dual Variable Speed (Grundfos Hydro MPC)',
    building: 'JAM College House',
    location: 'Basement Water Incomer Room',
    assetSystem: 'Water Services & Hygiene',
    defectDescription: 'Pump 2 mechanical shaft seal spraying fine water mist across motor terminal enclosure. Pressure dropping in upper residential floors.',
    priority: 'Urgent',
    engineerNotes: 'Silicon carbide mechanical shaft seal worn due to particulate grit. Isolation valves held securely.',
    unresolvedReason: 'Grundfos CRE-15 cartridge seal kit awaiting morning delivery.',
    partsRequired: 'Grundfos HQQE Cartridge Seal Kit (Part #96511844)',
    temporaryMitigations: 'Pump 2 isolated electronically. Pumps 1 and 3 taking 100% residential load with inverter boost enabled.',
    resolutionNotes: 'Installed new cartridge seal, checked motor shaft runout (0.02mm, acceptable), refilled pump body. 4.2 bar pressure held steady.',
  },
  // 11: Fire Damper Drop Test Failure During Statutory Audit
  {
    contractorId: 'CON-011',
    contractorName: 'Fire Damper Compliance UK',
    contractorPhone: '+44 800 338 7210',
    tradeCategory: 'HVAC',
    assetId: 'FDAMP-LH-GRP',
    assetCode: 'GC-LH-FDAMP-04',
    assetDescription: 'Motorised Fire & Smoke Dampers (Floor 1 Riser Core)',
    building: 'London House',
    location: 'Floor 1 Main Duct Riser',
    assetSystem: 'Fire & Life Safety',
    defectDescription: 'Fire damper failed BS 9999 statutory drop test. Spring drive mechanism jammed at 40% closed position.',
    priority: 'Routine',
    engineerNotes: 'Blade pivot pins seized due to grease aerosol accumulation from historic duct run. Internal spring fatigued.',
    unresolvedReason: 'Thermal fusible link and replacement blade pivot spring kit on order.',
    partsRequired: 'Actionair 72°C fusible link and stainless steel torsion drive spring set',
    temporaryMitigations: 'Damper manually locked into failsafe closed position; mechanical ventilation supply diverted via riser B.',
    resolutionNotes: 'Chemically cleaned blade channels, replaced torsion spring and fusible link. Damper dropped and microswitch indicated closed on fire panel.',
  },
  // 12: Air Handling Unit Supply Fan Belt Snap
  {
    contractorId: 'CON-002',
    contractorName: 'Daikin Certified Contractor (Apex HVAC)',
    contractorPhone: '+44 800 442 9911',
    tradeCategory: 'HVAC',
    assetId: 'AHU-GH-01',
    assetCode: 'GC-LH-AHU-GH01',
    assetDescription: 'Air Handling Unit 01 - Great Hall Supply & Extract System with Heat Wheel',
    building: 'London House',
    location: 'Upper Attic Plant Room',
    assetSystem: 'Heating, Ventilation, Air Conditioning & Mechanical',
    defectDescription: 'Zero airflow alarm triggered on BMS. Duty engineer reported rubber burn odor in roof plant corridor.',
    priority: 'Urgent',
    engineerNotes: 'Supply fan drive V-belts snapped due to misaligned motor pulley taper-lock bush.',
    unresolvedReason: 'Optibelt matched V-belt set (SPZ 1400) not on van stock.',
    partsRequired: 'Optibelt Red Power 3 SPZ 1400 matched belt pair (2x)',
    temporaryMitigations: 'Natural ventilation windows opened in library mezzanine. Portable air scrubbers deployed.',
    resolutionNotes: 'Realigned pulleys using laser tool, fitted new matched drive belts, tensioned to 65Hz acoustic meter. Airflow restored to 3,200 m3/h.',
  },
];

const ENGINEERS = [
  'Sarah Jenkins',
  'David Miller',
  'Marcus Vance',
  'Dr. Richard Davies',
  'Robert Campbell',
  'James Thorne',
  'Paul Gallagher',
  'Simon O’Connor',
  'Keith Townsend',
  'Alan Fletcher',
  'Nigel Baxter',
  'Elena Rostova'
];

const LOGGED_BY_USERS = [
  'Chris Vasta',
  'Sarfraz Arfan',
  'Jamie Sutcliffe',
  'Umayma Chakour',
  'Margarita Miller',
  'Duty Facilities Officer'
];

// Helper to generate 75 realistic records deterministically distributed across 2026
// and optionally reconciled against the active JAM College asset register
export function generate75GoodenoughCallouts(companyAssets?: AssetItem[]): CalloutRecord[] {
  // Monthly distribution plan totaling exactly 75 records across January to October 2026 (Nov & Dec = 0):
  // Jan: 7, Feb: 7, Mar: 8, Apr: 7, May: 8, Jun: 7, Jul: 8, Aug: 8, Sep: 9, Oct: 11, Nov: 0, Dec: 0 = 75
  const MONTH_CONFIGS = [
    { month: 0, count: 7, active: 0, ongoing: 1, closed: 6 }, // Jan 2026
    { month: 1, count: 7, active: 0, ongoing: 1, closed: 6 }, // Feb 2026
    { month: 2, count: 8, active: 0, ongoing: 1, closed: 7 }, // Mar 2026
    { month: 3, count: 7, active: 0, ongoing: 1, closed: 6 }, // Apr 2026
    { month: 4, count: 8, active: 0, ongoing: 1, closed: 7 }, // May 2026
    { month: 5, count: 7, active: 0, ongoing: 1, closed: 6 }, // Jun 2026
    { month: 6, count: 8, active: 0, ongoing: 1, closed: 7 }, // Jul 2026
    { month: 7, count: 8, active: 1, ongoing: 1, closed: 6 }, // Aug 2026
    { month: 8, count: 9, active: 2, ongoing: 2, closed: 5 }, // Sep 2026
    { month: 9, count: 11, active: 4, ongoing: 3, closed: 4 }, // Oct 2026
    { month: 10, count: 0, active: 0, ongoing: 0, closed: 0 }, // Nov 2026 (0 callouts)
    { month: 11, count: 0, active: 0, ongoing: 0, closed: 0 }, // Dec 2026 (0 callouts)
  ];

  const callouts: CalloutRecord[] = [];
  let seq = 1;

  MONTH_CONFIGS.forEach(({ month, count, active, ongoing, closed }) => {
    // Determine status array for this month
    const statuses: ('active' | 'ongoing' | 'closed')[] = [];
    for (let i = 0; i < active; i++) statuses.push('active');
    for (let i = 0; i < ongoing; i++) statuses.push('ongoing');
    for (let i = 0; i < closed; i++) statuses.push('closed');

    for (let i = 0; i < count; i++) {
      const templateIndex = (seq * 7 + i * 3) % TEMPLATES.length;
      const t = TEMPLATES[templateIndex];
      const status = statuses[i] || 'closed';

      // Pick realistic day of month
      const day = Math.min(28, Math.floor((i + 1) * (28 / (count + 1))) + (seq % 3));
      const hour = 7 + ((seq * 3 + i * 2) % 11); // 07:00 to 18:00
      const minute = ((seq * 13 + i * 7) % 12) * 5; // :00, :05, ... :55

      const calloutDate = new Date(Date.UTC(2026, month, day, hour, minute, 0));
      const calloutIso = calloutDate.toISOString();

      const engineer = ENGINEERS[(seq + i) % ENGINEERS.length];
      const loggedBy = LOGGED_BY_USERS[(seq + i * 2) % LOGGED_BY_USERS.length];
      const referenceNumber = `CAL-2026-${seq.toString().padStart(4, '0')}`;

      // Timestamps for attended and resolved
      const attendedDate = new Date(calloutDate.getTime() + (90 + (seq % 60)) * 60000); // 1.5 - 2.5 hours later
      const resolvedDate = new Date(calloutDate.getTime() + (240 + (seq % 180)) * 60000); // 4 - 7 hours later

      const record: CalloutRecord = {
        id: referenceNumber,
        referenceNumber,
        calloutDateTime: calloutIso,
        contractorId: t.contractorId,
        contractorName: t.contractorName,
        contractorPhone: t.contractorPhone,
        tradeCategory: t.tradeCategory,
        assetId: t.assetId,
        assetCode: t.assetCode,
        assetDescription: t.assetDescription,
        building: t.building,
        location: t.location,
        assetSystem: t.assetSystem,
        defectDescription: t.defectDescription,
        priority: t.priority,
        contractorAttended: status !== 'active' || (i % 2 === 0),
        isResolved: status === 'closed',
        status,
        loggedBy,
        updatedAt: status === 'closed' ? resolvedDate.toISOString() : calloutIso,
        updatedBy: status === 'closed' ? 'Sarfraz Arfan' : loggedBy,
        orgId: 'goodenough',
      };

      if (record.contractorAttended) {
        record.attendedDateTime = attendedDate.toISOString();
        record.attendingEngineerName = engineer;
        record.engineerNotes = t.engineerNotes || `Engineer attended and conducted diagnostic assessment.`;
      }

      if (status === 'ongoing') {
        record.unresolvedReason = t.unresolvedReason || 'Specialist spare parts required on order from manufacturer.';
        record.partsRequired = t.partsRequired || 'OEM replacement kit and high-pressure gasket seal.';
        record.temporaryMitigations = t.temporaryMitigations || 'Equipment isolated with lock-out tag; backup unit operational.';
        const nextVisit = new Date(calloutDate.getTime() + 5 * 86400000); // 5 days later
        record.nextScheduledVisit = nextVisit.toISOString().slice(0, 10);
      } else if (status === 'closed') {
        record.resolvedDateTime = resolvedDate.toISOString();
        record.resolutionNotes = t.resolutionNotes || 'Defect resolved and tested under operational load. Signed off.';
        record.signedOffBy = LOGGED_BY_USERS[(i + seq) % LOGGED_BY_USERS.length];
      }

      callouts.push(record);
      seq++;
    }
  });

  const normalized = normalizeCalloutsList(callouts).callouts;

  if (companyAssets && companyAssets.length > 0) {
    return reconcileCalloutsWithAssets(normalized, companyAssets);
  }

  return normalized;
}

export const INITIAL_GOODENOUGH_CALLOUTS: CalloutRecord[] = generate75GoodenoughCallouts();
