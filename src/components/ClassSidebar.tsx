import React, { useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  Download,
  Edit3,
  FolderUp,
  Monitor,
  PlayCircle,
  Plus,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { ClassRoom } from '../types/race';
import { BrandLogo } from './BrandLogo';

interface ClassSidebarProps {
  classes: ClassRoom[];
  activeClassId: string;
  presentationMode: boolean;
  secretActiveCount: number;
  onTogglePresentationMode: () => void;
  onSelectClass: (id: string) => void;
  onCreateClass: (name: string) => void;
  onRenameClass: (id: string, newName: string) => void;
  onDeleteClass: (id: string) => void;
  onExportBackup: () => void;
  onImportBackup: (file: File) => void;
  onOpenSecretSetup: () => void;
  onOpenIntroVideo: () => void;
}

export const ClassSidebar: React.FC<ClassSidebarProps> = ({
  classes,
  activeClassId,
  presentationMode,
  secretActiveCount,
  onTogglePresentationMode,
  onSelectClass,
  onCreateClass,
  onRenameClass,
  onDeleteClass,
  onExportBackup,
  onImportBackup,
  onOpenSecretSetup,
  onOpenIntroVideo,
}) => {
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newClassName, setNewClassName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const desktopImportRef = useRef<HTMLInputElement>(null);
  const mobileImportRef = useRef<HTMLInputElement>(null);

  const activeClass = classes.find((c) => c.id === activeClassId) ?? classes[0];

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newClassName.trim();
    if (!trimmed) return;
    onCreateClass(trimmed);
    setNewClassName('');
    setCreating(false);
  };

  const handleRenameSubmit = (id: string) => {
    const trimmed = editingName.trim();
    if (trimmed) onRenameClass(id, trimmed);
    setEditingId(null);
    setEditingName('');
  };

  const renderClassList = (isMobile = false) => (
    <div className="flex flex-col h-full">
      <div className="mb-3">
        <button
          type="button"
          onClick={onTogglePresentationMode}
          data-testid={isMobile ? 'mobile-sheet-presentation-btn' : 'desktop-presentation-btn'}
          className={`w-full flex items-center justify-between px-3 py-2 rounded-xl border text-xs font-bold transition-all ${
            presentationMode
              ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
              : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700'
          }`}
        >
          <span className="inline-flex items-center gap-1.5">
            <Monitor className={`w-3.5 h-3.5 ${presentationMode ? 'text-emerald-600' : 'text-slate-500'}`} />
            Chế độ trình chiếu
          </span>
          <span
            className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold ${
              presentationMode ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-600'
            }`}
          >
            {presentationMode ? 'ĐANG BẬT' : 'TẮT'}
          </span>
        </button>
      </div>

      <div className="flex items-center justify-between mb-2.5">
        <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
          Lớp học ({classes.length})
        </span>
        {!creating && (
          <button
            type="button"
            onClick={() => {
              setCreating(true);
              setNewClassName('');
            }}
            data-testid={isMobile ? 'mobile-btn-new-class' : 'desktop-btn-new-class'}
            className="inline-flex items-center gap-1 text-xs font-bold text-red-700 bg-red-50 hover:bg-red-100 px-2.5 py-1 rounded-lg transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            Tạo lớp
          </button>
        )}
      </div>

      {creating && (
        <form onSubmit={handleCreateSubmit} className="mb-3 bg-slate-50 p-2 rounded-xl border border-slate-200">
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              value={newClassName}
              onChange={(e) => setNewClassName(e.target.value)}
              placeholder="Tên lớp (VD: 12A1)..."
              autoFocus
              data-testid={isMobile ? 'mobile-input-new-class-name' : 'desktop-input-new-class-name'}
              className="flex-1 min-w-0 px-2.5 py-1.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-600"
            />
            <button
              type="submit"
              data-testid={isMobile ? 'mobile-btn-confirm-new-class' : 'desktop-btn-confirm-new-class'}
              className="p-1.5 bg-red-600 text-white rounded-lg hover:bg-red-700"
              title="Lưu"
            >
              <Check className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setCreating(false)}
              className="p-1.5 bg-white text-slate-600 border border-slate-300 rounded-lg"
              title="Hủy"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </form>
      )}

      <div className="flex-1 overflow-y-auto thin-scrollbar space-y-1.5 pr-0.5">
        {classes.map((cls) => {
          const isActive = cls.id === activeClass?.id;
          const remaining = Math.max(0, cls.students.length - cls.calledIds.length);
          const isEditing = editingId === cls.id;
          const isConfirmingDelete = confirmDeleteId === cls.id;

          return (
            <div
              key={cls.id}
              className={`rounded-xl border transition-all ${
                isActive
                  ? 'bg-red-50/80 border-red-300 shadow-sm'
                  : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50'
              }`}
            >
              {isEditing ? (
                <div className="p-2 flex items-center gap-1.5">
                  <input
                    type="text"
                    value={editingName}
                    onChange={(e) => setEditingName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleRenameSubmit(cls.id);
                      if (e.key === 'Escape') setEditingId(null);
                    }}
                    autoFocus
                    className="flex-1 min-w-0 px-2 py-1 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-600"
                  />
                  <button
                    type="button"
                    onClick={() => handleRenameSubmit(cls.id)}
                    className="p-1.5 bg-red-600 text-white rounded-lg"
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingId(null)}
                    className="p-1.5 bg-slate-200 text-slate-700 rounded-lg"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : isConfirmingDelete ? (
                <div className="p-2.5 flex items-center justify-between gap-2 bg-red-50 rounded-xl">
                  <span className="text-xs font-bold text-red-900 truncate">Xóa "{cls.name}"?</span>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteClass(cls.id);
                        setConfirmDeleteId(null);
                      }}
                      className="px-2 py-1 text-xs font-bold bg-red-600 text-white rounded-md"
                    >
                      Xóa
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="px-2 py-1 text-xs font-semibold bg-white text-slate-700 border border-slate-300 rounded-md"
                    >
                      Hủy
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between px-3 py-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onSelectClass(cls.id);
                      if (isMobile) setMobileSheetOpen(false);
                    }}
                    className="flex-1 min-w-0 text-left"
                  >
                    <div className={`font-bold text-sm truncate ${isActive ? 'text-red-950' : 'text-slate-800'}`}>
                      {cls.name}
                    </div>
                    <div className="text-xs text-slate-500 tabular-nums">
                      {cls.students.length} HS • Còn {remaining}
                    </div>
                  </button>

                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(cls.id);
                        setEditingName(cls.name);
                        setConfirmDeleteId(null);
                      }}
                      className="p-1.5 text-slate-400 hover:text-slate-800 rounded-lg"
                      title="Đổi tên"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    {classes.length > 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmDeleteId(cls.id);
                          setEditingId(null);
                        }}
                        className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg"
                        title="Xóa lớp"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="pt-3 mt-3 border-t border-slate-200 space-y-2">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onExportBackup}
            className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            Sao lưu
          </button>
          <button
            type="button"
            onClick={() => (isMobile ? mobileImportRef.current?.click() : desktopImportRef.current?.click())}
            className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors"
          >
            <FolderUp className="w-3.5 h-3.5" />
            Khôi phục
          </button>
          <input
            ref={isMobile ? mobileImportRef : desktopImportRef}
            type="file"
            accept=".json,application/json"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onImportBackup(f);
              e.target.value = '';
            }}
            className="hidden"
          />
        </div>

        <div className="pt-1 flex items-center justify-between min-h-[24px]">
          <span className="text-[11px] text-slate-400">Đồng bộ JSON</span>
          {!presentationMode && (
            <button
              type="button"
              onClick={() => {
                if (isMobile) setMobileSheetOpen(false);
                onOpenSecretSetup();
              }}
              data-testid={isMobile ? 'mobile-sheet-secret-btn' : 'sidebar-secret-btn'}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800 transition-colors px-1.5 py-0.5 rounded"
            >
              Trò Cưng{secretActiveCount > 0 ? ` (${secretActiveCount})` : ''}
            </button>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:flex lg:flex-col lg:w-68 xl:w-72 shrink-0 bg-white border-r border-slate-200 min-h-screen p-4">
        <div
          onDoubleClick={onOpenSecretSetup}
          title="Đường Đua Gọi Tên"
          className="pb-4 mb-3 border-b border-slate-100 cursor-default"
        >
          <BrandLogo size="md" showSubtitle={true} />
        </div>
        <div className="flex-1 flex flex-col min-h-0">{renderClassList(false)}</div>
      </aside>

      <header className="lg:hidden sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 px-3 py-2.5">
        <div className="flex items-center justify-between gap-1.5">
          <div onDoubleClick={onOpenSecretSetup} className="min-w-0 flex-1">
            <BrandLogo size="sm" showSubtitle={false} />
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {!presentationMode && (
              <button
                type="button"
                onClick={onOpenIntroVideo}
                data-testid="mobile-btn-intro-video"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-xs font-bold transition-colors"
              >
                <PlayCircle className="w-3.5 h-3.5 shrink-0" />
                <span>Giới thiệu</span>
              </button>
            )}

            <button
              type="button"
              onClick={onTogglePresentationMode}
              data-testid="mobile-header-presentation-btn"
              title="Chế độ trình chiếu"
              aria-label="Chế độ trình chiếu"
              className={`p-2 rounded-xl border transition-colors ${
                presentationMode
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                  : 'bg-slate-100 border-slate-200 text-slate-600'
              }`}
            >
              <Monitor className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setMobileSheetOpen(true)}
              data-testid="mobile-class-picker-btn"
              className="inline-flex items-center gap-1 bg-slate-100 hover:bg-slate-200 text-slate-900 border border-slate-200 px-2.5 py-1.5 rounded-xl text-xs font-bold max-w-[122px]"
            >
              <Users className="w-3.5 h-3.5 text-red-600 shrink-0" />
              <span className="truncate">{activeClass?.name ?? 'Chọn lớp'}</span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-500 shrink-0" />
            </button>
          </div>
        </div>
      </header>

      {mobileSheetOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex flex-col justify-end bg-slate-900/45">
          <div className="flex-1" onClick={() => setMobileSheetOpen(false)} />
          <div className="bg-white rounded-t-3xl shadow-2xl border-t border-slate-200 p-4 max-h-[82vh] flex flex-col">
            <div className="w-10 h-1 bg-slate-300 rounded-full mx-auto mb-3" />
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-base font-extrabold text-slate-900">Quản lý lớp học</h2>
              <button
                type="button"
                onClick={() => setMobileSheetOpen(false)}
                className="p-1.5 text-slate-500 hover:text-slate-800 rounded-xl bg-slate-100"
                aria-label="Đóng"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto min-h-0">{renderClassList(true)}</div>
          </div>
        </div>
      )}
    </>
  );
};
