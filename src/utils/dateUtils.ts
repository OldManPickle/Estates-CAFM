/**
 * CAFM PPM Date Normalization & ISO 8601 Calendar Calculations
 */

/**
 * Parses and normalizes various date formats (DD/MM/YYYY, YYYY-MM-DD, Excel serials, text dates)
 * into a standard ISO date string format: YYYY-MM-DD.
 */
export function parseScheduleDate(dateInput: any, fallbackYear: number = 2026): string | undefined {
  if (!dateInput) return undefined;

  // If already Date object
  if (dateInput instanceof Date && !isNaN(dateInput.getTime())) {
    return dateInput.toISOString().split('T')[0];
  }

  // If Excel numerical serial date
  if (typeof dateInput === 'number') {
    // Excel epoch offset (approximate)
    const excelEpoch = new Date(Date.UTC(1899, 11, 30));
    const jsDate = new Date(excelEpoch.getTime() + dateInput * 86400000);
    if (!isNaN(jsDate.getTime())) {
      return jsDate.toISOString().split('T')[0];
    }
  }

  const str = String(dateInput).trim();
  if (!str || str.toLowerCase() === 'unscheduled' || str.toLowerCase() === 'n/a' || str.toLowerCase() === 'none') {
    return undefined;
  }

  // 1. Check ISO Format: YYYY-MM-DD or YYYY/MM/DD
  const isoMatch = str.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (isoMatch) {
    const yr = isoMatch[1];
    const mo = String(parseInt(isoMatch[2], 10)).padStart(2, '0');
    const da = String(parseInt(isoMatch[3], 10)).padStart(2, '0');
    return `${yr}-${mo}-${da}`;
  }

  // 2. Check UK Format: DD/MM/YYYY or DD-MM-YYYY
  const ukMatch = str.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/);
  if (ukMatch) {
    const da = String(parseInt(ukMatch[1], 10)).padStart(2, '0');
    const mo = String(parseInt(ukMatch[2], 10)).padStart(2, '0');
    const yr = ukMatch[3];
    return `${yr}-${mo}-${da}`;
  }

  // 3. Check 2-digit Year UK: DD/MM/YY
  const ukShortMatch = str.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2})$/);
  if (ukShortMatch) {
    const da = String(parseInt(ukShortMatch[1], 10)).padStart(2, '0');
    const mo = String(parseInt(ukShortMatch[2], 10)).padStart(2, '0');
    const yr = `20${ukShortMatch[3]}`;
    return `${yr}-${mo}-${da}`;
  }

  // 4. Check Year & Month only: YYYY-MM
  const yrMoMatch = str.match(/^(\d{4})[-/.](\d{1,2})$/);
  if (yrMoMatch) {
    const yr = yrMoMatch[1];
    const mo = String(parseInt(yrMoMatch[2], 10)).padStart(2, '0');
    return `${yr}-${mo}-15`;
  }

  // 5. Try standard JS Date parsing
  const parsed = new Date(str);
  if (!isNaN(parsed.getTime())) {
    const yr = parsed.getUTCFullYear();
    const mo = String(parsed.getUTCMonth() + 1).padStart(2, '0');
    const da = String(parsed.getUTCDate()).padStart(2, '0');
    return `${yr}-${mo}-${da}`;
  }

  // 6. Textual Month Match (e.g. "March", "Mar 2026", "October")
  const MONTHS: Record<string, number> = {
    jan: 1, january: 1,
    feb: 2, february: 2,
    mar: 3, march: 3,
    apr: 4, april: 4,
    may: 5,
    jun: 6, june: 6,
    jul: 7, july: 7,
    aug: 8, august: 8,
    sep: 9, sept: 9, september: 9,
    oct: 10, october: 10,
    nov: 11, november: 11,
    dec: 12, december: 12,
  };

  const lower = str.toLowerCase();
  for (const [mName, mNum] of Object.entries(MONTHS)) {
    if (lower.includes(mName)) {
      const yrMatch = lower.match(/\b(20\d{2})\b/);
      const year = yrMatch ? parseInt(yrMatch[1], 10) : fallbackYear;
      const mo = String(mNum).padStart(2, '0');
      return `${year}-${mo}-15`;
    }
  }

  return undefined;
}

/**
 * Calculates standard ISO 8601 Week Number (1-52/53) from a date string.
 */
export function getIsoWeekNum(dateStr: string): number | null {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return null;

  const target = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dayNum = target.getUTCDay() || 7;
  target.setUTCDate(target.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(target.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((target.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);

  return Math.min(52, Math.max(1, weekNo));
}

/**
 * Returns the date (YYYY-MM-DD) for the Monday of a given ISO week number in a given year.
 */
export function getIsoWeekDate(weekNum: number, year: number = 2026): string {
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const day = jan4.getUTCDay() || 7;
  const week1Monday = new Date(jan4.getTime() - (day - 1) * 86400000);
  const targetMonday = new Date(week1Monday.getTime() + (weekNum - 1) * 7 * 86400000);
  return targetMonday.toISOString().split('T')[0];
}

/**
 * Formats a date string (YYYY-MM-DD) with its ISO week number, e.g. "2026-09-15 (Week 38)"
 */
export function formatDateWithWeek(dateStr?: string): string {
  if (!dateStr || dateStr === 'Unscheduled') return 'Unscheduled';
  const weekNum = getIsoWeekNum(dateStr);
  if (!weekNum) return dateStr;
  return `${dateStr} (Week ${weekNum})`;
}

/**
 * Calculates a default next due date string (YYYY-MM-DD) based on a PPM frequency interval.
 */
export function calculateDefaultNextDueDate(frequency: string, baseDate: Date = new Date()): string {
  const d = new Date(baseDate);
  const freq = String(frequency || '').toLowerCase().trim();

  switch (freq) {
    case 'daily':
      d.setDate(d.getDate() + 1);
      break;
    case 'weekly':
      d.setDate(d.getDate() + 7);
      break;
    case 'monthly':
      d.setMonth(d.getMonth() + 1);
      break;
    case 'bi-monthly':
      d.setMonth(d.getMonth() + 2);
      break;
    case 'quarterly':
      d.setMonth(d.getMonth() + 3);
      break;
    case 'semi-annual':
      d.setMonth(d.getMonth() + 6);
      break;
    case 'annual':
      d.setFullYear(d.getFullYear() + 1);
      break;
    case '2-year':
      d.setFullYear(d.getFullYear() + 2);
      break;
    case '3-year':
      d.setFullYear(d.getFullYear() + 3);
      break;
    case '5-year':
      d.setFullYear(d.getFullYear() + 5);
      break;
    case 'none':
      return '';
    default:
      d.setMonth(d.getMonth() + 3); // Default quarterly
      break;
  }

  return d.toISOString().split('T')[0];
}
