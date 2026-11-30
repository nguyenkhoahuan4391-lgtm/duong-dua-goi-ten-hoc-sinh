import * as XLSX from 'xlsx';

export interface ExcelParseResult {
  names: string[];
  duplicatesRemoved: number;
  sheetName: string;
  detectedMode: string;
}

function stripVietnameseAccents(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

function normHeader(val: unknown): string {
  if (val === null || val === undefined) return '';
  return stripVietnameseAccents(String(val))
    .toLowerCase()
    .replace(/[^a-z0-9\s&]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanCellText(val: unknown): string {
  if (val === null || val === undefined) return '';
  return String(val).replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim();
}

const IGNORE_ROW_PATTERNS = [
  /^stt$/i,
  /^số thứ tự$/i,
  /^họ và tên$/i,
  /^họ tên$/i,
  /^tên học sinh$/i,
  /^học sinh$/i,
  /^tổng số/i,
  /^tổng cộng/i,
  /^danh sách/i,
  /^giáo viên/i,
  /^lớp\s*:/i,
  /^năm học/i,
  /^trường\s/i,
  /^sở gd/i,
  /^phòng gd/i,
  /^ngày\s+\d+/i,
];

const NON_NAME_VALUES = new Set([
  'nam',
  'nu',
  'nữ',
  'x',
  'vắng',
  'có',
  'không',
  'đạt',
  'chưa đạt',
  'giỏi',
  'khá',
  'trung bình',
  'tốt',
]);

function isLikelyStudentName(raw: string): boolean {
  const text = raw.trim();
  if (text.length < 2 || text.length > 65) return false;
  if (/^\d+([.,]\d+)?$/.test(text)) return false;
  if (/^\d{1,4}[/-]\d{1,2}[/-]\d{1,4}$/.test(text)) return false;
  if (/^[A-Za-z0-9_-]+$/.test(text) && /\d/.test(text)) return false;
  if (!/\p{L}/u.test(text)) return false;
  if (/\d{2,}/.test(text)) return false;
  if (NON_NAME_VALUES.has(text.toLocaleLowerCase('vi'))) return false;
  for (const rx of IGNORE_ROW_PATTERNS) {
    if (rx.test(text)) return false;
  }
  return true;
}

function isLikelyGivenNameColumn(rows: unknown[][], startRow: number, colIdx: number): boolean {
  let checked = 0;
  let singleOrDoubleWordHits = 0;
  for (let r = startRow; r < Math.min(rows.length, startRow + 15); r++) {
    const row = rows[r];
    if (!row) continue;
    const cell = cleanCellText(row[colIdx]);
    if (!cell) continue;
    checked++;
    const words = cell.split(' ');
    if (
      words.length >= 1 &&
      words.length <= 2 &&
      isLikelyStudentName(cell) &&
      !NON_NAME_VALUES.has(cell.toLocaleLowerCase('vi'))
    ) {
      singleOrDoubleWordHits++;
    }
  }
  return checked >= 2 && singleOrDoubleWordHits / checked >= 0.75;
}

export function parseStudentSpreadsheet(buffer: ArrayBuffer, fileName: string): ExcelParseResult {
  const lowerFile = fileName.toLowerCase();
  let workbook: XLSX.WorkBook;

  if (lowerFile.endsWith('.csv') || lowerFile.endsWith('.txt')) {
    const decoder = new TextDecoder('utf-8');
    const text = decoder.decode(buffer);
    workbook = XLSX.read(text, { type: 'string' });
  } else {
    workbook = XLSX.read(buffer, { type: 'array' });
  }

  let chosenSheetName = workbook.SheetNames[0] ?? 'Sheet1';
  let rows: unknown[][] = [];

  for (const name of workbook.SheetNames) {
    const sheet = workbook.Sheets[name];
    if (!sheet) continue;
    const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });
    if (matrix.some((r) => Array.isArray(r) && r.some((c) => cleanCellText(c) !== ''))) {
      chosenSheetName = name;
      rows = matrix;
      break;
    }
  }

  if (rows.length === 0) {
    return {
      names: [],
      duplicatesRemoved: 0,
      sheetName: chosenSheetName,
      detectedMode: 'Không tìm thấy dữ liệu',
    };
  }

  let headerRowIdx = -1;
  let colFullName = -1;
  let colHoDem = -1;
  let colTen = -1;
  let detectedMode = 'Tự động nhận diện cột tên';

  const scanLimit = Math.min(rows.length, 25);
  for (let r = 0; r < scanLimit; r++) {
    const row = rows[r];
    if (!Array.isArray(row)) continue;

    let foundFull = -1;
    let foundHoDem = -1;
    let foundTen = -1;
    let foundStudentGeneric = -1;

    for (let c = 0; c < row.length; c++) {
      const h = normHeader(row[c]);
      if (!h) continue;

      if (
        h === 'ho va ten dem' ||
        h === 'ho dem' ||
        h === 'ho lot' ||
        h === 'ho va chu lot' ||
        h === 'ho'
      ) {
        foundHoDem = c;
      } else if (h === 'ten' || h === 'ten goi') {
        foundTen = c;
      } else if (
        h === 'ho va ten' ||
        h === 'ho ten' ||
        h === 'ho & ten' ||
        h === 'ho va ten hoc sinh' ||
        h === 'ten hoc sinh' ||
        h === 'full name' ||
        h === 'fullname'
      ) {
        foundFull = c;
      } else if (h === 'hoc sinh' || h.includes('ho va ten')) {
        foundStudentGeneric = c;
      }
    }

    if (foundHoDem !== -1 && foundTen !== -1 && foundHoDem !== foundTen) {
      headerRowIdx = r;
      colHoDem = foundHoDem;
      colTen = foundTen;
      detectedMode = 'Tự gộp 2 cột "Họ và tên đệm" + "Tên"';
      break;
    }

    if (foundFull !== -1) {
      headerRowIdx = r;
      const nextHeader = normHeader(row[foundFull + 1]);
      if (!nextHeader && isLikelyGivenNameColumn(rows, r + 1, foundFull + 1)) {
        colHoDem = foundFull;
        colTen = foundFull + 1;
        detectedMode = 'Tự gộp cột "Họ và tên" tách đôi (chuẩn VNEDU/SMAS)';
      } else {
        colFullName = foundFull;
        detectedMode = 'Cột "Họ và tên"';
      }
      break;
    }

    if (foundTen !== -1) {
      headerRowIdx = r;
      colFullName = foundTen;
      detectedMode = 'Cột "Tên"';
      break;
    }

    if (foundStudentGeneric !== -1) {
      headerRowIdx = r;
      colFullName = foundStudentGeneric;
      detectedMode = 'Cột "Học sinh"';
      break;
    }
  }

  if (headerRowIdx === -1) {
    let maxCols = 0;
    for (const r of rows) {
      if (Array.isArray(r) && r.length > maxCols) maxCols = r.length;
    }

    let bestCol = 0;
    let bestScore = -1;

    for (let c = 0; c < maxCols; c++) {
      let score = 0;
      for (let r = 0; r < Math.min(rows.length, 40); r++) {
        const val = cleanCellText(rows[r]?.[c]);
        if (isLikelyStudentName(val)) {
          score += val.includes(' ') ? 2 : 1;
        }
      }
      if (score > bestScore) {
        bestScore = score;
        bestCol = c;
      }
    }

    colFullName = bestCol;
    detectedMode = `Tự nhận diện cột dữ liệu #${bestCol + 1}`;
  }

  const startDataRow = headerRowIdx === -1 ? 0 : headerRowIdx + 1;
  const rawExtracted: string[] = [];

  for (let r = startDataRow; r < rows.length; r++) {
    const row = rows[r];
    if (!Array.isArray(row)) continue;

    let candidate = '';
    if (colHoDem !== -1 && colTen !== -1) {
      const hoDem = cleanCellText(row[colHoDem]);
      const ten = cleanCellText(row[colTen]);
      if (!hoDem && !ten) continue;
      candidate = `${hoDem} ${ten}`.replace(/\s+/g, ' ').trim();
    } else if (colFullName !== -1) {
      candidate = cleanCellText(row[colFullName]);
    }

    if (!candidate) continue;
    if (!isLikelyStudentName(candidate)) continue;
    rawExtracted.push(candidate);
  }

  const uniqueNames: string[] = [];
  const seen = new Set<string>();
  let duplicatesRemoved = 0;

  for (const name of rawExtracted) {
    const key = name.toLocaleLowerCase('vi');
    if (seen.has(key)) {
      duplicatesRemoved++;
      continue;
    }
    seen.add(key);
    uniqueNames.push(name);
  }

  return {
    names: uniqueNames,
    duplicatesRemoved,
    sheetName: chosenSheetName,
    detectedMode,
  };
}

export function generateSampleExcelBuffer(): ArrayBuffer {
  const wb = XLSX.utils.book_new();

  const sheet1Rows = [
    ['TRƯỜNG THPT NGUYỄN DU - BẢNG DANH SÁCH HỌC SINH MẪU'],
    ['Lớp: 10A3 | Năm học: 2026 - 2027'],
    [],
    ['STT', 'Mã học sinh', 'Họ và tên', 'Ngày sinh', 'Ghi chú'],
    [1, 'HS01', 'Nguyễn Lê Minh Anh', '14/03/2011', 'Lớp trưởng'],
    [2, 'HS02', 'Trần Hoàng Gia Bảo', '22/07/2011', ''],
    [3, 'HS03', 'Lê Ngọc Khánh Châu', '05/11/2011', ''],
    [4, 'HS04', 'Phạm Đức Duy', '19/01/2011', ''],
    [5, 'HS05', 'Võ Minh Hải Đăng', '30/08/2011', ''],
    [6, 'HS06', 'Đặng Ngọc Bảo Hân', '12/04/2011', 'Lớp phó học tập'],
    [7, 'HS07', 'Bùi Tuấn Kiệt', '09/09/2011', ''],
    [8, 'HS08', 'Hoàng Phương Linh', '27/02/2011', ''],
    [9, 'HS09', 'Đỗ Quang Minh', '16/06/2011', ''],
    [10, 'HS10', 'Ngô Thảo Nguyên', '03/12/2011', ''],
    [11, 'HS11', 'Dương Thiên Phúc', '21/05/2011', ''],
    [12, 'HS12', 'Lý Thanh Trúc', '18/10/2011', ''],
  ];

  const ws1 = XLSX.utils.aoa_to_sheet(sheet1Rows);
  ws1['!cols'] = [{ wch: 6 }, { wch: 14 }, { wch: 28 }, { wch: 14 }, { wch: 18 }];
  XLSX.utils.book_append_sheet(wb, ws1, 'Danh_Sach_Mau');

  const sheet2Rows = [
    ['STT', 'Họ và tên đệm', 'Tên', 'Giới tính'],
    [1, 'Nguyễn Trần', 'Bảo An', 'Nữ'],
    [2, 'Lê Hoàng', 'Minh Khang', 'Nam'],
    [3, 'Phạm Thị Ngọc', 'Bích', 'Nữ'],
    [4, 'Trần Quốc', 'Toản', 'Nam'],
    [5, 'Vũ Mai', 'Hương', 'Nữ'],
  ];

  const ws2 = XLSX.utils.aoa_to_sheet(sheet2Rows);
  ws2['!cols'] = [{ wch: 6 }, { wch: 22 }, { wch: 14 }, { wch: 12 }];
  XLSX.utils.book_append_sheet(wb, ws2, 'Mau_Tach_2_Cot');

  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
  return out;
}

export function downloadSampleExcel(): void {
  const buffer = generateSampleExcelBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'Mau_Danh_Sach_Hoc_Sinh.xlsx';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
