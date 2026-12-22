import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Columns3,
  Copy,
  Download,
  FileText,
  Search,
  Table2,
  X,
} from 'lucide-react';
import {
  ColumnDef,
  ExcelExportTarget,
  ExistingWorkbookInfo,
  ParseOptions,
  ParsedRow,
} from './types';
import { formatDigits, parseTextData } from './lib/parser';
import {
  buildTsvString,
  exportToCsvUtf8,
  exportToExcelSheet,
  inspectExistingWorkbook,
  sanitizeSheetName,
} from './lib/excelExporter';
import { SAMPLE_ADDRESS_FALLBACK_TEXT } from './lib/sampleData';
import { Sidebar } from './components/Sidebar';
import { ColumnManager } from './components/ColumnManager';
import { DataGrid } from './components/DataGrid';
import { RawTextEditor } from './components/RawTextEditor';

const SAMPLE_FILE_URL = '/assets/aistudio/21122026_1ecfd5ed.txt';
const SAMPLE_FILE_NAME = '21122026_1ecfd5ed.txt';

const DEFAULT_OPTIONS: ParseOptions = {
  mode: 'myanmar_record',
  splitAlias: false,
  extractNotes: false,
  extractRaceReligion: true,
  extractAddress: true,
  splitNrcDetails: false,
  normalizeU: true,
  normalizeNrcSpacing: true,
  numeralStyle: 'myanmar',
  delimiterType: 'myanmar_comma',
  customDelimiter: '|',
  firstRowAsHeader: false,
};

type ViewTab = 'table' | 'raw';
type FilterMode = 'all' | 'alias' | 'notes' | 'review';

interface NoticeState {
  type: 'success' | 'error';
  message: string;
}

function deriveBaseName(fileName: string): string {
  return fileName.replace(/\.[^.]+$/, '').replace(/_[a-f0-9]{6,}$/i, '') || 'parsed_data';
}

export default function App() {
  const [rawText, setRawText] = useState<string>('');
  const [sourceFileName, setSourceFileName] = useState<string>(SAMPLE_FILE_NAME);
  const [isLoadingSample, setIsLoadingSample] = useState<boolean>(true);
  const [options, setOptions] = useState<ParseOptions>(DEFAULT_OPTIONS);

  const [columns, setColumns] = useState<ColumnDef[]>([]);
  const [rows, setRows] = useState<ParsedRow[]>([]);

  const [activeView, setActiveView] = useState<ViewTab>('table');
  const [showColumnManager, setShowColumnManager] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [filterMode, setFilterMode] = useState<FilterMode>('all');

  // Excel target state
  const [exportTarget, setExportTarget] = useState<ExcelExportTarget>('new_file');
  const [existingWorkbook, setExistingWorkbook] = useState<ExistingWorkbookInfo | null>(null);
  const [sheetName, setSheetName] = useState<string>('Data_21122026');
  const [overwriteExistingSheet, setOverwriteExistingSheet] = useState<boolean>(false);
  const [outputFileName, setOutputFileName] = useState<string>('21122026_parsed.xlsx');

  const [notice, setNotice] = useState<NoticeState | null>(null);
  const [copiedTsv, setCopiedTsv] = useState<boolean>(false);
  const hiddenQuickUploadRef = useRef<HTMLInputElement>(null);

  const showNotice = useCallback((type: 'success' | 'error', message: string) => {
    setNotice({ type, message });
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 5500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const loadSampleFile = useCallback(async () => {
    setIsLoadingSample(true);
    try {
      let text = SAMPLE_ADDRESS_FALLBACK_TEXT;
      try {
        const response = await fetch(SAMPLE_FILE_URL);
        if (response.ok) {
          const fetched = await response.text();
          if (fetched.trim() && !fetched.trimStart().toLowerCase().startsWith('<!doctype html')) {
            text = fetched;
          }
        }
      } catch {
        // Use embedded fallback sample text if external asset is unavailable
      }
      setRawText(text);
      setSourceFileName(SAMPLE_FILE_NAME);
      setSheetName('Data_21122026');
      if (!existingWorkbook) {
        setOutputFileName('21122026_parsed.xlsx');
      }
      setSearchQuery('');
      setFilterMode('all');
    } finally {
      setIsLoadingSample(false);
    }
  }, [existingWorkbook]);

  useEffect(() => {
    loadSampleFile();
  }, []);

  // Re-parse whenever rawText or options change
  useEffect(() => {
    const parsed = parseTextData(rawText, options);
    setColumns((prevCols) => {
      // Preserve any custom columns the user explicitly added
      const customCols = prevCols.filter((c) => c.id.startsWith('custom_'));
      const prevMap = new Map<string, ColumnDef>(prevCols.map((c) => [c.id, c]));
      const mergedParsed = parsed.columns.map((col) => {
        const existing = prevMap.get(col.id);
        if (existing) {
          return {
            ...col,
            visible: existing.visible,
          };
        }
        return col;
      });
      return [...mergedParsed, ...customCols];
    });
    setRows(parsed.rows);
  }, [rawText, options]);

  // Derived stats directly from live rows (reflects inline edits/deletions)
  const stats = useMemo(() => {
    let withAlias = 0;
    let withNotes = 0;
    let needsReview = 0;
    for (const r of rows) {
      if ((r.cells.alias ?? '').trim()) withAlias++;
      if ((r.cells.note ?? '').trim()) withNotes++;
      if (r.flags.some((f) => f !== 'has_note')) needsReview++;
    }
    return {
      totalRows: rows.length,
      withAlias,
      withNotes,
      needsReview,
    };
  }, [rows]);

  // Filtered rows for display
  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rows.filter((row) => {
      if (filterMode === 'alias' && !(row.cells.alias ?? '').trim()) return false;
      if (filterMode === 'notes' && !(row.cells.note ?? '').trim()) return false;
      if (filterMode === 'review' && !row.flags.some((f) => f !== 'has_note')) return false;

      if (!q) return true;
      return (
        Object.values(row.cells).some((v) => String(v).toLowerCase().includes(q)) ||
        row.rawLine.toLowerCase().includes(q)
      );
    });
  }, [rows, searchQuery, filterMode]);

  const visibleColumns = useMemo(() => columns.filter((c) => c.visible), [columns]);

  // Handlers
  const handleTextFileUpload = useCallback(
    async (file: File, mode: 'replace' | 'append') => {
      try {
        const text = await file.text();
        if (mode === 'append' && rawText.trim()) {
          setRawText((prev) => `${prev.replace(/\s+$/, '')}\n${text}`);
          setSourceFileName((prev) => `${prev} + ${file.name}`);
          showNotice('success', `“${file.name}” မှ စာကြောင်းများကို ပေါင်းထည့်ပြီးပါပြီ။`);
        } else {
          setRawText(text);
          setSourceFileName(file.name);
          const base = deriveBaseName(file.name);
          setSheetName(sanitizeSheetName(`Data_${base}`));
          if (exportTarget === 'new_file') {
            setOutputFileName(`${base}_parsed.xlsx`);
          }
          setSearchQuery('');
          setFilterMode('all');
          showNotice('success', `“${file.name}” ဖိုင်ကို အောင်မြင်စွာ ဖတ်ရှုပြီးပါပြီ။`);
        }
      } catch {
        showNotice('error', 'Text ဖိုင်ကို ဖတ်ရှု၍ မရပါ။ UTF-8 Text ဖိုင် ဟုတ်မဟုတ် စစ်ဆေးပါ။');
      }
    },
    [rawText, exportTarget, showNotice]
  );

  const handleExistingWorkbookUpload = useCallback(
    async (file: File) => {
      try {
        const info = await inspectExistingWorkbook(file);
        setExistingWorkbook(info);
        setOutputFileName(info.fileName.replace(/\.xls$/i, '.xlsx'));
        showNotice(
          'success',
          `“${info.fileName}” ကို ဖတ်ရှုပြီးပါပြီ (ရှိပြီးသား Sheet ${info.sheetNames.length} ခု)။`
        );
      } catch {
        showNotice('error', 'Excel ဖိုင် (.xlsx / .xls) ကို ဖတ်ရှု၍ မရပါ။');
      }
    },
    [showNotice]
  );

  const handleExportTargetChange = (target: ExcelExportTarget) => {
    setExportTarget(target);
    if (target === 'new_file') {
      const base = deriveBaseName(sourceFileName);
      setOutputFileName(`${base}_parsed.xlsx`);
    } else if (existingWorkbook) {
      setOutputFileName(existingWorkbook.fileName.replace(/\.xls$/i, '.xlsx'));
    }
  };

  const handleCellChange = useCallback((rowId: string, colId: string, value: string) => {
    setRows((prev) =>
      prev.map((row) =>
        row.id === rowId
          ? {
              ...row,
              cells: {
                ...row.cells,
                [colId]: value,
              },
            }
          : row
      )
    );
  }, []);

  const handleDeleteRow = useCallback((rowId: string) => {
    setRows((prev) => prev.filter((r) => r.id !== rowId));
  }, []);

  const handleAddRow = useCallback(() => {
    const nextIndex = rows.length + 1;
    const cells: Record<string, string> = {};
    const serialSuffix = options.numeralStyle === 'myanmar' ? '။' : '.';
    columns.forEach((col) => {
      cells[col.id] =
        col.id === 'serial'
          ? `${formatDigits(String(nextIndex), options.numeralStyle)}${serialSuffix}`
          : '';
    });
    const newRow: ParsedRow = {
      id: `manual_${Date.now()}`,
      lineNumber: nextIndex,
      rawLine: '',
      cells,
      flags: [],
    };
    setRows((prev) => [...prev, newRow]);
  }, [columns, rows.length, options.numeralStyle]);

  const handleToggleColumn = useCallback((colId: string) => {
    setColumns((prev) => {
      const target = prev.find((c) => c.id === colId);
      const visibleCount = prev.filter((c) => c.visible).length;
      if (target?.visible && visibleCount <= 1) {
        return prev;
      }
      return prev.map((c) => (c.id === colId ? { ...c, visible: !c.visible } : c));
    });
  }, []);

  const handleRenameColumn = useCallback((colId: string, label: string) => {
    setColumns((prev) => prev.map((c) => (c.id === colId ? { ...c, label } : c)));
  }, []);

  const handleMoveColumn = useCallback((colId: string, direction: 'left' | 'right') => {
    setColumns((prev) => {
      const idx = prev.findIndex((c) => c.id === colId);
      if (idx < 0) return prev;
      const swapIdx = direction === 'left' ? idx - 1 : idx + 1;
      if (swapIdx < 0 || swapIdx >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(idx, 1);
      copy.splice(swapIdx, 0, moved);
      return copy;
    });
  }, []);

  const handleAddCustomColumn = useCallback(
    (label: string) => {
      const normalized = label.trim().toLowerCase();
      // If user explicitly adds an Address or Race/Religion column, bind to the parsed data field
      if (
        options.mode === 'myanmar_record' &&
        (normalized.includes('နေရပ်') || normalized.includes('လိပ်စာ') || normalized.includes('address'))
      ) {
        setOptions((prev) => ({ ...prev, extractAddress: true }));
        setColumns((prev) => {
          const exists = prev.some((c) => c.id === 'address');
          if (exists) {
            return prev.map((c) => (c.id === 'address' ? { ...c, label, visible: true } : c));
          }
          return [...prev, { id: 'address', label, visible: true, align: 'left', minWidth: 320 }];
        });
        return;
      }

      if (
        options.mode === 'myanmar_record' &&
        (normalized.includes('လူမျိုး') || normalized.includes('ဘာသာ') || normalized.includes('religion'))
      ) {
        setOptions((prev) => ({ ...prev, extractRaceReligion: true }));
        setColumns((prev) => {
          const exists = prev.some((c) => c.id === 'race_religion');
          if (exists) {
            return prev.map((c) => (c.id === 'race_religion' ? { ...c, label, visible: true } : c));
          }
          return [...prev, { id: 'race_religion', label, visible: true, align: 'left', minWidth: 135 }];
        });
        return;
      }

      const id = `custom_${Date.now()}`;
      setColumns((prev) => [
        ...prev,
        { id, label, visible: true, align: 'left', minWidth: 140 },
      ]);
    },
    [options.mode]
  );

  const handleRemoveCustomColumn = useCallback((colId: string) => {
    setColumns((prev) => prev.filter((c) => c.id !== colId));
  }, []);

  const handleExportExcel = useCallback(() => {
    if (rows.length === 0 || visibleColumns.length === 0) return;
    if (exportTarget === 'append_sheet' && !existingWorkbook) {
      showNotice('error', 'ရှိပြီးသား Excel ဖိုင် (.xlsx) ကို ဦးစွာ ရွေးချယ်ထည့်သွင်းပါ။');
      return;
    }

    try {
      const result = exportToExcelSheet({
        columns,
        rows,
        sheetName,
        fileName: outputFileName,
        existingWorkbook: exportTarget === 'append_sheet' ? existingWorkbook : null,
        overwriteExistingSheet,
      });

      const actionDesc =
        exportTarget === 'append_sheet'
          ? `“${result.finalFileName}” ဖိုင်ထဲသို့ Sheet အသစ် “${result.finalSheetName}” (စုစုပေါင်း Sheet ${result.totalSheets} ခု) အဖြစ် ${result.exportedRows} ကြောင်း ပို့ဆောင်ပြီးပါပြီ။`
          : `“${result.finalFileName}” (Sheet: “${result.finalSheetName}”) အဖြစ် ${result.exportedRows} ကြောင်း · ${result.exportedCols} Column ထုတ်ယူပြီးပါပြီ။`;

      showNotice('success', actionDesc);
    } catch {
      showNotice('error', 'Excel ဖိုင် ထုတ်ယူရာတွင် အမှားအယွင်း ဖြစ်ပေါ်နေပါသည်။');
    }
  }, [
    rows,
    visibleColumns.length,
    exportTarget,
    existingWorkbook,
    columns,
    sheetName,
    outputFileName,
    overwriteExistingSheet,
    showNotice,
  ]);

  const handleExportCsv = useCallback(() => {
    if (rows.length === 0 || visibleColumns.length === 0) return;
    exportToCsvUtf8(columns, rows, outputFileName);
    showNotice('success', `CSV (UTF-8) ဖိုင်အဖြစ် ${rows.length} ကြောင်း ထုတ်ယူပြီးပါပြီ။`);
  }, [columns, rows, outputFileName, visibleColumns.length, showNotice]);

  const handleCopyTsv = useCallback(async () => {
    if (rows.length === 0 || visibleColumns.length === 0) return;
    try {
      const tsv = buildTsvString(columns, rows);
      await navigator.clipboard.writeText(tsv);
      setCopiedTsv(true);
      showNotice('success', 'Excel / Google Sheets ထဲ တိုက်ရိုက် Ctrl+V ကပ်ရန် Copy ကူးပြီးပါပြီ။');
      window.setTimeout(() => setCopiedTsv(false), 2000);
    } catch {
      showNotice('error', 'Clipboard သို့ Copy ကူး၍ မရပါ။');
    }
  }, [columns, rows, visibleColumns.length, showNotice]);

  const canExport = rows.length > 0 && visibleColumns.length > 0;

  return (
    <div className="min-h-screen lg:h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Hidden file input for Empty-State quick upload button */}
      <input
        ref={hiddenQuickUploadRef}
        type="file"
        accept=".txt,.csv,.tsv,.log,text/plain"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleTextFileUpload(file, 'replace');
          e.target.value = '';
        }}
      />

      {/* Top Bar Contract (SaaS & Dashboard Reference): Breadcrumb left, 2 clean single-line actions right */}
      <header className="h-14 shrink-0 bg-white border-b border-slate-200 px-5 flex items-center justify-between gap-6">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            Text2Sheet
          </span>
          <span className="text-slate-300 select-none" aria-hidden="true">
            /
          </span>
          <span className="text-sm font-medium text-slate-500 truncate">
            {sourceFileName}
          </span>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleCopyTsv}
            disabled={!canExport}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-45 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copiedTsv ? (
              <Check className="w-3.5 h-3.5 text-emerald-700" />
            ) : (
              <Copy className="w-3.5 h-3.5 text-slate-500" />
            )}
            <span>{copiedTsv ? 'ကူးပြီးပါပြီ' : 'Copy (Excel Paste)'}</span>
          </button>

          <button
            type="button"
            onClick={handleExportExcel}
            disabled={!canExport || (exportTarget === 'append_sheet' && !existingWorkbook)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 active:bg-emerald-900 disabled:opacity-45 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            <span>Excel New Sheet ထုတ်မည်</span>
          </button>
        </div>
      </header>

      {/* Main Workspace */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0">
        <Sidebar
          sourceFileName={sourceFileName}
          totalLines={rows.length}
          isLoadingSample={isLoadingSample}
          onTextFileUpload={handleTextFileUpload}
          onReloadSample={loadSampleFile}
          options={options}
          onOptionsChange={setOptions}
          exportTarget={exportTarget}
          onExportTargetChange={handleExportTargetChange}
          existingWorkbook={existingWorkbook}
          onExistingWorkbookUpload={handleExistingWorkbookUpload}
          onClearExistingWorkbook={() => {
            setExistingWorkbook(null);
            const base = deriveBaseName(sourceFileName);
            setOutputFileName(`${base}_parsed.xlsx`);
          }}
          sheetName={sheetName}
          onSheetNameChange={setSheetName}
          overwriteExistingSheet={overwriteExistingSheet}
          onOverwriteExistingSheetChange={setOverwriteExistingSheet}
          outputFileName={outputFileName}
          onOutputFileNameChange={setOutputFileName}
          onExportExcel={handleExportExcel}
          onExportCsv={handleExportCsv}
          canExport={canExport}
          visibleColCount={visibleColumns.length}
          exportRowCount={rows.length}
        />

        {/* Right Primary Viewport */}
        <main className="flex-1 flex flex-col min-w-0 min-h-[560px] lg:min-h-0 bg-white">
          {/* Notification Strip (appears only after real user action) */}
          {notice && (
            <div
              role="status"
              className={`px-5 py-2.5 border-b text-xs flex items-center justify-between gap-4 ${
                notice.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-red-50 border-red-200 text-red-900'
              }`}
            >
              <span className="font-medium">{notice.message}</span>
              <button
                type="button"
                onClick={() => setNotice(null)}
                aria-label="Close notice"
                className="p-0.5 hover:opacity-75 cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Workspace Toolbar */}
          <div className="px-5 py-3 border-b border-slate-200 bg-white flex flex-wrap items-center justify-between gap-3 shrink-0">
            {/* Left: Quiet unboxed metadata + filter controls */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <div className="flex items-center gap-2 text-xs text-slate-600 tabular-nums">
                <span className="font-semibold text-slate-900">{stats.totalRows} ကြောင်း</span>
                <span className="text-slate-300" aria-hidden="true">·</span>
                <span>{visibleColumns.length} Column</span>
                {options.mode === 'myanmar_record' && (
                  <>
                    {options.splitAlias && (
                      <>
                        <span className="text-slate-300" aria-hidden="true">·</span>
                        <span>အခြားအမည် {stats.withAlias}</span>
                      </>
                    )}
                    {options.extractNotes && (
                      <>
                        <span className="text-slate-300" aria-hidden="true">·</span>
                        <span>မှတ်ချက် {stats.withNotes}</span>
                      </>
                    )}
                    {stats.needsReview > 0 && (
                      <>
                        <span className="text-slate-300" aria-hidden="true">·</span>
                        <span className="font-medium text-amber-700">
                          စစ်ဆေးရန် {stats.needsReview}
                        </span>
                      </>
                    )}
                  </>
                )}
              </div>

              {activeView === 'table' && options.mode === 'myanmar_record' && rows.length > 0 && (
                <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setFilterMode('all')}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      filterMode === 'all'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    အားလုံး
                  </button>
                  {options.splitAlias && (
                    <button
                      type="button"
                      onClick={() => setFilterMode('alias')}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                        filterMode === 'alias'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      အခြားအမည်ပါ
                    </button>
                  )}
                  {options.extractNotes && (
                    <button
                      type="button"
                      onClick={() => setFilterMode('notes')}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                        filterMode === 'notes'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      မှတ်ချက်ပါ
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setFilterMode('review')}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      filterMode === 'review'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    စစ်ဆေးရန် ({stats.needsReview})
                  </button>
                </div>
              )}
            </div>

            {/* Right: Search, Column Manager toggle, Table/Raw switch */}
            <div className="flex flex-wrap items-center gap-2">
              {activeView === 'table' && (
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="အမည်၊ မှတ်ပုံတင် ရှာရန်..."
                    className="w-48 sm:w-56 pl-8 pr-7 py-1.5 rounded-lg border border-slate-300 bg-white text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Clear search"
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              )}

              {activeView === 'table' && (
                <button
                  type="button"
                  onClick={() => setShowColumnManager((prev) => !prev)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    showColumnManager
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Columns3 className="w-3.5 h-3.5" />
                  <span>Column စီမံရန်</span>
                </button>
              )}

              <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => setActiveView('table')}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    activeView === 'table'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Table2 className="w-3.5 h-3.5" />
                  <span>ဇယား</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveView('raw')}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    activeView === 'raw'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>စာသားမူရင်း</span>
                </button>
              </div>
            </div>
          </div>

          {/* Optional Column Manager Panel */}
          {activeView === 'table' && showColumnManager && columns.length > 0 && (
            <ColumnManager
              columns={columns}
              onToggleVisibility={handleToggleColumn}
              onRenameColumn={handleRenameColumn}
              onMoveColumn={handleMoveColumn}
              onAddCustomColumn={handleAddCustomColumn}
              onRemoveCustomColumn={handleRemoveCustomColumn}
            />
          )}

          {/* Main Content View: Loading Skeleton, Editable Grid, or Raw Text Editor */}
          {isLoadingSample ? (
            <div className="flex-1 p-5 space-y-2.5 bg-white">
              {Array.from({ length: 10 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-9 rounded bg-slate-100 animate-pulse"
                />
              ))}
            </div>
          ) : activeView === 'table' ? (
            <DataGrid
              columns={columns}
              rows={filteredRows}
              totalRowCount={rows.length}
              searchQuery={searchQuery}
              onCellChange={handleCellChange}
              onDeleteRow={handleDeleteRow}
              onAddRow={handleAddRow}
              onClearFilter={() => {
                setSearchQuery('');
                setFilterMode('all');
              }}
              onUploadClick={() => hiddenQuickUploadRef.current?.click()}
              onReloadSample={loadSampleFile}
            />
          ) : (
            <RawTextEditor
              value={rawText}
              onChange={(next) => {
                setRawText(next);
              }}
              onClear={() => setRawText('')}
              onReloadSample={loadSampleFile}
            />
          )}
        </main>
      </div>
    </div>
  );
}
