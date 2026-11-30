import { Student } from '../types/race';

const viCollator = new Intl.Collator('vi', { sensitivity: 'variant', numeric: true });

function splitVietnameseName(fullName: string): { ho: string; dem: string; ten: string } {
  const clean = fullName.trim().replace(/\s+/g, ' ');
  const parts = clean ? clean.split(' ') : [''];
  if (parts.length === 1) {
    return { ho: '', dem: '', ten: parts[0] };
  }
  const ten = parts[parts.length - 1];
  const ho = parts[0];
  const dem = parts.slice(1, -1).join(' ');
  return { ho, dem, ten };
}

export function sortVietnameseStudents(students: Student[]): Student[] {
  return [...students].sort((a, b) => {
    const na = splitVietnameseName(a.fullName);
    const nb = splitVietnameseName(b.fullName);
    const cmpTen = viCollator.compare(na.ten, nb.ten);
    if (cmpTen !== 0) return cmpTen;
    const cmpHo = viCollator.compare(na.ho, nb.ho);
    if (cmpHo !== 0) return cmpHo;
    const cmpDem = viCollator.compare(na.dem, nb.dem);
    if (cmpDem !== 0) return cmpDem;
    return viCollator.compare(a.fullName, b.fullName);
  });
}

export function buildShortNameMap(students: Student[]): Map<string, string> {
  const result = new Map<string, string>();
  const tokenized = students.map((s) => {
    const clean = s.fullName.trim().replace(/\s+/g, ' ');
    const parts = clean.length > 0 ? clean.split(' ') : ['Học sinh'];
    const baseShort = parts.length >= 2 ? `${parts[parts.length - 2]} ${parts[parts.length - 1]}` : parts[0];
    return { id: s.id, parts, baseShort };
  });

  const baseCount = new Map<string, number>();
  for (const item of tokenized) {
    const key = item.baseShort.toLocaleLowerCase('vi');
    baseCount.set(key, (baseCount.get(key) ?? 0) + 1);
  }

  const withInitials = tokenized.map((item) => {
    const key = item.baseShort.toLocaleLowerCase('vi');
    if ((baseCount.get(key) ?? 0) <= 1 || item.parts.length <= 2) {
      return { ...item, candidate: item.baseShort };
    }
    const prefixParts = item.parts.slice(0, -2);
    const initials = prefixParts.map((p) => `${p.charAt(0).toUpperCase()}.`).join('');
    return { ...item, candidate: `${initials} ${item.baseShort}` };
  });

  const finalCount = new Map<string, number>();
  for (const item of withInitials) {
    const key = item.candidate.toLocaleLowerCase('vi');
    finalCount.set(key, (finalCount.get(key) ?? 0) + 1);
  }

  const seenIdx = new Map<string, number>();
  for (const item of withInitials) {
    const key = item.candidate.toLocaleLowerCase('vi');
    if ((finalCount.get(key) ?? 0) <= 1) {
      result.set(item.id, item.candidate);
    } else {
      const next = (seenIdx.get(key) ?? 0) + 1;
      seenIdx.set(key, next);
      result.set(item.id, `${item.candidate} (${next})`);
    }
  }

  return result;
}
