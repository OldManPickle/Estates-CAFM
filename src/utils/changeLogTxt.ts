import { SessionChangeLogEntry } from '../types';
import { formatChangeLogDateTime } from '../data/appChanges';
import { parseUserAttribution } from './userAuth';

/**
 * Generates formatted plain text for the Goodenough College CAFM Change Log.
 * - Each line represents an individual change with date, time, named user, action, and details.
 * - Days are clearly separated by a divider line.
 */
export const generateChangeLogTxt = (entries: SessionChangeLogEntry[]): string => {
  const lines: string[] = [];
  const dividerLine = '--------------------------------------------------------------------------------';
  const headerLine = '================================================================================';

  lines.push(headerLine);
  lines.push('GOODENOUGH COLLEGE ESTATES CAFM - AUDIT CHANGE LOG');
  lines.push(`Generated: ${new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}, ${new Date().toLocaleTimeString('en-GB')}`);
  lines.push(`Total Recorded Changes: ${entries.length}`);
  lines.push(headerLine);
  lines.push('');

  if (!entries || entries.length === 0) {
    lines.push('No changes recorded in this session yet.');
    lines.push('');
    lines.push(headerLine);
    return lines.join('\n');
  }

  // Helper to extract date key and display date/time
  const extractDateAndTime = (entry: SessionChangeLogEntry): { dateKey: string; dateStr: string; timeStr: string } => {
    const formatted = formatChangeLogDateTime(entry);
    if (formatted.parsedDate) {
      const dateKey = formatted.parsedDate.toLocaleDateString('en-GB', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });
      return { dateKey, dateStr: formatted.dateStr, timeStr: formatted.timeStr };
    }

    return {
      dateKey: formatted.dateStr,
      dateStr: formatted.dateStr,
      timeStr: formatted.timeStr || '',
    };
  };

  // Group entries by date
  const dateGroups = new Map<string, SessionChangeLogEntry[]>();

  entries.forEach((entry) => {
    const { dateKey } = extractDateAndTime(entry);
    if (!dateGroups.has(dateKey)) {
      dateGroups.set(dateKey, []);
    }
    dateGroups.get(dateKey)!.push(entry);
  });

  let isFirstGroup = true;
  dateGroups.forEach((dayEntries, dateKey) => {
    if (!isFirstGroup) {
      lines.push('');
      lines.push(dividerLine);
      lines.push('');
    }
    isFirstGroup = false;

    lines.push(dividerLine);
    lines.push(`DATE: ${dateKey.toUpperCase()}`);
    lines.push(dividerLine);

    dayEntries.forEach((entry) => {
      const { dateStr, timeStr } = extractDateAndTime(entry);
      const dateTimeLabel = timeStr ? `${dateStr}, ${timeStr}` : dateStr;
      const user = parseUserAttribution(entry.userName).fullLabel;
      const action = entry.action ? entry.action.toUpperCase() : 'CHANGE';
      const assetCode = entry.assetCode ? ` [${entry.assetCode}]` : '';
      const cleanTitle = (entry.title || '').trim();
      const cleanDetails = entry.details ? ` - ${entry.details.trim()}` : '';

      // Each line shows date, time, named user, action, and details
      lines.push(`[${dateTimeLabel}] [${user}] [${action}]${assetCode} ${cleanTitle}${cleanDetails}`);
    });
  });

  lines.push('');
  lines.push(headerLine);
  lines.push('END OF AUDIT CHANGE LOG');
  lines.push(headerLine);
  lines.push('');

  return lines.join('\n');
};

/**
 * Opens the formatted change log in a different browser tab and triggers saving as a .txt file.
 */
export const openAndSaveChangeLogTxt = (entries: SessionChangeLogEntry[]): void => {
  const txtContent = generateChangeLogTxt(entries);
  const blob = new Blob([txtContent], { type: 'text/plain;charset=utf-8' });
  const blobUrl = URL.createObjectURL(blob);
  const now = new Date();
  const dateSuffix = now.toISOString().split('T')[0];
  const timeSuffix = now.toTimeString().split(' ')[0].replace(/:/g, '-');
  const filename = `goodenough_cafm_change_log_${dateSuffix}_${timeSuffix}.txt`;

  // 1. Open in a different tab
  const tabLink = document.createElement('a');
  tabLink.href = blobUrl;
  tabLink.target = '_blank';
  tabLink.rel = 'noopener noreferrer';
  document.body.appendChild(tabLink);
  tabLink.click();
  document.body.removeChild(tabLink);

  // 2. Trigger saving as a .txt file
  setTimeout(() => {
    const downloadLink = document.createElement('a');
    downloadLink.href = blobUrl;
    downloadLink.download = filename;
    document.body.appendChild(downloadLink);
    downloadLink.click();
    document.body.removeChild(downloadLink);

    // Clean up Object URL after adequate delay
    setTimeout(() => {
      URL.revokeObjectURL(blobUrl);
    }, 120000);
  }, 100);
};
