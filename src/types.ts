export type ParseMode = 'myanmar_record' | 'delimiter';

export type NumeralStyle = 'myanmar' | 'arabic';

export type DelimiterType = 'myanmar_comma' | 'comma' | 'tab' | 'pipe' | 'semicolon' | 'spaces' | 'custom';

export interface ParseOptions {
  mode: ParseMode;
  // Myanmar Person Record mode options
  splitAlias: boolean;
  extractNotes: boolean;
  extractRaceReligion: boolean;
  extractAddress: boolean;
  splitNrcDetails: boolean;
  normalizeU: boolean;
  normalizeNrcSpacing: boolean;
  numeralStyle: NumeralStyle;
  // Delimiter mode options
  delimiterType: DelimiterType;
  customDelimiter: string;
  firstRowAsHeader: boolean;
}

export interface ColumnDef {
  id: string;
  label: string;
  visible: boolean;
  align?: 'left' | 'center' | 'right';
  isNumeric?: boolean;
  minWidth?: number;
}

export type RowFlag = 'multiple_nrc' | 'missing_nrc' | 'missing_father' | 'has_note' | 'unparsed';

export interface ParsedRow {
  id: string;
  lineNumber: number;
  rawLine: string;
  cells: Record<string, string>;
  flags: RowFlag[];
}

export interface ParseResult {
  columns: ColumnDef[];
  rows: ParsedRow[];
  stats: {
    totalRows: number;
    withAlias: number;
    withNotes: number;
    multipleNrc: number;
    needsReview: number;
  };
}

export type ExcelExportTarget = 'new_file' | 'append_sheet';

export interface ExistingWorkbookInfo {
  fileName: string;
  sheetNames: string[];
  buffer: ArrayBuffer;
  fileSize: number;
}
