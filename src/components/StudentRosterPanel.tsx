import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  ClipboardPaste,
  FileDown,
  FileSpreadsheet,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { ClassRoom } from '../types/race';
import { downloadSampleExcel, ExcelParseResult, parseStudentSpreadsheet } from '../utils/excelParser';

interface StudentRosterPanelProps {
  activeClass: ClassRoom;
  presentationMode: boolean;
  onReplaceStudents: (names: string[]) => void;
  onAppendStudents: (names: string[]) => void;
  onRemoveStudent: (studentId: string) => void;
  onToggleCalledStudent: (studentId: string) => void;
  onSilentToggleSecret: (studentId: string) => void;
  onResetRound: () => void;
  onClearAllStudents: () => void;
  onOpenSecretSetup: () => void;
}

export const StudentRosterPanel: React.FC<StudentRosterPanelProps> = ({
  activeClass,
  presentationMode,
  onReplaceStudents,
  onAppendStudents,
  onRemoveStudent,
  onToggleCalledStudent,
  onSilentToggleSecret,
  onResetRound,
  onClearAllStudents,
  onOpenSecretSetup,
}) => {
  const [dragActive, setDragActive] = useState(false);
  const [excelPreview, setExcelPreview] = useState<(ExcelParseResult & { fileName: string }) | null>(null);
  const [excelError, setExcelError] = useState<string | null>(null);

  const [singleName, setSingleName] = useState('');
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const longPressTimerRef = useRef<number | null>(null);

  const totalCount = activeClass.students.length;
  const calledSet = new Set(activeClass.calledIds);
  const uncalledCount = Math.max(0, totalCount - calledSet.size);

  const secretEnabled = activeClass.secretConfig.enabled;
  const secretSet = new Set(activeClass.secretConfig.selectedIds);
  const activeSecretCount = secretEnabled ? secretSet.size : 0;

  const clearLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const startLongPress = (studentId: string) => {
    clearLongPress();
    longPressTimerRef.current = window.setTimeout(() => {
      longPressTimerRef.current = null;
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        try {
          navigator.vibrate(15);
        } catch {}
      }
      onSilentToggleSecret(studentId);
    }, 650);
  };

  const handleSpreadsheetFile = async (file: File) => {
    setExcelError(null);
    try {
      const buffer = await file.arrayBuffer();
      const parsed = parseStudentSpreadsheet(buffer, file.name);
      if (parsed.names.length === 0) {
        setExcelError('Không tìm thấy tên học sinh hợp lệ. Hãy kiểm tra lại file hoặc tải File mẫu.');
        setExcelPreview(null);
        return;
      }
      setExcelPreview({ ...parsed, fileName: file.name });
    } catch {
      setExcelError('Không đọc được file. Vui lòng chọn .xlsx, .xls hoặc .csv.');
      setExcelPreview(null);
    }
  };

  const handleQuickAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = singleName.trim().replace(/\s+/g, ' ');
    if (!cleaned) return;
    onAppendStudents([cleaned]);
    setSingleName('');
  };

  const parseManualLines = (raw: string): string[] =>
    raw
      .split(/\r?\n/)
      .map((line) => line.replace(/^\s*\d+\s*[.):-]?\s*/, '').replace(/\s+/g, ' ').trim())
      .filter((line) => line.length >= 2);

  const filteredStudents = activeClass.students.filter((s) =>
    s.fullName.toLocaleLowerCase('vi').includes(searchQuery.trim().toLocaleLowerCase('vi'))
  );

  return (
    <section
      onDragOver={(e) => {
        e.preventDefault();
        setDragActive(true);
      }}
      onDragLeave={() => setDragActive(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragActive(false);
        const file = e.dataTransfer.files?.[0];
        if (file) void handleSpreadsheetFile(file);
      }}
      className={`bg-white rounded-2xl border shadow-sm p-4 sm:p-5 space-y-4 transition-colors ${
        dragActive ? 'border-emerald-500 ring-2 ring-emerald-200' : 'border-slate-200'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5 pb-3.5 border-b border-slate-100">
        <div className="flex items-center gap-2.5 flex-wrap">
          <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">{activeClass.name}</h2>
          <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 tabular-nums">
            Còn {uncalledCount}/{totalCount} chưa gọi
          </span>
        </div>

        <button
          type="button"
          onClick={onResetRound}
          disabled={calledSet.size === 0}
          data-testid="btn-reset-round"
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
            calledSet.size > 0
              ? 'bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-300'
              : 'bg-slate-50 text-slate-400 border-slate-200 cursor-not-allowed'
          }`}
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Làm mới vòng ({calledSet.size})
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 px-3 py-2.5 rounded-xl border border-slate-200/80">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            data-testid="btn-excel-upload"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold bg-emerald-700 hover:bg-emerald-800 text-white shadow-sm transition-colors"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Nhập Excel (.xlsx / .csv)
          </button>

          <button
            type="button"
            onClick={downloadSampleExcel}
            data-testid="btn-download-sample-excel"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 transition-colors"
          >
            <FileDown className="w-3.5 h-3.5 text-emerald-700" />
            File mẫu
          </button>

          <button
            type="button"
            onClick={() => setPasteOpen((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-colors ${
              pasteOpen
                ? 'bg-slate-800 text-white border-slate-800'
                : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-300'
            }`}
          >
            <ClipboardPaste className="w-3.5 h-3.5" />
            Dán danh sách
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv,.txt"
            data-testid="excel-file-input"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleSpreadsheetFile(f);
              e.target.value = '';
            }}
            className="hidden"
          />
        </div>

        {!presentationMode && (
          <button
            type="button"
            onClick={onOpenSecretSetup}
            data-testid="btn-open-secret"
            className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-xl border transition-colors ${
              activeSecretCount > 0
                ? 'bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-300'
                : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-300'
            }`}
          >
            <Sparkles className={`w-3.5 h-3.5 ${activeSecretCount > 0 ? 'text-amber-600' : 'text-slate-400'}`} />
            <span>Trò Cưng{activeSecretCount > 0 ? ` (${activeSecretCount})` : ''}</span>
          </button>
        )}
      </div>

      {excelError && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-800 flex items-center justify-between gap-2">
          <span>{excelError}</span>
          <button type="button" onClick={() => setExcelError(null)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {excelPreview && (
        <div
          data-testid="excel-preview-box"
          className="bg-emerald-50/60 rounded-xl border border-emerald-300 p-3.5 space-y-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs sm:text-sm font-extrabold text-slate-900">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                Đọc được {excelPreview.names.length} học sinh ({excelPreview.detectedMode}
                {excelPreview.duplicatesRemoved > 0 ? `, đã lọc ${excelPreview.duplicatesRemoved} trùng` : ''})
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setExcelPreview(null)}
                className="px-2.5 py-1.5 text-xs font-bold text-slate-600 bg-white border border-slate-200 rounded-lg"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() => {
                  onAppendStudents(excelPreview.names);
                  setExcelPreview(null);
                }}
                data-testid="btn-excel-append"
                className="px-3 py-1.5 text-xs font-bold text-emerald-900 bg-emerald-100 hover:bg-emerald-200 rounded-lg"
              >
                Gộp thêm
              </button>
              <button
                type="button"
                onClick={() => {
                  onReplaceStudents(excelPreview.names);
                  setExcelPreview(null);
                }}
                data-testid="btn-excel-replace"
                className="px-3 py-1.5 text-xs font-extrabold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg"
              >
                Thay thế lớp ({excelPreview.names.length})
              </button>
            </div>
          </div>

          <div className="max-h-24 overflow-y-auto thin-scrollbar flex flex-wrap gap-1 p-2 bg-white rounded-lg border border-emerald-200/80">
            {excelPreview.names.map((n, idx) => (
              <span key={`${n}-${idx}`} className="text-xs text-slate-700 bg-slate-50 px-2 py-0.5 rounded border border-slate-200">
                {idx + 1}. {n}
              </span>
            ))}
          </div>
        </div>
      )}

      {pasteOpen && (
        <div className="bg-slate-50 rounded-xl border border-slate-200 p-3 space-y-2">
          <textarea
            rows={4}
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            placeholder={'Dán mỗi học sinh 1 dòng...\nNguyễn Văn An\nTrần Thị Bình'}
            className="w-full p-2.5 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-600"
          />
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-500 tabular-nums">
              {parseManualLines(pasteText).length} học sinh
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPasteOpen(false)}
                className="px-2.5 py-1.5 text-xs font-bold text-slate-600 bg-white border border-slate-300 rounded-lg"
              >
                Đóng
              </button>
              <button
                type="button"
                onClick={() => {
                  const list = parseManualLines(pasteText);
                  if (list.length) onAppendStudents(list);
                  setPasteText('');
                  setPasteOpen(false);
                }}
                className="px-3 py-1.5 text-xs font-bold text-slate-800 bg-slate-200 hover:bg-slate-300 rounded-lg"
              >
                Thêm nối tiếp
              </button>
              <button
                type="button"
                onClick={() => {
                  const list = parseManualLines(pasteText);
                  if (list.length) onReplaceStudents(list);
                  setPasteText('');
                  setPasteOpen(false);
                }}
                className="px-3 py-1.5 text-xs font-bold text-white bg-red-600 hover:bg-red-700 rounded-lg"
              >
                Thay thế lớp
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
        <form onSubmit={handleQuickAdd} className="flex-1 flex gap-1.5">
          <input
            type="text"
            value={singleName}
            onChange={(e) => setSingleName(e.target.value)}
            placeholder="Thêm nhanh học sinh..."
            data-testid="input-quick-add-student"
            className="flex-1 min-w-0 px-3 py-2 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-600"
          />
          <button
            type="submit"
            data-testid="btn-quick-add-student"
            className="inline-flex items-center gap-1 px-3.5 py-2 text-xs font-bold bg-slate-900 hover:bg-slate-800 text-white rounded-xl shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Thêm
          </button>
        </form>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-44">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`Tìm (${totalCount})...`}
              className="w-full pl-8 pr-2.5 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-red-600"
            />
          </div>

          {totalCount > 0 && (
            confirmClearAll ? (
              <div className="inline-flex items-center gap-1 bg-red-50 border border-red-200 px-2 py-1.5 rounded-xl shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    onClearAllStudents();
                    setConfirmClearAll(false);
                  }}
                  className="px-2 py-0.5 text-xs font-bold bg-red-600 text-white rounded"
                >
                  Xóa hết
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClearAll(false)}
                  className="px-1.5 py-0.5 text-xs font-semibold text-slate-600"
                >
                  Hủy
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClearAll(true)}
                title="Xóa hết danh sách lớp"
                className="p-2 text-slate-400 hover:text-red-600 rounded-xl hover:bg-slate-100 shrink-0"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )
          )}
        </div>
      </div>

      {totalCount === 0 ? (
        <div className="text-center py-8 px-4 bg-slate-50 rounded-xl border border-slate-200 text-xs sm:text-sm text-slate-500">
          Chưa có học sinh. Bấm <strong>Nhập Excel</strong> hoặc thêm tên ở trên.
        </div>
      ) : (
        <div className="max-h-[380px] overflow-y-auto thin-scrollbar grid grid-cols-1 md:grid-cols-2 lg:grid-cols-1 2xl:grid-cols-2 gap-1.5 pr-0.5">
          {filteredStudents.map((stu) => {
            const idx = activeClass.students.findIndex((s) => s.id === stu.id);
            const isCalled = calledSet.has(stu.id);
            const isSecretPicked = secretEnabled && secretSet.has(stu.id);

            return (
              <div
                key={stu.id}
                data-testid={`student-row-${stu.id}`}
                onClick={(e) => {
                  if (e.altKey) {
                    e.preventDefault();
                    onSilentToggleSecret(stu.id);
                  }
                }}
                className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-sm transition-colors ${
                  isCalled
                    ? 'bg-slate-50 border-slate-200 text-slate-400'
                    : !presentationMode && isSecretPicked
                    ? 'bg-amber-50/50 border-amber-300 text-slate-900'
                    : 'bg-white border-slate-200 hover:border-slate-300 text-slate-900'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    data-testid={`student-stt-${idx + 1}`}
                    onPointerDown={() => startLongPress(stu.id)}
                    onPointerUp={clearLongPress}
                    onPointerLeave={clearLongPress}
                    onPointerCancel={clearLongPress}
                    className={`text-xs font-bold w-6 shrink-0 tabular-nums select-none cursor-default ${
                      presentationMode
                        ? isSecretPicked
                          ? 'text-slate-600'
                          : 'text-slate-400'
                        : isSecretPicked
                        ? 'text-amber-600'
                        : 'text-slate-400'
                    }`}
                  >
                    {idx + 1}
                    {isSecretPicked && presentationMode ? ':' : '.'}
                  </span>
                  <span className={`font-semibold truncate select-none ${isCalled ? 'line-through' : ''}`}>
                    {stu.fullName}
                  </span>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={(e) => {
                      if (e.altKey) return;
                      onToggleCalledStudent(stu.id);
                    }}
                    className={`px-2 py-0.5 rounded-md text-[11px] font-bold transition-colors ${
                      isCalled
                        ? 'bg-amber-100 text-amber-900 hover:bg-amber-200'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {isCalled ? 'Đã gọi' : 'Chưa gọi'}
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      if (e.altKey) return;
                      onRemoveStudent(stu.id);
                    }}
                    className="p-1 text-slate-400 hover:text-red-600 rounded-lg"
                    aria-label={`Xóa ${stu.fullName}`}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
