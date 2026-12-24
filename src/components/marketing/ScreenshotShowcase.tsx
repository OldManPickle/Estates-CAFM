import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Smartphone,
  X,
} from 'lucide-react';
import type { MarketingScreenshotSpec } from './marketingRoutes';

interface ScreenshotShowcaseProps {
  screenshots: MarketingScreenshotSpec[];
}

export const ScreenshotShowcase: React.FC<ScreenshotShowcaseProps> = ({ screenshots }) => {
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  useEffect(() => {
    if (lightboxIndex === null) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxIndex(null);
      } else if (e.key === 'ArrowRight') {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev + 1) % screenshots.length
        );
      } else if (e.key === 'ArrowLeft') {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev - 1 + screenshots.length) % screenshots.length
        );
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [lightboxIndex, screenshots.length]);

  if (screenshots.length === 0) return null;

  const activeLightbox = lightboxIndex !== null ? screenshots[lightboxIndex] : null;

  return (
    <div className="space-y-8">
      {screenshots.map((shot, idx) => {
        const isMobile = shot.device === 'mobile';
        return (
          <figure
            key={`${shot.src}-${idx}`}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs"
          >
            {/* Browser / Device Frame Header */}
            <div className="px-4 py-2.5 bg-slate-100/90 dark:bg-slate-800/90 border-b border-slate-200 dark:border-slate-700/80 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                {isMobile ? (
                  <Smartphone className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                ) : (
                  <div className="flex items-center gap-1.5 shrink-0" aria-hidden="true">
                    <span className="w-2.5 h-2.5 rounded-full bg-slate-300 dark:bg-slate-600" />
                    <span className="w-2.5 h-2.5 rounded-full bg-slate-300 dark:bg-slate-600" />
                    <span className="w-2.5 h-2.5 rounded-full bg-slate-300 dark:bg-slate-600" />
                  </div>
                )}
                <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                  {shot.urlLabel}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setLightboxIndex(idx)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer shrink-0"
                title="Expand screenshot fullscreen"
              >
                <Maximize2 className="w-3 h-3" />
                <span>Zoom</span>
              </button>
            </div>

            {/* Screenshot Canvas */}
            <div
              onClick={() => setLightboxIndex(idx)}
              className={`cursor-zoom-in relative group overflow-hidden ${
                isMobile
                  ? 'bg-gradient-to-br from-slate-100 via-slate-50 to-slate-200/70 dark:from-slate-900 dark:via-slate-950 dark:to-slate-900 py-8 px-4 flex justify-center'
                  : 'bg-slate-50 dark:bg-slate-950'
              }`}
            >
              {isMobile ? (
                <div className="w-[300px] sm:w-[330px] rounded-[2rem] border-[6px] border-slate-900 dark:border-slate-700 bg-slate-900 shadow-xl overflow-hidden">
                  <img
                    src={shot.src}
                    alt={shot.alt}
                    loading={idx === 0 ? 'eager' : 'lazy'}
                    className="w-full h-auto block"
                  />
                </div>
              ) : (
                <img
                  src={shot.src}
                  alt={shot.alt}
                  loading={idx === 0 ? 'eager' : 'lazy'}
                  className="w-full h-auto block transition-transform duration-300 group-hover:scale-[1.006]"
                />
              )}
            </div>

            {/* Caption & Annotated Highlights */}
            <figcaption className="p-5 sm:p-6 border-t border-slate-200 dark:border-slate-800 space-y-3 bg-slate-50/60 dark:bg-slate-900/80">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                {shot.caption}
              </p>
              {shot.highlights.length > 0 && (
                <ul className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                  {shot.highlights.map((hl) => (
                    <li
                      key={hl}
                      className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300 leading-relaxed"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#EA580C] dark:text-orange-400 shrink-0 mt-0.5" />
                      <span>{hl}</span>
                    </li>
                  ))}
                </ul>
              )}
            </figcaption>
          </figure>
        );
      })}

      {/* Fullscreen Lightbox Modal */}
      {activeLightbox && lightboxIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeLightbox.caption}
          onClick={() => setLightboxIndex(null)}
          className="fixed inset-0 z-[90] bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-4 sm:p-8 animate-fadeIn"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-6xl bg-slate-900 border border-slate-700 rounded-2xl overflow-hidden shadow-2xl flex flex-col max-h-[92vh]"
          >
            <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between gap-4 text-white">
              <div className="min-w-0">
                <p className="text-xs font-mono text-slate-400 truncate">
                  {activeLightbox.urlLabel}
                </p>
                <p className="text-sm font-semibold truncate">{activeLightbox.caption}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {screenshots.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setLightboxIndex(
                          (lightboxIndex - 1 + screenshots.length) % screenshots.length
                        )
                      }
                      className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                      aria-label="Previous screenshot"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <span className="text-xs font-mono text-slate-400 tabular-nums">
                      {lightboxIndex + 1} / {screenshots.length}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setLightboxIndex((lightboxIndex + 1) % screenshots.length)
                      }
                      className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                      aria-label="Next screenshot"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setLightboxIndex(null)}
                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                  aria-label="Close lightbox"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="overflow-auto bg-slate-950 p-4 flex items-center justify-center flex-1">
              <img
                src={activeLightbox.src}
                alt={activeLightbox.alt}
                className={
                  activeLightbox.device === 'mobile'
                    ? 'max-h-[78vh] w-auto rounded-2xl border-4 border-slate-700'
                    : 'max-w-full max-h-[78vh] w-auto h-auto rounded-lg'
                }
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
