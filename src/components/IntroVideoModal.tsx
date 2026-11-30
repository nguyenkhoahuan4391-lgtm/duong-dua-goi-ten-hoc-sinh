import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Film, Monitor, Smartphone, X } from 'lucide-react';

export type VideoAspectFormat = '9:16' | '16:9';

interface IntroVideoModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const PORTRAIT_OR_MOBILE_QUERY = '(max-width: 768px), (orientation: portrait)';

function detectPreferredFormat(): VideoAspectFormat {
  if (typeof window === 'undefined') return '16:9';
  return window.matchMedia(PORTRAIT_OR_MOBILE_QUERY).matches ? '9:16' : '16:9';
}

export const IntroVideoModal: React.FC<IntroVideoModalProps> = ({ isOpen, onClose }) => {
  const [format, setFormat] = useState<VideoAspectFormat>(() => detectPreferredFormat());
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const stopAndClose = useCallback(() => {
    const vid = videoRef.current;
    if (vid) {
      try {
        vid.pause();
        vid.currentTime = 0;
      } catch {
        // Ignore media reset errors on detached elements
      }
    }
    onClose();
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) return;
    setFormat(detectPreferredFormat());

    const mql = window.matchMedia(PORTRAIT_OR_MOBILE_QUERY);
    const handleMediaChange = () => {
      setFormat(mql.matches ? '9:16' : '16:9');
    };

    if (typeof mql.addEventListener === 'function') {
      mql.addEventListener('change', handleMediaChange);
    }
    window.addEventListener('resize', handleMediaChange);

    return () => {
      if (typeof mql.removeEventListener === 'function') {
        mql.removeEventListener('change', handleMediaChange);
      }
      window.removeEventListener('resize', handleMediaChange);
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        stopAndClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, stopAndClose]);

  const handleToggleFormat = () => {
    const vid = videoRef.current;
    if (vid) {
      try {
        vid.pause();
      } catch {
        // Ignore
      }
    }
    setFormat((prev) => (prev === '16:9' ? '9:16' : '16:9'));
  };

  if (!isOpen) return null;

  const isVertical = format === '9:16';
  const basePrefix =
    typeof window !== 'undefined' && window.location.protocol === 'file:' ? './public/' : './';
  const videoSrc = isVertical
    ? `${basePrefix}videos/intro-9x16.mp4`
    : `${basePrefix}videos/intro-16x9.mp4`;

  return (
    <div
      data-testid="intro-video-modal"
      role="dialog"
      aria-modal="true"
      aria-label="Video giới thiệu Đường Đua Gọi Tên Học Sinh"
      onClick={stopAndClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/75 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`bg-white rounded-2xl sm:rounded-3xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col ${
          isVertical ? 'w-auto max-w-[92vw]' : 'w-full max-w-4xl'
        }`}
      >
        <div className="px-3.5 sm:px-5 py-2.5 sm:py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Film className="w-4 h-4 text-red-600 shrink-0" />
            <h2 className="text-xs sm:text-sm font-extrabold text-slate-900 truncate">
              Giới thiệu Đường Đua Gọi Tên
            </h2>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={handleToggleFormat}
              data-testid="btn-switch-video-format"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 text-[11px] sm:text-xs font-bold transition-colors"
            >
              {isVertical ? (
                <>
                  <Monitor className="w-3.5 h-3.5 text-orange-600 shrink-0" />
                  <span>Xem bản ngang 16:9</span>
                </>
              ) : (
                <>
                  <Smartphone className="w-3.5 h-3.5 text-orange-600 shrink-0" />
                  <span>Xem bản dọc 9:16</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={stopAndClose}
              data-testid="btn-close-intro-modal"
              aria-label="Đóng video giới thiệu"
              className="p-1.5 rounded-xl bg-slate-200/80 hover:bg-slate-300 text-slate-700 hover:text-slate-900 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="bg-slate-950 flex items-center justify-center overflow-hidden">
          <div
            data-testid="intro-video-frame"
            data-format={format}
            className={
              isVertical
                ? 'aspect-[9/16] h-[74dvh] max-h-[82dvh] max-w-full flex items-center justify-center'
                : 'aspect-video w-full max-h-[82dvh] flex items-center justify-center'
            }
          >
            <video
              key={format}
              ref={videoRef}
              data-testid="intro-video-player"
              src={videoSrc}
              controls
              playsInline
              preload="metadata"
              className="w-full h-full object-contain bg-black"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
