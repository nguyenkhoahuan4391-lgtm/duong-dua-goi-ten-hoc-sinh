import { AppStateData, ClassRoom, RaceSettings, Student } from '../types/race';
import { sortVietnameseStudents } from './nameFormat';

const STORAGE_KEY = 'student_race_app_v1';

export function createId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
}

const SAMPLE_10A1_NAMES = [
  'Nguyễn Minh Anh',
  'Trần Quốc Bảo',
  'Lê Hoàng Châu',
  'Phạm Gia Huy',
  'Võ Ngọc Hân',
  'Đặng Tuấn Kiệt',
  'Bùi Khánh Linh',
  'Hoàng Đức Minh',
  'Đỗ Thảo Nguyên',
  'Ngô Phúc Khang',
  'Dương Bảo Ngọc',
  'Lý Thiên Ân',
  'Phan Thanh Trúc',
  'Trương Nhật Nam',
  'Huỳnh Mai Phương',
  'Vũ Hải Đăng',
  'Đinh Yến Nhi',
  'Mai Trọng Nhân',
  'Lương Quỳnh Hương',
  'Cao Minh Triết',
  'Tạ Phương Thảo',
  'Hà Gia Khiêm',
  'Chu Bảo Trâm',
  'Nguyễn Đình Phong',
];

const SAMPLE_11B2_NAMES = [
  'Trần Lê Minh Khôi',
  'Nguyễn Ngọc Bảo Trân',
  'Phạm Hoàng Gia Bảo',
  'Lê Thị Thanh Tâm',
  'Vũ Quang Vinh',
  'Đặng Thu Hà',
  'Hoàng Minh Tuấn',
  'Bùi Phương Anh',
  'Ngô Gia Hưng',
  'Đỗ Khánh Vy',
  'Phan Quốc Khánh',
  'Dương Thùy Linh',
  'Trương Minh Nhật',
  'Huỳnh Ngọc Ánh',
  'Lý Hoàng Nam',
  'Võ Thanh Hằng',
  'Mai Xuân Bách',
  'Đinh Thiên Kim',
];

function makeSampleClass(name: string, rawNames: string[]): ClassRoom {
  const students: Student[] = sortVietnameseStudents(
    rawNames.map((fullName) => ({
      id: createId('stu'),
      fullName,
    }))
  );
  return {
    id: createId('cls'),
    name,
    students,
    calledIds: [],
    secretConfig: {
      enabled: false,
      selectedIds: [],
    },
    updatedAt: Date.now(),
  };
}

export function createDefaultAppState(): AppStateData {
  const class1 = makeSampleClass('Lớp 10A1', SAMPLE_10A1_NAMES);
  const class2 = makeSampleClass('Lớp 11B2', SAMPLE_11B2_NAMES);
  return {
    version: 1,
    activeClassId: class1.id,
    presentationMode: false,
    settings: {
      callCount: 1,
      duration: 20,
      musicMode: 'cheerful',
    },
    classes: [class1, class2],
  };
}

function sanitizeClassRoom(raw: unknown): ClassRoom | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const name = typeof obj.name === 'string' && obj.name.trim() ? obj.name.trim() : 'Lớp chưa đặt tên';
  const id = typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : createId('cls');

  const rawStudents = Array.isArray(obj.students) ? obj.students : [];
  const students: Student[] = [];
  const seenNames = new Set<string>();
  const validIds = new Set<string>();

  for (const item of rawStudents) {
    if (!item || typeof item !== 'object') continue;
    const s = item as Record<string, unknown>;
    const fullName = typeof s.fullName === 'string' ? s.fullName.trim().replace(/\s+/g, ' ') : '';
    if (!fullName) continue;
    const lower = fullName.toLocaleLowerCase('vi');
    if (seenNames.has(lower)) continue;
    seenNames.add(lower);

    let stuId = typeof s.id === 'string' && s.id.trim() ? s.id.trim() : createId('stu');
    if (validIds.has(stuId)) {
      stuId = createId('stu');
    }
    validIds.add(stuId);
    students.push({ id: stuId, fullName });
  }

  const calledIds = Array.isArray(obj.calledIds)
    ? Array.from(new Set(obj.calledIds.filter((x): x is string => typeof x === 'string' && validIds.has(x))))
    : [];

  const rawSecret = obj.secretConfig && typeof obj.secretConfig === 'object'
    ? (obj.secretConfig as Record<string, unknown>)
    : {};

  const secretSelected = Array.isArray(rawSecret.selectedIds)
    ? Array.from(new Set(rawSecret.selectedIds.filter((x): x is string => typeof x === 'string' && validIds.has(x))))
    : [];

  return {
    id,
    name,
    students: sortVietnameseStudents(students),
    calledIds,
    secretConfig: {
      enabled: Boolean(rawSecret.enabled),
      selectedIds: secretSelected,
    },
    updatedAt: typeof obj.updatedAt === 'number' ? obj.updatedAt : Date.now(),
  };
}

function sanitizeSettings(raw: unknown): RaceSettings {
  const defaults: RaceSettings = {
    callCount: 1,
    duration: 20,
    musicMode: 'cheerful',
  };
  if (!raw || typeof raw !== 'object') return defaults;
  const obj = raw as Record<string, unknown>;
  const callCount =
    typeof obj.callCount === 'number' && Number.isFinite(obj.callCount)
      ? Math.max(1, Math.min(20, Math.round(obj.callCount)))
      : 1;
  const duration = obj.duration === 10 || obj.duration === 20 || obj.duration === 30 ? obj.duration : 20;
  const musicMode =
    obj.musicMode === 'cheerful' || obj.musicMode === 'off' || obj.musicMode === 'custom'
      ? obj.musicMode
      : 'cheerful';

  return { callCount, duration, musicMode };
}

export function sanitizeAppState(raw: unknown): AppStateData | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.classes)) return null;

  const classes: ClassRoom[] = [];
  const usedClassIds = new Set<string>();
  for (const item of obj.classes) {
    const cls = sanitizeClassRoom(item);
    if (!cls) continue;
    if (usedClassIds.has(cls.id)) {
      cls.id = createId('cls');
    }
    usedClassIds.add(cls.id);
    classes.push(cls);
  }

  if (classes.length === 0) return null;

  const requestedActive = typeof obj.activeClassId === 'string' ? obj.activeClassId : '';
  const activeClassId = classes.some((c) => c.id === requestedActive) ? requestedActive : classes[0].id;

  return {
    version: 1,
    activeClassId,
    presentationMode: Boolean(obj.presentationMode),
    settings: sanitizeSettings(obj.settings),
    classes,
  };
}

export function loadAppState(): AppStateData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = createDefaultAppState();
      saveAppState(initial);
      return initial;
    }
    const parsed = JSON.parse(raw) as unknown;
    const clean = sanitizeAppState(parsed);
    if (!clean) {
      const initial = createDefaultAppState();
      saveAppState(initial);
      return initial;
    }
    return clean;
  } catch {
    return createDefaultAppState();
  }
}

export function saveAppState(state: AppStateData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {}
}

export function exportBackupJson(state: AppStateData): void {
  const payload = {
    ...state,
    exportedAt: new Date().toISOString(),
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const datePart = new Date().toISOString().slice(0, 10);
  const link = document.createElement('a');
  link.href = url;
  link.download = `SaoLuu_DuongDuaHocSinh_${datePart}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function parseBackupJson(jsonText: string): AppStateData {
  const raw = JSON.parse(jsonText) as unknown;
  const sanitized = sanitizeAppState(raw);
  if (!sanitized) {
    throw new Error('File sao lưu không đúng định dạng hoặc không có lớp học hợp lệ.');
  }
  return sanitized;
}
