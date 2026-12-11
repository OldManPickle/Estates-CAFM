import React, { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';

const formatLocalTime = (): string =>
  new Date().toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

/**
 * Self-contained live footer clock.
 * Isolated from the root App component so periodic clock updates never trigger
 * workspace-wide re-renders.
 */
export const FooterClock: React.FC = React.memo(() => {
  const [timeText, setTimeText] = useState<string>(formatLocalTime);

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      setTimeText(formatLocalTime());
    }, 1000);
    return () => window.clearInterval(intervalId);
  }, []);

  return (
    <span
      id="footer-realtime-clock"
      className="inline-flex items-center gap-1.5 text-slate-200 font-mono tabular-nums"
      title="Current Local Real-Time Clock"
    >
      <Clock className="w-3 h-3 text-slate-400" />
      <span>{timeText}</span>
    </span>
  );
});

FooterClock.displayName = 'FooterClock';
