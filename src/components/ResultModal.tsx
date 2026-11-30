import React, { useEffect } from 'react';
import confetti from 'canvas-confetti';
import { ArrowLeft, Play, Sparkles, Trophy } from 'lucide-react';
import { Student } from '../types/race';

interface ResultModalProps {
  losers: Student[];
  classNameText: string;
  remainingAfterThisTurn: number;
  totalStudents: number;
  onNextRace: () => void;
  onBackToSetup: () => void;
}

export const ResultModal: React.FC<ResultModalProps> = ({
  losers,
  classNameText,
  remainingAfterThisTurn,
  totalStudents,
  onNextRace,
  onBackToSetup,
}) => {
  useEffect(() => {
    try {
      void confetti({
        particleCount: 85,
        spread: 75,
        origin: { y: 0.58 },
      });
    } catch {}
  }, []);

  return (
    <div
      data-testid="result-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/65 backdrop-blur-sm"
    >
      <div className="bg-white rounded-3xl border-2 border-amber-300 shadow-2xl w-full max-w-xl overflow-hidden">
        <div className="bg-gradient-to-r from-red-600 via-orange-600 to-amber-500 px-6 py-5 text-center text-white relative">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 text-xs font-extrabold mb-2">
            <Sparkles className="w-3.5 h-3.5" />
            KẾT QUẢ LƯỢT ĐUA • {classNameText}
          </div>
          <h2 className="text-xl sm:text-2xl font-black leading-tight">
            Xin mời {losers.length > 1 ? `${losers.length} bạn về cuối` : 'bạn về cuối'} lên bảng!
          </h2>
        </div>

        <div className="p-5 sm:p-7 space-y-5">
          <div className="space-y-2.5 max-h-64 overflow-y-auto thin-scrollbar">
            {losers.map((stu, idx) => (
              <div
                key={stu.id}
                data-testid="called-student-card"
                className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-amber-50 border-2 border-amber-300 shadow-sm"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-red-600 text-white font-black text-base flex items-center justify-center shrink-0">
                    {losers.length > 1 ? idx + 1 : <Trophy className="w-5 h-5" />}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-orange-800">Về đích cuối cùng</div>
                    <div className="text-xl sm:text-2xl font-black text-slate-900 truncate">
                      {stu.fullName}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="text-center text-xs sm:text-sm font-semibold text-slate-600 bg-slate-100 py-2.5 px-4 rounded-xl tabular-nums">
            Sau lượt này còn <strong>{remainingAfterThisTurn}/{totalStudents}</strong> bạn chưa gọi trong vòng.
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              onClick={onBackToSetup}
              data-testid="btn-back-to-setup"
              className="inline-flex items-center justify-center gap-2 py-3.5 px-4 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-extrabold text-sm sm:text-base transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              Quay lại thiết lập
            </button>

            <button
              type="button"
              onClick={onNextRace}
              data-testid="btn-next-race"
              className="inline-flex items-center justify-center gap-2 py-3.5 px-4 rounded-2xl bg-red-600 hover:bg-red-700 text-white font-extrabold text-sm sm:text-base shadow-lg shadow-red-600/20 transition-colors"
            >
              <Play className="w-4 h-4 fill-current" />
              {remainingAfterThisTurn > 0 ? 'Đua lượt tiếp theo' : 'Làm mới vòng & Đua tiếp'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
