import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Flag,
  ListOrdered,
  Pause,
  Play,
  Timer,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { ClassRoom, RaceSettings, RankedRacerSnapshot, Student } from '../types/race';
import { SackRaceEngine } from '../engine/sackRaceEngine';
import { soundEngine } from '../utils/soundEngine';
import { ResultModal } from './ResultModal';

interface RaceScreenProps {
  activeClass: ClassRoom;
  settings: RaceSettings;
  raceKey: number;
  isMuted: boolean;
  onToggleMute: () => void;
  onRecordCalledStudents: (calledStudents: Student[]) => void;
  onNextRace: () => void;
  onBackToSetup: () => void;
}

export const RaceScreen: React.FC<RaceScreenProps> = ({
  activeClass,
  settings,
  raceKey,
  isMuted,
  onToggleMute,
  onRecordCalledStudents,
  onNextRace,
  onBackToSetup,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<SackRaceEngine | null>(null);

  const initialPoolRef = useRef<{ key: number; racers: Student[] } | null>(null);
  if (!initialPoolRef.current || initialPoolRef.current.key !== raceKey) {
    const calledSet = new Set(activeClass.calledIds);
    const available = activeClass.students.filter((s) => !calledSet.has(s.id));
    const racers = available.length > 0 ? available : activeClass.students;
    initialPoolRef.current = {
      key: raceKey,
      racers,
    };
  }

  const raceStudents = initialPoolRef.current.racers;
  const totalClassCount = activeClass.students.length;
  const effectiveCallCount = Math.max(1, Math.min(settings.callCount, raceStudents.length));

  const [paused, setPaused] = useState(false);
  const [remainingSec, setRemainingSec] = useState<number>(settings.duration);
  const [phase, setPhase] = useState<'ready' | 'countdown' | 'racing' | 'finished'>('ready');
  const [rankings, setRankings] = useState<RankedRacerSnapshot[]>([]);
  const [finishedLosers, setFinishedLosers] = useState<Student[] | null>(null);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const recordCalledRef = useRef(onRecordCalledStudents);
  recordCalledRef.current = onRecordCalledStudents;

  const handleTriggerStart = useCallback(() => {
    soundEngine.unlock();
    engineRef.current?.triggerStartCountdown();
    setPhase((prev) => (prev === 'ready' ? 'countdown' : prev));
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || raceStudents.length === 0) return;

    setPaused(false);
    setFinishedLosers(null);
    setPhase('ready');
    setRemainingSec(settings.duration);

    soundEngine.setMusicMode(settings.musicMode);

    const engine = new SackRaceEngine(
      canvas,
      raceStudents,
      effectiveCallCount,
      settings.duration,
      activeClass.secretConfig,
      {
        onCountdownStep: (step) => {
          if (step === 'GO') {
            soundEngine.playStartWhistle();
            soundEngine.startBackgroundMusic();
          } else {
            soundEngine.playCountdownTick(step);
          }
        },
        onBananaSlip: () => {
          soundEngine.playBananaSlip();
        },
        onSprintStart: () => {
          soundEngine.playSprintAlert();
        },
        onHudTick: (snap) => {
          setPhase(snap.phase);
          setRemainingSec(snap.remainingSeconds);
          setRankings(snap.rankings);
        },
        onFinish: (losers, finalRankings) => {
          soundEngine.stopBackgroundMusic();
          soundEngine.playFinishFanfare();
          setRankings(finalRankings);
          setFinishedLosers(losers);
          recordCalledRef.current(losers);
        },
      }
    );

    engineRef.current = engine;
    engine.start();

    const handleResize = () => engine.resize();
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      engine.destroy();
      soundEngine.stopBackgroundMusic();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [raceKey]);

  useEffect(() => {
    if (phase !== 'ready') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        handleTriggerStart();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, handleTriggerStart]);

  const handleTogglePause = () => {
    if (phase === 'ready' || phase === 'finished') return;
    const next = !paused;
    setPaused(next);
    engineRef.current?.setPaused(next);
    if (next) {
      soundEngine.pauseBackgroundMusic();
    } else {
      soundEngine.resumeBackgroundMusic();
    }
  };

  const dangerGroup = phase === 'racing' || phase === 'finished'
    ? rankings.filter((r) => r.isDangerZone)
    : [];
  const currentUncalledCount = Math.max(0, totalClassCount - activeClass.calledIds.length);

  const renderLeaderboardContent = () => (
    <div className="flex flex-col h-full min-h-0">
      <div className="p-3 bg-red-50/80 border-b border-red-200 shrink-0">
        <div className="flex items-center gap-1.5 text-xs font-extrabold text-red-900 mb-1.5">
          <AlertTriangle className="w-3.5 h-3.5 text-red-600 shrink-0" />
          Đang về cuối ({effectiveCallCount})
        </div>
        <div className="space-y-1">
          {dangerGroup.length === 0 ? (
            <div className="text-xs text-slate-500">
              {phase === 'ready' ? 'Đang chờ lệnh Xuất phát...' : 'Đang xuất phát...'}
            </div>
          ) : (
            dangerGroup.map((r) => (
              <div
                key={r.id}
                className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-white border border-red-300 text-xs"
              >
                <span className="font-extrabold text-red-950 truncate">
                  #{r.rank} {r.fullName}
                </span>
                <span className="font-bold text-red-700 tabular-nums shrink-0">
                  {Math.round(r.progress * 100)}%
                </span>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="px-3 py-2 text-[11px] font-bold text-slate-400 uppercase tracking-wider border-b border-slate-100 shrink-0">
        Danh sách đua ({rankings.length})
      </div>

      <div className="flex-1 overflow-y-auto thin-scrollbar p-2 space-y-1">
        {rankings.map((r) => {
          const highlightRed = (phase === 'racing' || phase === 'finished') && r.isDangerZone;
          return (
            <div
              key={r.id}
              className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs ${
                highlightRed
                  ? 'bg-red-50 text-red-950 font-bold border border-red-200'
                  : 'bg-slate-50 text-slate-800 font-medium'
              }`}
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-[11px] font-bold text-slate-400 w-5 shrink-0 tabular-nums">
                  {r.rank}.
                </span>
                <span className="truncate">{r.shortName}</span>
              </div>
              <span className="text-[11px] tabular-nums text-slate-500 shrink-0">
                {Math.round(r.progress * 100)}%
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <div
      data-testid="race-screen"
      className="fixed inset-0 z-40 bg-slate-900 flex flex-col overflow-hidden select-none"
    >
      <header className="bg-white text-slate-900 px-3 sm:px-4 py-2 border-b border-slate-200 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onBackToSetup}
            data-testid="hud-btn-back"
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs sm:text-sm font-bold transition-colors shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Thiết lập</span>
          </button>

          <div className="px-2.5 py-1 rounded-xl bg-slate-100 text-xs font-bold text-slate-700 truncate tabular-nums">
            <span className="hidden md:inline text-slate-900 mr-1">{activeClass.name} •</span>
            <span>
              Còn {currentUncalledCount}/{totalClassCount}
              <span className="hidden sm:inline"> chưa gọi</span>
            </span>
          </div>
        </div>

        <div
          data-testid="hud-timer"
          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl font-black text-sm sm:text-base tabular-nums shrink-0 ${
            remainingSec <= 5 && phase === 'racing'
              ? 'bg-red-600 text-white animate-pulse'
              : 'bg-amber-100 text-amber-950 border border-amber-300'
          }`}
        >
          <Timer className="w-4 h-4 shrink-0" />
          <span>
            {phase === 'ready'
              ? `${settings.duration}s`
              : phase === 'countdown'
              ? 'Chuẩn bị'
              : phase === 'finished'
              ? '0.0s'
              : `${remainingSec.toFixed(1)}s`}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setMobileDrawerOpen(true)}
            data-testid="hud-btn-mobile-rank"
            className="lg:hidden inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-red-50 text-red-700 border border-red-200 text-xs font-bold"
          >
            <ListOrdered className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={handleTogglePause}
            disabled={phase === 'ready' || phase === 'finished'}
            data-testid="hud-btn-pause"
            className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-800 text-xs sm:text-sm font-bold transition-colors"
          >
            {paused ? <Play className="w-4 h-4 fill-current text-emerald-600" /> : <Pause className="w-4 h-4" />}
            <span className="hidden sm:inline">{paused ? 'Tiếp tục' : 'Tạm dừng'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            data-testid="hud-btn-mute"
            className="p-1.5 sm:px-2.5 sm:py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 transition-colors"
            aria-label={isMuted ? 'Bật âm thanh' : 'Tắt âm thanh'}
          >
            {isMuted ? <VolumeX className="w-4 h-4 text-red-600" /> : <Volume2 className="w-4 h-4 text-emerald-600" />}
          </button>
        </div>
      </header>

      <div className="flex-1 flex min-h-0 relative">
        <div className="flex-1 relative min-w-0 h-full">
          <canvas ref={canvasRef} data-testid="race-canvas" className="w-full h-full block" />

          {phase === 'ready' && (
            <div className="absolute inset-0 bg-slate-950/20 flex items-center justify-center p-4">
              <div className="bg-white/95 backdrop-blur-md rounded-3xl border-2 border-amber-200 shadow-2xl px-6 py-5 sm:px-8 sm:py-6 text-center max-w-sm w-full space-y-3.5">
                <div className="text-xs font-extrabold uppercase tracking-wider text-orange-700 bg-orange-50 inline-block px-3 py-1 rounded-full border border-orange-200">
                  {activeClass.name} • {raceStudents.length} học sinh sẵn sàng
                </div>
                <div className="text-sm font-semibold text-slate-600">
                  Các bạn đã vào vạch xuất phát ({settings.duration} giây • gọi {effectiveCallCount} bạn về cuối)
                </div>
                <button
                  type="button"
                  onClick={handleTriggerStart}
                  data-testid="btn-trigger-start-race"
                  className="w-full py-3.5 px-6 rounded-2xl bg-red-600 hover:bg-red-700 active:scale-[0.98] text-white font-black text-lg shadow-lg shadow-red-600/25 inline-flex items-center justify-center gap-2.5 transition-all"
                >
                  <Flag className="w-5 h-5 fill-current" />
                  <span>Xuất phát</span>
                </button>
              </div>
            </div>
          )}

          {dangerGroup.length > 0 && phase === 'racing' && (
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              className="lg:hidden absolute top-2.5 left-2.5 right-2.5 mx-auto max-w-xs bg-white/95 text-slate-900 px-3 py-1 rounded-full text-xs font-bold flex items-center justify-between gap-2 border border-slate-200 shadow-md"
            >
              <span className="text-red-600 shrink-0">Đang cuối:</span>
              <span className="truncate">{dangerGroup.map((d) => d.shortName).join(', ')}</span>
            </button>
          )}

          {paused && phase !== 'finished' && phase !== 'ready' && (
            <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-[1px] flex items-center justify-center">
              <button
                type="button"
                onClick={handleTogglePause}
                className="px-6 py-3.5 rounded-2xl bg-white text-slate-900 font-black text-base shadow-xl inline-flex items-center gap-2"
              >
                <Play className="w-5 h-5 fill-current text-red-600" />
                Tiếp tục
              </button>
            </div>
          )}
        </div>

        <aside className="hidden lg:flex lg:flex-col lg:w-68 xl:w-72 bg-white border-l border-slate-200 h-full shrink-0">
          <div className="px-3.5 py-2.5 border-b border-slate-200">
            <span className="text-sm font-extrabold text-slate-900">Bảng xếp hạng</span>
          </div>
          {renderLeaderboardContent()}
        </aside>
      </div>

      {mobileDrawerOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex flex-col justify-end bg-slate-950/50">
          <div className="flex-1" onClick={() => setMobileDrawerOpen(false)} />
          <div className="bg-white rounded-t-3xl h-[65vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <span className="text-sm font-extrabold text-slate-900">Bảng xếp hạng</span>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                className="p-1.5 rounded-xl bg-slate-100 text-slate-600"
                aria-label="Đóng bảng xếp hạng"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {renderLeaderboardContent()}
          </div>
        </div>
      )}

      {finishedLosers && (
        <ResultModal
          losers={finishedLosers}
          classNameText={activeClass.name}
          remainingAfterThisTurn={currentUncalledCount}
          totalStudents={totalClassCount}
          onNextRace={onNextRace}
          onBackToSetup={onBackToSetup}
        />
      )}
    </div>
  );
};
