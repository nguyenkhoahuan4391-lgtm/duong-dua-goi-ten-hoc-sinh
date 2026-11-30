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
  const [sourceIdx, setSourceIdx] = useState<number>(0);
  const [loadFailed, setLoadFailed] = useState<boolean>(false);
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

  // Re-sync format with current viewport/orientation whenever modal opens or device rotates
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

  // ESC key closes modal and stops audio immediately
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

  // Reset fallback index whenever modal opens or aspect format switches
  useEffect(() => {
    if (!isOpen) return;
    setSourceIdx(0);
    setLoadFailed(false);
  }, [isOpen, format]);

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
  const fileName = isVertical ? 'intro-9x16.mp4' : 'intro-16x9.mp4';
  const isFileProtocol = typeof window !== 'undefined' && window.location.protocol === 'file:';
  const candidateSources = isFileProtocol
    ? [
        `./public/videos/${fileName}`,
        `./videos/${fileName}`,
        `https://raw.githubusercontent.com/nguyenkhoahuan4391-lgtm/duong-dua-goi-ten-hoc-sinh/main/videos/${fileName}`,
        `https://raw.githubusercontent.com/nguyenkhoahuan4391-lgtm/duong-dua-goi-ten-hoc-sinh/gh-pages/videos/${fileName}`,
      ]
    : [
        `./videos/${fileName}`,
        `./public/videos/${fileName}`,
        `https://raw.githubusercontent.com/nguyenkhoahuan4391-lgtm/duong-dua-goi-ten-hoc-sinh/main/videos/${fileName}`,
        `https://raw.githubusercontent.com/nguyenkhoahuan4391-lgtm/duong-dua-goi-ten-hoc-sinh/gh-pages/videos/${fileName}`,
      ];
  const videoSrc = candidateSources[Math.min(sourceIdx, candidateSources.length - 1)];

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
        {/* Compact Modal Header */}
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

        {/* Adaptive Video Player Container */}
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
            {loadFailed ? (
              <div className="p-6 text-center text-slate-300 text-xs sm:text-sm max-w-md space-y-2">
                <p className="font-bold text-white">Đang đồng bộ tệp video giới thiệu ({format})</p>
                <p className="text-slate-400">
                  Tệp <code className="text-orange-300">{fileName}</code> chưa được tải lên thư mục{' '}
                  <code className="text-orange-300">videos/</code> trên kho lưu trữ.
                </p>
              </div>
            ) : (
              <video
                key={`${format}-${sourceIdx}`}
                ref={videoRef}
                data-testid="intro-video-player"
                src={videoSrc}
                controls
                playsInline
                preload="metadata"
                onError={() => {
                  if (sourceIdx + 1 < candidateSources.length) {
                    setSourceIdx((prev) => prev + 1);
                  } else {
                    setLoadFailed(true);
                  }
                }}
                className="w-full h-full object-contain bg-black"
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
