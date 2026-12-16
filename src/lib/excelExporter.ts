import * as XLSX from 'xlsx';
import { ColumnDef, ExistingWorkbookInfo, ParsedRow } from '../types';

const INVALID_SHEET_CHARS = /[\\/?*[\]:]/g;

/**
 * Sanitizes a sheet name according to Excel's 31-character and forbidden-character rules.
 */
export function sanitizeSheetName(name: string): string {
  const cleaned = name.replace(INVALID_SHEET_CHARS, '_').trim();
  const base = cleaned || 'NewSheet';
  return base.slice(0, 31);
}

/**
 * Generates a unique sheet name that doesn't collide with existing sheets in a workbook.
 */
export function getUniqueSheetName(desiredName: string, existingNames: string[]): string {
  const base = sanitizeSheetName(desiredName);
  const existingLower = new Set(existingNames.map((n) => n.toLowerCase()));
  if (!existingLower.has(base.toLowerCase())) {
    return base;
  }

  let counter = 2;
  while (counter < 999) {
    const suffix = `_${counter}`;
    const candidate = `${base.slice(0, 31 - suffix.length)}${suffix}`;
    if (!existingLower.has(candidate.toLowerCase())) {
      return candidate;
    }
    counter++;
  }
  return `Sheet_${Date.now().toString().slice(-4)}`;
}

/**
 * Reads an uploaded .xlsx or .xls file and returns its metadata and sheet names.
 */
export async function inspectExistingWorkbook(file: File): Promise<ExistingWorkbookInfo> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  return {
    fileName: file.name,
    sheetNames: [...workbook.SheetNames],
    buffer,
    fileSize: file.size,
  };
}

/**
 * Estimates a generous Excel column width (wch) accounting for Myanmar Unicode glyphs.
 */
function calculateColumnWidths(headers: string[], matrix: string[][]): XLSX.ColInfo[] {
  return headers.map((header, colIdx) => {
    let maxLen = header.length;
    for (const row of matrix) {
      const val = row[colIdx] ?? '';
      if (val.length > maxLen) {
        maxLen = val.length;
      }
    }
    // Myanmar script often needs slightly wider horizontal breathing room in Excel
    const width = Math.min(Math.max(Math.ceil(maxLen * 1.18) + 4, 10), 54);
    return { wch: width };
  });
}

function buildWorksheet(columns: ColumnDef[], rows: ParsedRow[]): XLSX.WorkSheet {
  const visibleCols = columns.filter((c) => c.visible);
  const headers = visibleCols.map((c) => c.label);
  const dataRows = rows.map((row) => visibleCols.map((col) => row.cells[col.id] ?? ''));
  const aoa: string[][] = [headers, ...dataRows];

  const worksheet = XLSX.utils.aoa_to_sheet(aoa);
  worksheet['!cols'] = calculateColumnWidths(headers, dataRows);

  // Add auto-filter across header row
  if (visibleCols.length > 0 && rows.length > 0) {
    const lastColLetter = XLSX.utils.encode_col(visibleCols.length - 1);
    worksheet['!autofilter'] = { ref: `A1:${lastColLetter}${rows.length + 1}` };
  }

  return worksheet;
}

export interface ExportExcelParams {
  columns: ColumnDef[];
  rows: ParsedRow[];
  sheetName: string;
  fileName: string;
  existingWorkbook?: ExistingWorkbookInfo | null;
  overwriteExistingSheet?: boolean;
}

export interface ExportExcelResult {
  finalFileName: string;
  finalSheetName: string;
  totalSheets: number;
  exportedRows: number;
  exportedCols: number;
}

/**
 * Exports parsed table rows into either a new .xlsx file or as a new sheet inside an existing Excel workbook.
 */
export function exportToExcelSheet(params: ExportExcelParams): ExportExcelResult {
  const { columns, rows, sheetName, fileName, existingWorkbook, overwriteExistingSheet } = params;
  const visibleCols = columns.filter((c) => c.visible);
  const worksheet = buildWorksheet(columns, rows);

  let workbook: XLSX.WorkBook;
  let finalSheetName = sanitizeSheetName(sheetName);

  if (existingWorkbook) {
    workbook = XLSX.read(existingWorkbook.buffer.slice(0), { type: 'array' });
    const existingIdx = workbook.SheetNames.findIndex(
      (n) => n.toLowerCase() === finalSheetName.toLowerCase()
    );

    if (existingIdx >= 0) {
      if (overwriteExistingSheet) {
        const matchedName = workbook.SheetNames[existingIdx];
        workbook.Sheets[matchedName] = worksheet;
        finalSheetName = matchedName;
      } else {
        finalSheetName = getUniqueSheetName(finalSheetName, workbook.SheetNames);
        XLSX.utils.book_append_sheet(workbook, worksheet, finalSheetName);
      }
    } else {
      XLSX.utils.book_append_sheet(workbook, worksheet, finalSheetName);
    }
  } else {
    workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, finalSheetName);
  }

  const trimmedFileName = fileName.trim() || 'parsed_data';
  const finalFileName = /\.xlsx$/i.test(trimmedFileName)
    ? trimmedFileName
    : `${trimmedFileName.replace(/\.xls$/i, '')}.xlsx`;

  XLSX.writeFile(workbook, finalFileName, { bookType: 'xlsx' });

  return {
    finalFileName,
    finalSheetName,
    totalSheets: workbook.SheetNames.length,
    exportedRows: rows.length,
    exportedCols: visibleCols.length,
  };
}

/**
 * Exports rows as UTF-8 BOM CSV so Myanmar Unicode opens cleanly in Excel.
 */
export function exportToCsvUtf8(columns: ColumnDef[], rows: ParsedRow[], fileName: string): void {
  const visibleCols = columns.filter((c) => c.visible);
  const escapeCell = (val: string) => {
    if (/[",\n\r]/.test(val)) {
      return `"${val.replace(/"/g, '""')}"`;
    }
    return val;
  };

  const lines = [
    visibleCols.map((c) => escapeCell(c.label)).join(','),
    ...rows.map((r) => visibleCols.map((c) => escapeCell(r.cells[c.id] ?? '')).join(',')),
  ];

  // UTF-8 BOM guarantees Excel preserves Myanmar Unicode characters
  const csvContent = '\uFEFF' + lines.join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const baseName = (fileName.trim() || 'parsed_data').replace(/\.(xlsx|xls|csv)$/i, '');
  link.href = url;
  link.download = `${baseName}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Builds a tab-separated string (TSV) suitable for direct Ctrl+V pasting into Excel / Google Sheets.
 */
export function buildTsvString(columns: ColumnDef[], rows: ParsedRow[]): string {
  const visibleCols = columns.filter((c) => c.visible);
  const clean = (val: string) => val.replace(/\t/g, ' ').replace(/\r?\n/g, ' ');
  const headerLine = visibleCols.map((c) => clean(c.label)).join('\t');
  const dataLines = rows.map((r) => visibleCols.map((c) => clean(r.cells[c.id] ?? '')).join('\t'));
  return [headerLine, ...dataLines].join('\n');
}
