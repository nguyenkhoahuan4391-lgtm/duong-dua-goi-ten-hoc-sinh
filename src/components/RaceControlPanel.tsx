import React, { useRef } from 'react';
import { Minus, Music, Play, Plus, RotateCcw, Timer, Upload, VolumeX } from 'lucide-react';
import { MusicMode, RaceDuration, RaceSettings } from '../types/race';

interface RaceControlPanelProps {
  settings: RaceSettings;
  totalStudents: number;
  uncalledCount: number;
  customMusicName: string | null;
  onUpdateSettings: (partial: Partial<RaceSettings>) => void;
  onSelectCustomMusic: (file: File) => void;
  onStartRace: () => void;
  onResetAndStartRace: () => void;
}

const DURATION_OPTIONS: { value: RaceDuration; label: string }[] = [
  { value: 10, label: '10 giây' },
  { value: 20, label: '20 giây' },
  { value: 30, label: '30 giây' },
];

export const RaceControlPanel: React.FC<RaceControlPanelProps> = ({
  settings,
  totalStudents,
  uncalledCount,
  customMusicName,
  onUpdateSettings,
  onSelectCustomMusic,
  onStartRace,
  onResetAndStartRace,
}) => {
  const mp3InputRef = useRef<HTMLInputElement>(null);

  const maxCallAllowed = Math.max(
    1,
    uncalledCount > 0 ? Math.min(10, uncalledCount) : Math.min(10, totalStudents)
  );
  const effectiveCallCount = Math.min(settings.callCount, maxCallAllowed);

  const handleMusicModeClick = (mode: MusicMode) => {
    if (mode === 'custom' && !customMusicName) {
      mp3InputRef.current?.click();
      return;
    }
    onUpdateSettings({ musicMode: mode });
  };

  return (
    <aside className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5 space-y-5 lg:sticky lg:top-6">
      <h2 className="text-lg font-extrabold text-slate-900 pb-3 border-b border-slate-100">
        Thiết lập cuộc đua
      </h2>

      <div className="space-y-2">
        <label className="block text-sm font-bold text-slate-700">
          Số bạn về cuối được gọi
        </label>
        <div className="flex items-center justify-between bg-slate-50 border border-slate-200 rounded-xl p-2">
          <button
            type="button"
            onClick={() => onUpdateSettings({ callCount: Math.max(1, effectiveCallCount - 1) })}
            disabled={effectiveCallCount <= 1}
            data-testid="stepper-minus"
            aria-label="Giảm"
            className="w-11 h-11 rounded-xl bg-white border border-slate-300 flex items-center justify-center text-slate-800 hover:bg-slate-100 disabled:opacity-40 active:scale-95 transition-all"
          >
            <Minus className="w-4 h-4" />
          </button>

          <span
            data-testid="stepper-value"
            className="text-3xl font-black text-red-600 tabular-nums"
          >
            {effectiveCallCount}
          </span>

          <button
            type="button"
            onClick={() =>
              onUpdateSettings({ callCount: Math.min(maxCallAllowed, effectiveCallCount + 1) })
            }
            disabled={effectiveCallCount >= maxCallAllowed}
            data-testid="stepper-plus"
            aria-label="Tăng"
            className="w-11 h-11 rounded-xl bg-white border border-slate-300 flex items-center justify-center text-slate-800 hover:bg-slate-100 disabled:opacity-40 active:scale-95 transition-all"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="space-y-2">
        <label className="flex items-center gap-1.5 text-sm font-bold text-slate-700">
          <Timer className="w-4 h-4 text-orange-600" />
          Thời lượng
        </label>
        <div className="grid grid-cols-3 gap-2">
          {DURATION_OPTIONS.map((opt) => {
            const active = settings.duration === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => onUpdateSettings({ duration: opt.value })}
                data-testid={`duration-${opt.value}`}
                className={`py-2.5 px-2 rounded-xl border text-xs sm:text-sm font-extrabold text-center tabular-nums transition-all ${
                  active
                    ? 'bg-orange-50 border-orange-500 ring-1 ring-orange-500 text-orange-950'
                    : 'bg-white border-slate-200 hover:border-slate-300 text-slate-700'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label className="flex items-center gap-1.5 text-sm font-bold text-slate-700">
            <Music className="w-4 h-4 text-red-600" />
            Nhạc nền
          </label>
          <button
            type="button"
            onClick={() => mp3InputRef.current?.click()}
            className="inline-flex items-center gap-1 text-xs font-bold text-red-700 hover:text-red-800"
          >
            <Upload className="w-3.5 h-3.5" />
            Chọn file .mp3
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => handleMusicModeClick('cheerful')}
            className={`flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border text-xs sm:text-sm font-bold transition-all ${
              settings.musicMode === 'cheerful'
                ? 'bg-red-50 border-red-500 text-red-950 ring-1 ring-red-500'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Music className="w-3.5 h-3.5 text-red-600 shrink-0" />
            Vui nhộn
          </button>

          <button
            type="button"
            onClick={() => handleMusicModeClick('off')}
            className={`flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border text-xs sm:text-sm font-bold transition-all ${
              settings.musicMode === 'off'
                ? 'bg-slate-800 border-slate-800 text-white'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <VolumeX className="w-3.5 h-3.5 shrink-0" />
            Tắt nhạc
          </button>
        </div>

        {customMusicName && (
          <button
            type="button"
            onClick={() => onUpdateSettings({ musicMode: 'custom' })}
            className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs font-bold ${
              settings.musicMode === 'custom'
                ? 'bg-emerald-50 border-emerald-500 text-emerald-950'
                : 'bg-slate-50 border-slate-200 text-slate-600'
            }`}
          >
            <span className="truncate">{customMusicName}</span>
            <span className="shrink-0 text-[11px]">Đang dùng</span>
          </button>
        )}

        <input
          ref={mp3InputRef}
          type="file"
          accept=".mp3,audio/*"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onSelectCustomMusic(file);
            e.target.value = '';
          }}
          className="hidden"
        />
      </div>

      <div className="pt-1">
        {totalStudents === 0 ? (
          <button
            type="button"
            disabled
            className="w-full py-3.5 px-4 rounded-2xl bg-slate-200 text-slate-500 font-extrabold text-sm cursor-not-allowed"
          >
            Chưa có học sinh
          </button>
        ) : uncalledCount === 0 ? (
          <button
            type="button"
            onClick={onResetAndStartRace}
            data-testid="btn-reset-and-start-race"
            className="w-full py-3.5 px-4 rounded-2xl bg-amber-600 hover:bg-amber-700 text-white font-extrabold text-base shadow-md flex items-center justify-center gap-2 transition-all"
          >
            <RotateCcw className="w-5 h-5" />
            Làm mới vòng & Đua
          </button>
        ) : (
          <button
            type="button"
            onClick={onStartRace}
            data-testid="btn-start-race"
            className="w-full py-3.5 px-4 rounded-2xl bg-red-600 hover:bg-red-700 active:scale-[0.99] text-white font-extrabold text-base shadow-md shadow-red-600/15 flex items-center justify-center gap-2 transition-all"
          >
            <Play className="w-5 h-5 fill-current" />
            <span>Vào đường đua ({uncalledCount} bạn)</span>
          </button>
        )}
      </div>
    </aside>
  );
};
