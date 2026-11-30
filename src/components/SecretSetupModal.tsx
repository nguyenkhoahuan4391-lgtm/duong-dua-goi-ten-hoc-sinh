import React, { useState } from 'react';
import { Search, Sparkles, X } from 'lucide-react';
import { ClassRoom, SecretConfig } from '../types/race';

interface SecretSetupModalProps {
  isOpen: boolean;
  activeClass: ClassRoom;
  currentCallCount: number;
  onUpdateSecretConfig: (next: SecretConfig) => void;
  onSyncCallCount: (count: number) => void;
  onClose: () => void;
}

export const SecretSetupModal: React.FC<SecretSetupModalProps> = ({
  isOpen,
  activeClass,
  currentCallCount,
  onUpdateSecretConfig,
  onSyncCallCount,
  onClose,
}) => {
  const [query, setQuery] = useState('');

  if (!isOpen) return null;

  const { enabled, selectedIds } = activeClass.secretConfig;
  const selectedSet = new Set(selectedIds);
  const calledSet = new Set(activeClass.calledIds);

  const toggleStudent = (id: string) => {
    const next = new Set(selectedSet);
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    onUpdateSecretConfig({
      enabled: next.size > 0 ? true : false,
      selectedIds: Array.from(next),
    });
  };

  const filtered = activeClass.students.filter((s) =>
    s.fullName.toLocaleLowerCase('vi').includes(query.trim().toLocaleLowerCase('vi'))
  );

  return (
    <div
      data-testid="secret-setup-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-900/45 backdrop-blur-[1px]"
    >
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-xl max-h-[88vh] flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-600" />
            <h2 className="text-base font-extrabold text-slate-900">
              Trò Cưng — {activeClass.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            data-testid="btn-close-secret-modal"
            className="p-1.5 text-slate-500 hover:text-slate-800 bg-slate-100 rounded-xl"
            aria-label="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-2 bg-amber-50/80 border-b border-amber-100 text-xs text-amber-950 leading-relaxed">
          Mẹo chống lộ: Bật <strong>Chế độ trình chiếu</strong> để giấu nút Trò Cưng. Đang chiếu vẫn chọn ngầm được bằng <strong>Alt + Click</strong> vào tên (PC) hoặc <strong>nhấn giữ 1 giây vào STT</strong> (ĐT). Phím tắt mở bảng: <strong>Alt + T</strong>.
        </div>

        <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-3 flex-1 min-w-[210px]">
            <label className="inline-flex items-center gap-2 cursor-pointer select-none shrink-0">
              <input
                type="checkbox"
                checked={enabled}
                onChange={(e) =>
                  onUpdateSecretConfig({
                    enabled: e.target.checked,
                    selectedIds,
                  })
                }
                data-testid="checkbox-secret-enabled"
                className="w-4 h-4 rounded accent-slate-900"
              />
              <span className="text-sm font-bold text-slate-900">Áp dụng</span>
            </label>

            <div className="relative flex-1 max-w-[220px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Tìm tên..."
                data-testid="input-secret-search"
                className="w-full pl-8 pr-2.5 py-1.5 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-700"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              onUpdateSecretConfig({
                enabled: false,
                selectedIds: [],
              })
            }
            disabled={selectedSet.size === 0}
            data-testid="btn-secret-clear-all"
            className="text-xs font-bold text-slate-600 hover:text-red-700 disabled:opacity-40 underline"
          >
            Bỏ chọn hết
          </button>
        </div>

        <div className="flex-1 overflow-y-auto thin-scrollbar p-4">
          {filtered.length === 0 ? (
            <div className="text-center py-8 text-sm text-slate-500">Không tìm thấy học sinh.</div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {filtered.map((stu) => {
                const isChecked = selectedSet.has(stu.id);
                const isCalled = calledSet.has(stu.id);
                return (
                  <label
                    key={stu.id}
                    className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs sm:text-sm cursor-pointer select-none transition-colors ${
                      isChecked
                        ? 'bg-amber-50 text-amber-950 border-amber-400 font-bold'
                        : 'bg-white hover:bg-slate-50 text-slate-800 border-slate-200 font-medium'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleStudent(stu.id)}
                        className="w-4 h-4 rounded accent-amber-600 shrink-0"
                      />
                      <span className="truncate">{stu.fullName}</span>
                    </div>
                    {isCalled && (
                      <span className="text-[10px] text-slate-400 shrink-0">đã gọi</span>
                    )}
                  </label>
                );
              })}
            </div>
          )}
        </div>

        <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap text-xs text-slate-600">
            <span>
              {selectedSet.size === 0
                ? 'Chưa chọn ai → Random công bằng 100% cả lớp.'
                : `Đã chọn ${selectedSet.size} Trò Cưng (tự lưu theo lớp).`}
            </span>
            {selectedSet.size > 0 && selectedSet.size <= 10 && currentCallCount !== selectedSet.size && (
              <button
                type="button"
                onClick={() => onSyncCallCount(selectedSet.size)}
                data-testid="btn-sync-call-count"
                className="font-bold text-red-700 hover:text-red-800 underline"
              >
                Gọi cả {selectedSet.size} bạn lượt này
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            data-testid="btn-done-secret-modal"
            className="px-4 py-1.5 text-xs sm:text-sm font-bold bg-slate-900 hover:bg-slate-800 text-white rounded-xl shrink-0"
          >
            Lưu & Đóng
          </button>
        </div>
      </div>
    </div>
  );
};
