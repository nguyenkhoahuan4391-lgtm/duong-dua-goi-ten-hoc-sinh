import React, { useEffect, useState } from 'react';
import { PlayCircle } from 'lucide-react';
import { AppStateData, ClassRoom, RaceSettings, SecretConfig, Student } from './types/race';
import {
  createId,
  exportBackupJson,
  loadAppState,
  parseBackupJson,
  saveAppState,
} from './utils/storage';
import { soundEngine } from './utils/soundEngine';
import { sortVietnameseStudents } from './utils/nameFormat';
import { ClassSidebar } from './components/ClassSidebar';
import { StudentRosterPanel } from './components/StudentRosterPanel';
import { RaceControlPanel } from './components/RaceControlPanel';
import { SecretSetupModal } from './components/SecretSetupModal';
import { IntroVideoModal } from './components/IntroVideoModal';
import { RaceScreen } from './components/RaceScreen';

export const App: React.FC = () => {
  const [appState, setAppState] = useState<AppStateData>(() => loadAppState());
  const [view, setView] = useState<'setup' | 'race'>('setup');
  const [raceKey, setRaceKey] = useState(1);
  const [secretModalOpen, setSecretModalOpen] = useState(false);
  const [introModalOpen, setIntroModalOpen] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [customMusicName, setCustomMusicName] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<{ text: string; isError?: boolean } | null>(null);

  useEffect(() => {
    saveAppState(appState);
  }, [appState]);

  useEffect(() => {
    if (!toastMsg) return;
    const timer = window.setTimeout(() => setToastMsg(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toastMsg]);

  useEffect(() => {
    if (view !== 'setup') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && e.key.toLowerCase() === 't') {
        e.preventDefault();
        setSecretModalOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [view]);

  const activeClass: ClassRoom =
    appState.classes.find((c) => c.id === appState.activeClassId) ?? appState.classes[0];
  const presentationMode = Boolean(appState.presentationMode);

  const updateClassById = (classId: string, updater: (cls: ClassRoom) => ClassRoom) => {
    setAppState((prev) => ({
      ...prev,
      classes: prev.classes.map((c) => (c.id === classId ? { ...updater(c), updatedAt: Date.now() } : c)),
    }));
  };

  const handleTogglePresentationMode = () => {
    setAppState((prev) => ({
      ...prev,
      presentationMode: !prev.presentationMode,
    }));
  };

  const handleSelectClass = (id: string) => {
    setAppState((prev) => ({ ...prev, activeClassId: id }));
  };

  const handleCreateClass = (name: string) => {
    const newCls: ClassRoom = {
      id: createId('cls'),
      name,
      students: [],
      calledIds: [],
      secretConfig: { enabled: false, selectedIds: [] },
      updatedAt: Date.now(),
    };
    setAppState((prev) => ({
      ...prev,
      activeClassId: newCls.id,
      classes: [...prev.classes, newCls],
    }));
    setToastMsg({ text: `Đã tạo "${name}".` });
  };

  const handleRenameClass = (id: string, newName: string) => {
    updateClassById(id, (cls) => ({ ...cls, name: newName }));
  };

  const handleDeleteClass = (id: string) => {
    setAppState((prev) => {
      if (prev.classes.length <= 1) return prev;
      const remaining = prev.classes.filter((c) => c.id !== id);
      const nextActive = prev.activeClassId === id ? remaining[0].id : prev.activeClassId;
      return {
        ...prev,
        activeClassId: nextActive,
        classes: remaining,
      };
    });
  };

  const handleReplaceStudents = (names: string[]) => {
    const seen = new Set<string>();
    const nextStudents: Student[] = [];
    for (const raw of names) {
      const clean = raw.trim().replace(/\s+/g, ' ');
      if (!clean) continue;
      const key = clean.toLocaleLowerCase('vi');
      if (seen.has(key)) continue;
      seen.add(key);
      nextStudents.push({ id: createId('stu'), fullName: clean });
    }

    updateClassById(activeClass.id, (cls) => ({
      ...cls,
      students: sortVietnameseStudents(nextStudents),
      calledIds: [],
      secretConfig: { enabled: false, selectedIds: [] },
    }));
    setToastMsg({ text: `Đã cập nhật ${nextStudents.length} học sinh.` });
  };

  const handleAppendStudents = (names: string[]) => {
    let addedCount = 0;
    updateClassById(activeClass.id, (cls) => {
      const existingLower = new Set(cls.students.map((s) => s.fullName.toLocaleLowerCase('vi')));
      const appended: Student[] = [];
      for (const raw of names) {
        const clean = raw.trim().replace(/\s+/g, ' ');
        if (!clean) continue;
        const key = clean.toLocaleLowerCase('vi');
        if (existingLower.has(key)) continue;
        existingLower.add(key);
        appended.push({ id: createId('stu'), fullName: clean });
      }
      addedCount = appended.length;
      return {
        ...cls,
        students: sortVietnameseStudents([...cls.students, ...appended]),
      };
    });
    setToastMsg({ text: addedCount > 0 ? `Đã thêm ${addedCount} học sinh.` : 'Tên đã có trong lớp.' });
  };

  const handleRemoveStudent = (studentId: string) => {
    updateClassById(activeClass.id, (cls) => ({
      ...cls,
      students: cls.students.filter((s) => s.id !== studentId),
      calledIds: cls.calledIds.filter((id) => id !== studentId),
      secretConfig: {
        ...cls.secretConfig,
        selectedIds: cls.secretConfig.selectedIds.filter((id) => id !== studentId),
      },
    }));
  };

  const handleToggleCalledStudent = (studentId: string) => {
    updateClassById(activeClass.id, (cls) => {
      const set = new Set(cls.calledIds);
      if (set.has(studentId)) set.delete(studentId);
      else set.add(studentId);
      return { ...cls, calledIds: Array.from(set) };
    });
  };

  const handleResetRound = () => {
    updateClassById(activeClass.id, (cls) => ({ ...cls, calledIds: [] }));
    setToastMsg({ text: 'Đã làm mới vòng gọi.' });
  };

  const handleClearAllStudents = () => {
    updateClassById(activeClass.id, (cls) => ({
      ...cls,
      students: [],
      calledIds: [],
      secretConfig: { enabled: false, selectedIds: [] },
    }));
  };

  const handleUpdateSettings = (partial: Partial<RaceSettings>) => {
    setAppState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...partial },
    }));
  };

  const handleUpdateSecretConfig = (next: SecretConfig) => {
    updateClassById(activeClass.id, (cls) => {
      const newlyAdded = new Set(
        next.selectedIds.filter((id) => !cls.secretConfig.selectedIds.includes(id))
      );
      return {
        ...cls,
        calledIds:
          newlyAdded.size > 0
            ? cls.calledIds.filter((id) => !newlyAdded.has(id))
            : cls.calledIds,
        secretConfig: next,
      };
    });
  };

  const handleSilentToggleSecret = (studentId: string) => {
    let added = false;
    let studentName = '';
    updateClassById(activeClass.id, (cls) => {
      const stu = cls.students.find((s) => s.id === studentId);
      studentName = stu?.fullName ?? '';
      const currentSet = new Set(cls.secretConfig.enabled ? cls.secretConfig.selectedIds : []);
      if (currentSet.has(studentId)) {
        currentSet.delete(studentId);
        added = false;
      } else {
        currentSet.add(studentId);
        added = true;
      }
      const nextIds = Array.from(currentSet);
      return {
        ...cls,
        calledIds: added ? cls.calledIds.filter((id) => id !== studentId) : cls.calledIds,
        secretConfig: {
          enabled: nextIds.length > 0,
          selectedIds: nextIds,
        },
      };
    });

    if (!presentationMode && studentName) {
      setToastMsg({
        text: added ? `Đã thêm "${studentName}" vào Trò Cưng.` : `Đã gỡ "${studentName}" khỏi Trò Cưng.`,
      });
    }
  };

  const handleExportBackup = () => {
    exportBackupJson(appState);
    setToastMsg({ text: 'Đã tải xuống file sao lưu.' });
  };

  const handleImportBackup = async (file: File) => {
    try {
      const text = await file.text();
      const imported = parseBackupJson(text);
      setAppState(imported);
      setToastMsg({ text: `Đã khôi phục ${imported.classes.length} lớp học.` });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'File sao lưu không hợp lệ.';
      setToastMsg({ text: message, isError: true });
    }
  };

  const handleSelectCustomMusic = (file: File) => {
    const loadedName = soundEngine.setCustomMusicFile(file);
    setCustomMusicName(loadedName);
    handleUpdateSettings({ musicMode: 'custom' });
    setToastMsg({ text: `Đã chọn nhạc: ${loadedName}` });
  };

  const handleStartRace = () => {
    if (activeClass.students.length === 0) return;
    soundEngine.unlock();
    setRaceKey((k) => k + 1);
    setView('race');
  };

  const handleResetAndStartRace = () => {
    if (activeClass.students.length === 0) return;
    soundEngine.unlock();
    updateClassById(activeClass.id, (cls) => ({ ...cls, calledIds: [] }));
    setRaceKey((k) => k + 1);
    setView('race');
  };

  const handleRecordCalledStudents = (calledStudents: Student[]) => {
    const newIds = calledStudents.map((s) => s.id);
    updateClassById(activeClass.id, (cls) => ({
      ...cls,
      calledIds: Array.from(new Set([...cls.calledIds, ...newIds])),
    }));
  };

  const handleNextRaceFromModal = () => {
    soundEngine.unlock();
    const uncalledLeft = activeClass.students.length - activeClass.calledIds.length;
    if (uncalledLeft <= 0) {
      updateClassById(activeClass.id, (cls) => ({ ...cls, calledIds: [] }));
    }
    setRaceKey((k) => k + 1);
  };

  const handleToggleMute = () => {
    const next = !isMuted;
    setIsMuted(next);
    soundEngine.setMuted(next);
  };

  const uncalledCount = Math.max(0, activeClass.students.length - activeClass.calledIds.length);
  const secretActiveCount = activeClass.secretConfig.enabled
    ? activeClass.secretConfig.selectedIds.length
    : 0;

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50 text-slate-900 overflow-x-hidden">
      {view === 'setup' ? (
        <>
          <ClassSidebar
            classes={appState.classes}
            activeClassId={activeClass.id}
            presentationMode={presentationMode}
            secretActiveCount={secretActiveCount}
            onTogglePresentationMode={handleTogglePresentationMode}
            onSelectClass={handleSelectClass}
            onCreateClass={handleCreateClass}
            onRenameClass={handleRenameClass}
            onDeleteClass={handleDeleteClass}
            onExportBackup={handleExportBackup}
            onImportBackup={(f) => void handleImportBackup(f)}
            onOpenSecretSetup={() => setSecretModalOpen(true)}
            onOpenIntroVideo={() => setIntroModalOpen(true)}
          />

          <div className="flex-1 min-w-0 flex flex-col">
            {!presentationMode && (
              <header className="hidden lg:flex items-center justify-between px-7 py-3 bg-white border-b border-slate-200">
                <div className="text-xs font-semibold text-slate-500">
                  Không gian quản lý lớp học • <strong className="text-slate-800">{activeClass.name}</strong>
                </div>
                <button
                  type="button"
                  onClick={() => setIntroModalOpen(true)}
                  data-testid="desktop-btn-intro-video"
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-xs font-extrabold transition-colors shadow-sm"
                >
                  <PlayCircle className="w-4 h-4 shrink-0" />
                  <span>Giới thiệu</span>
                </button>
              </header>
            )}

            <main className="flex-1 min-w-0 p-3.5 sm:p-6 lg:p-7 max-w-7xl mx-auto w-full">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
                <div className="lg:col-span-7 xl:col-span-8 min-w-0">
                  <StudentRosterPanel
                    activeClass={activeClass}
                    presentationMode={presentationMode}
                    onReplaceStudents={handleReplaceStudents}
                    onAppendStudents={handleAppendStudents}
                    onRemoveStudent={handleRemoveStudent}
                    onToggleCalledStudent={handleToggleCalledStudent}
                    onSilentToggleSecret={handleSilentToggleSecret}
                    onResetRound={handleResetRound}
                    onClearAllStudents={handleClearAllStudents}
                    onOpenSecretSetup={() => setSecretModalOpen(true)}
                  />
                </div>

                <div className="lg:col-span-5 xl:col-span-4 min-w-0">
                  <RaceControlPanel
                    settings={appState.settings}
                    totalStudents={activeClass.students.length}
                    uncalledCount={uncalledCount}
                    customMusicName={customMusicName}
                    onUpdateSettings={handleUpdateSettings}
                    onSelectCustomMusic={handleSelectCustomMusic}
                    onStartRace={handleStartRace}
                    onResetAndStartRace={handleResetAndStartRace}
                  />
                </div>
              </div>
            </main>
          </div>

          <SecretSetupModal
            isOpen={secretModalOpen}
            activeClass={activeClass}
            currentCallCount={appState.settings.callCount}
            onUpdateSecretConfig={handleUpdateSecretConfig}
            onSyncCallCount={(c) => handleUpdateSettings({ callCount: c })}
            onClose={() => setSecretModalOpen(false)}
          />

          <IntroVideoModal
            isOpen={introModalOpen}
            onClose={() => setIntroModalOpen(false)}
          />
        </>
      ) : (
        <RaceScreen
          activeClass={activeClass}
          settings={appState.settings}
          raceKey={raceKey}
          isMuted={isMuted}
          onToggleMute={handleToggleMute}
          onRecordCalledStudents={handleRecordCalledStudents}
          onNextRace={handleNextRaceFromModal}
          onBackToSetup={() => setView('setup')}
        />
      )}

      {toastMsg && (
        <div
          role="status"
          className={`fixed bottom-4 right-4 z-50 px-3.5 py-2 rounded-xl shadow-lg text-xs font-bold border transition-all max-w-xs ${
            toastMsg.isError
              ? 'bg-red-700 text-white border-red-800'
              : 'bg-slate-900 text-white border-slate-800'
          }`}
        >
          {toastMsg.text}
        </div>
      )}
    </div>
  );
};

export default App;
