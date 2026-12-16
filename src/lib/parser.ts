import { ColumnDef, ParseOptions, ParseResult, ParsedRow, RowFlag } from '../types';

const MYANMAR_DIGITS = ['၀', '၁', '၂', '၃', '၄', '၅', '၆', '၇', '၈', '၉'];

export function toArabicDigits(input: string): string {
  return input.replace(/[၀-၉]/g, (ch) => {
    const idx = MYANMAR_DIGITS.indexOf(ch);
    return idx >= 0 ? String(idx) : ch;
  });
}

export function toMyanmarDigits(input: string): string {
  return input.replace(/[0-9]/g, (ch) => MYANMAR_DIGITS[Number(ch)] ?? ch);
}

export function formatDigits(input: string, style: 'myanmar' | 'arabic'): string {
  return style === 'arabic' ? toArabicDigits(input) : toMyanmarDigits(input);
}

/**
 * Safely converts Myanmar ဉီး (U+1009 U+102E U+1038) to standard ဦး (U+1026 U+1038)
 * without altering words like ဉာဏ်.
 */
function normalizeMyanmarU(text: string): string {
  return text.replace(/ဉီး/g, 'ဦး');
}

function cleanEdgePunctuation(text: string): string {
  return text
    .replace(/^[\s၊။,.;:|-]+/, '')
    .replace(/[\s၊။,.;:|-]+$/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

const NRC_PATTERN =
  /([၀-၉\d]{1,2})\s*\/\s*([\u1000-\u109F\uAA60-\uAA7Fa-zA-Z]+)\s*\(\s*(နိုင်|ဧည့်|ပြု|စ|သ|N|E|P|AC|NC|C)\s*\)\s*([၀-၉\d]{5,7})/g;

interface ExtractedNrc {
  full: string;
  stateCode: string;
  township: string;
  type: string;
  number: string;
  index: number;
  length: number;
}

function extractNrcs(text: string, options: ParseOptions): ExtractedNrc[] {
  const results: ExtractedNrc[] = [];
  NRC_PATTERN.lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = NRC_PATTERN.exec(text)) !== null) {
    const stateCode = formatDigits(match[1], options.numeralStyle);
    const township = match[2];
    const type = match[3];
    const number = formatDigits(match[4], options.numeralStyle);

    const formattedFull = options.normalizeNrcSpacing
      ? `${stateCode}/${township} (${type}) ${number}`
      : formatDigits(match[0].replace(/\s+/g, ' ').trim(), options.numeralStyle);

    results.push({
      full: formattedFull,
      stateCode,
      township,
      type,
      number,
      index: match.index,
      length: match[0].length,
    });
  }

  return results;
}

export function buildMyanmarColumns(options: ParseOptions): ColumnDef[] {
  const cols: ColumnDef[] = [
    { id: 'serial', label: 'စဉ်', visible: true, align: 'center', isNumeric: true, minWidth: 68 },
    {
      id: 'name',
      label: 'အမည်',
      visible: true,
      align: 'left',
      minWidth: options.splitAlias ? 160 : 260,
    },
  ];

  if (options.splitAlias) {
    cols.push({
      id: 'alias',
      label: 'အခြားအမည် (ခ)',
      visible: true,
      align: 'left',
      minWidth: 170,
    });
  }

  cols.push({
    id: 'father',
    label: 'အဘအမည်',
    visible: true,
    align: 'left',
    minWidth: 170,
  });

  cols.push({
    id: 'nrc',
    label: 'နိုင်ငံသားစိစစ်ရေးကတ်အမှတ်',
    visible: true,
    align: 'left',
    minWidth: 240,
  });

  if (options.splitNrcDetails) {
    cols.push(
      { id: 'nrc_state', label: 'တိုင်း/ပြည်နယ်ကုဒ်', visible: true, align: 'center', isNumeric: true, minWidth: 120 },
      { id: 'nrc_township', label: 'မြို့နယ်ကုဒ်', visible: true, align: 'center', minWidth: 110 }
    );
  }

  if (options.extractNotes) {
    cols.push({
      id: 'note',
      label: 'မှတ်ချက်',
      visible: true,
      align: 'left',
      minWidth: 110,
    });
  }

  return cols;
}

function formatNameTextSpacing(text: string): string {
  return cleanEdgePunctuation(
    text
      .replace(/\s*\(\s*ခ\s*\)\s*/g, ' (ခ) ')
      .replace(/([^\s(])\(/g, '$1 (')
      .replace(/\)\s*([^\s၊။,.)])/g, ') $1')
  );
}

function parseMyanmarRecords(rawText: string, options: ParseOptions): ParseResult {
  const lines = rawText.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  const columns = buildMyanmarColumns(options);
  const rows: ParsedRow[] = [];

  let withAlias = 0;
  let withNotes = 0;
  let multipleNrc = 0;
  let needsReview = 0;

  let autoSerial = 1;
  const serialSuffix = options.numeralStyle === 'myanmar' ? '။' : '.';

  lines.forEach((originalLine, idx) => {
    const trimmed = originalLine.trim();
    if (!trimmed) return;

    const line = options.normalizeU ? normalizeMyanmarU(trimmed) : trimmed;
    const flags: RowFlag[] = [];

    // 1. Extract leading serial number (e.g. "၁။", "1.", "၁)", "10။")
    let serial = '';
    let remainder = line;
    const serialMatch = remainder.match(/^([၀-၉\d]+)\s*(?:။|\.|၊|\))\s*(.*)$/);
    if (serialMatch) {
      serial = `${formatDigits(serialMatch[1], options.numeralStyle)}${serialSuffix}`;
      remainder = serialMatch[2].trim();
    } else {
      serial = `${formatDigits(String(autoSerial), options.numeralStyle)}${serialSuffix}`;
    }
    autoSerial++;

    // 2. Extract all NRC matches from the line
    const nrcs = extractNrcs(remainder, options);
    const nrcValue = nrcs.map((n) => n.full).join(' ၊ ');
    const nrcStateValue = Array.from(new Set(nrcs.map((n) => n.stateCode))).join(' ၊ ');
    const nrcTownshipValue = Array.from(new Set(nrcs.map((n) => n.township))).join(' ၊ ');

    if (nrcs.length > 1) {
      flags.push('multiple_nrc');
      multipleNrc++;
    } else if (nrcs.length === 0) {
      flags.push('missing_nrc');
    }

    // 3. Remove NRC section (and optional "နိုင်ငံသားစိစစ်ရေးကတ်အမှတ်" labels) to isolate Name + Father
    let personAndFather = remainder;
    if (nrcs.length > 0) {
      personAndFather = remainder.slice(0, nrcs[0].index);
    }
    // Strip trailing NRC header text like "နိုင်ငံသားစိစစ်ရေးကတ်အမှတ်" or "မှတ်ပုံတင်အမှတ်"
    personAndFather = personAndFather.replace(
      /[၊။,\s]*(?:နိုင်ငံသားစိစစ်ရေးကတ်အမှတ်|နိုင်ငံသားစီစစ်ရေးကတ်အမှတ်|မှတ်ပုံတင်အမှတ်|NRC)\s*[၊။,:\-]*\s*$/i,
      ''
    );

    // 4. Split Name/Alias part and Father part using "(ဘ)" marker
    let nameSection = personAndFather;
    let fatherName = '';

    const fatherSplitMatch = personAndFather.match(/^(.*?)\s*\(\s*ဘ\s*\)\s*(.*)$/);
    if (fatherSplitMatch) {
      nameSection = fatherSplitMatch[1];
      fatherName = cleanEdgePunctuation(fatherSplitMatch[2]);
    } else {
      flags.push('missing_father');
    }

    // 5. Extract parenthetical notes like (မမိ) from nameSection (if enabled)
    const extractedNotes: string[] = [];
    if (options.extractNotes) {
      nameSection = nameSection.replace(/\(\s*([^()]+?)\s*\)/g, (full, inner: string) => {
        const cleanInner = inner.trim();
        if (cleanInner === 'ခ' || cleanInner === 'ဘ') {
          return full;
        }
        extractedNotes.push(cleanInner);
        return ' ';
      });
    }

    const noteValue = extractedNotes.join(' ၊ ');
    if (noteValue) {
      flags.push('has_note');
      withNotes++;
    }

    // 6. Split primary Name and Aliases using "(ခ)" marker
    const aliasParts = nameSection
      .split(/\(\s*ခ\s*\)/)
      .map((part) => formatNameTextSpacing(part))
      .filter(Boolean);

    let nameValue = '';
    let aliasValue = '';

    if (options.splitAlias) {
      nameValue = aliasParts[0] ?? formatNameTextSpacing(nameSection);
      aliasValue = aliasParts.slice(1).join(' ၊ ');
    } else {
      nameValue = aliasParts.length > 1 ? aliasParts.join(' (ခ) ') : formatNameTextSpacing(nameSection);
      aliasValue = '';
    }

    if (aliasParts.length > 1) {
      withAlias++;
    }

    if (!nameValue && !fatherName && !nrcValue) {
      flags.push('unparsed');
    }

    if (
      flags.includes('multiple_nrc') ||
      flags.includes('missing_nrc') ||
      flags.includes('missing_father') ||
      flags.includes('unparsed')
    ) {
      needsReview++;
    }

    const cells: Record<string, string> = {
      serial,
      name: nameValue,
      father: fatherName,
      nrc: nrcValue,
    };

    if (options.splitAlias) {
      cells.alias = aliasValue;
    }
    if (options.splitNrcDetails) {
      cells.nrc_state = nrcStateValue;
      cells.nrc_township = nrcTownshipValue;
    }
    if (options.extractNotes) {
      cells.note = noteValue;
    }

    rows.push({
      id: `row_${idx + 1}`,
      lineNumber: idx + 1,
      rawLine: originalLine,
      cells,
      flags,
    });
  });

  return {
    columns,
    rows,
    stats: {
      totalRows: rows.length,
      withAlias,
      withNotes,
      multipleNrc,
      needsReview,
    },
  };
}

function getDelimiterRegex(options: ParseOptions): RegExp | string {
  switch (options.delimiterType) {
    case 'myanmar_comma':
      return /၊/;
    case 'comma':
      return /,/;
    case 'tab':
      return /\t/;
    case 'pipe':
      return /\|/;
    case 'semicolon':
      return /;/;
    case 'spaces':
      return /\s{2,}/;
    case 'custom':
      return options.customDelimiter || ',';
  }
}

function parseDelimitedText(rawText: string, options: ParseOptions): ParseResult {
  const rawLines = rawText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((line, i) => ({ line: line.trim(), lineNumber: i + 1 }))
    .filter((entry) => entry.line.length > 0);

  if (rawLines.length === 0) {
    return {
      columns: [],
      rows: [],
      stats: { totalRows: 0, withAlias: 0, withNotes: 0, multipleNrc: 0, needsReview: 0 },
    };
  }

  const separator = getDelimiterRegex(options);
  const splitRows = rawLines.map((entry) => ({
    ...entry,
    parts: entry.line.split(separator).map((cell) => {
      const cleaned = cell.trim();
      return options.normalizeU ? normalizeMyanmarU(cleaned) : cleaned;
    }),
  }));

  const maxCols = splitRows.reduce((max, r) => Math.max(max, r.parts.length), 1);

  const headerParts = options.firstRowAsHeader ? splitRows[0].parts : [];
  const dataEntries = options.firstRowAsHeader ? splitRows.slice(1) : splitRows;

  const columns: ColumnDef[] = Array.from({ length: maxCols }, (_, colIdx) => ({
    id: `col_${colIdx + 1}`,
    label: headerParts[colIdx]?.trim() || `Column ${colIdx + 1}`,
    visible: true,
    align: 'left',
    minWidth: 140,
  }));

  const rows: ParsedRow[] = dataEntries.map((entry, rowIdx) => {
    const cells: Record<string, string> = {};
    columns.forEach((col, colIdx) => {
      cells[col.id] = entry.parts[colIdx] ?? '';
    });

    return {
      id: `drow_${rowIdx + 1}`,
      lineNumber: entry.lineNumber,
      rawLine: entry.line,
      cells,
      flags: [],
    };
  });

  return {
    columns,
    rows,
    stats: {
      totalRows: rows.length,
      withAlias: 0,
      withNotes: 0,
      multipleNrc: 0,
      needsReview: 0,
    },
  };
}

export function parseTextData(rawText: string, options: ParseOptions): ParseResult {
  if (!rawText.trim()) {
    const emptyCols = options.mode === 'myanmar_record' ? buildMyanmarColumns(options) : [];
    return {
      columns: emptyCols,
      rows: [],
      stats: { totalRows: 0, withAlias: 0, withNotes: 0, multipleNrc: 0, needsReview: 0 },
    };
  }

  if (options.mode === 'myanmar_record') {
    return parseMyanmarRecords(rawText, options);
  }
  return parseDelimitedText(rawText, options);
}
