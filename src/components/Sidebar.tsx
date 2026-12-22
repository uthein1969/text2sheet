import React, { useRef, useState } from 'react';
import {
  FileSpreadsheet,
  FileText,
  Upload,
  RotateCcw,
  X,
  Download,
  FilePlus2,
  FolderOpen,
  AlertTriangle,
} from 'lucide-react';
import {
  DelimiterType,
  ExcelExportTarget,
  ExistingWorkbookInfo,
  ParseOptions,
} from '../types';
import { getUniqueSheetName, sanitizeSheetName } from '../lib/excelExporter';

interface SidebarProps {
  sourceFileName: string;
  totalLines: number;
  isLoadingSample: boolean;
  onTextFileUpload: (file: File, mode: 'replace' | 'append') => void;
  onReloadSample: () => void;
  options: ParseOptions;
  onOptionsChange: (next: ParseOptions) => void;
  exportTarget: ExcelExportTarget;
  onExportTargetChange: (target: ExcelExportTarget) => void;
  existingWorkbook: ExistingWorkbookInfo | null;
  onExistingWorkbookUpload: (file: File) => void;
  onClearExistingWorkbook: () => void;
  sheetName: string;
  onSheetNameChange: (name: string) => void;
  overwriteExistingSheet: boolean;
  onOverwriteExistingSheetChange: (val: boolean) => void;
  outputFileName: string;
  onOutputFileNameChange: (name: string) => void;
  onExportExcel: () => void;
  onExportCsv: () => void;
  canExport: boolean;
  visibleColCount: number;
  exportRowCount: number;
}

const DELIMITER_CHOICES: { value: DelimiterType; label: string }[] = [
  { value: 'myanmar_comma', label: 'ပုဒ်ဖြတ် ( ၊ )' },
  { value: 'comma', label: 'Comma ( , )' },
  { value: 'tab', label: 'Tab ( \\t )' },
  { value: 'pipe', label: 'Pipe ( | )' },
  { value: 'semicolon', label: 'Semicolon ( ; )' },
  { value: 'spaces', label: 'Space ၂ ခုနှင့်အထက်' },
  { value: 'custom', label: 'စိတ်ကြိုက် သတ်မှတ်မည်' },
];

export const Sidebar: React.FC<SidebarProps> = ({
  sourceFileName,
  totalLines,
  isLoadingSample,
  onTextFileUpload,
  onReloadSample,
  options,
  onOptionsChange,
  exportTarget,
  onExportTargetChange,
  existingWorkbook,
  onExistingWorkbookUpload,
  onClearExistingWorkbook,
  sheetName,
  onSheetNameChange,
  overwriteExistingSheet,
  onOverwriteExistingSheetChange,
  outputFileName,
  onOutputFileNameChange,
  onExportExcel,
  onExportCsv,
  canExport,
  visibleColCount,
  exportRowCount,
}) => {
  const txtInputRef = useRef<HTMLInputElement>(null);
  const appendTxtInputRef = useRef<HTMLInputElement>(null);
  const xlsxInputRef = useRef<HTMLInputElement>(null);
  const [dragOverTxt, setDragOverTxt] = useState(false);
  const [dragOverXlsx, setDragOverXlsx] = useState(false);

  const sanitizedSheet = sanitizeSheetName(sheetName);
  const hasSheetCollision = Boolean(
    exportTarget === 'append_sheet' &&
      existingWorkbook &&
      existingWorkbook.sheetNames.some((n) => n.toLowerCase() === sanitizedSheet.toLowerCase())
  );
  const suggestedSheetName =
    hasSheetCollision && existingWorkbook
      ? getUniqueSheetName(sanitizedSheet, existingWorkbook.sheetNames)
      : sanitizedSheet;

  const handleTxtDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOverTxt(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      onTextFileUpload(file, 'replace');
    }
  };

  const handleXlsxDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOverXlsx(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      onExistingWorkbookUpload(file);
    }
  };

  const updateOption = <K extends keyof ParseOptions>(key: K, value: ParseOptions[K]) => {
    onOptionsChange({ ...options, [key]: value });
  };

  return (
    <aside className="w-full lg:w-[304px] shrink-0 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col lg:h-full lg:overflow-y-auto">
      {/* Section 1: Source Text Input */}
      <section className="p-4 border-b border-slate-200">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xs font-semibold text-slate-900">၁. စာသားဖိုင် (Text Input)</h2>
          <button
            type="button"
            onClick={onReloadSample}
            disabled={isLoadingSample}
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-emerald-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>နမူနာဖိုင်</span>
          </button>
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragOverTxt(true);
          }}
          onDragLeave={() => setDragOverTxt(false)}
          onDrop={handleTxtDrop}
          onClick={() => txtInputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              txtInputRef.current?.click();
            }
          }}
          className={`rounded-lg border border-dashed p-3.5 transition-colors cursor-pointer ${
            dragOverTxt
              ? 'border-emerald-600 bg-emerald-50/60'
              : 'border-slate-300 bg-slate-50/70 hover:border-slate-400 hover:bg-slate-50'
          }`}
        >
          <input
            ref={txtInputRef}
            type="file"
            accept=".txt,.csv,.tsv,.log,text/plain"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onTextFileUpload(file, 'replace');
              e.target.value = '';
            }}
          />
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-md bg-white border border-slate-200 flex items-center justify-center shrink-0 text-slate-600">
              <Upload className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-800 truncate">
                Text ဖိုင် ရွေးချယ်ရန် / ဆွဲထည့်ရန်
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                .txt, .csv, .tsv (UTF-8)
              </p>
            </div>
          </div>
        </div>

        <div className="mt-2.5 flex items-center justify-between gap-2 text-xs text-slate-500">
          <div className="flex items-center gap-1.5 min-w-0">
            <FileText className="w-3.5 h-3.5 shrink-0 text-slate-400" />
            <span className="truncate font-medium text-slate-700" title={sourceFileName}>
              {sourceFileName}
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums whitespace-nowrap shrink-0">{totalLines} ကြောင်း</span>
          </div>
          <button
            type="button"
            onClick={() => appendTxtInputRef.current?.click()}
            className="text-[11px] font-medium text-emerald-700 hover:text-emerald-800 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            + ထပ်ပေါင်းမည်
          </button>
          <input
            ref={appendTxtInputRef}
            type="file"
            accept=".txt,.csv,.tsv,.log,text/plain"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onTextFileUpload(file, 'append');
              e.target.value = '';
            }}
          />
        </div>
      </section>

      {/* Section 2: Parsing Rules */}
      <section className="p-4 border-b border-slate-200">
        <h2 className="text-xs font-semibold text-slate-900 mb-3">၂. Column ခွဲထုတ်မှု စနစ်</h2>

        <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg mb-3.5">
          <button
            type="button"
            onClick={() => updateOption('mode', 'myanmar_record')}
            className={`px-2 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap truncate cursor-pointer ${
              options.mode === 'myanmar_record'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            ကိုယ်ရေးမှတ်တမ်း
          </button>
          <button
            type="button"
            onClick={() => updateOption('mode', 'delimiter')}
            className={`px-2 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap truncate cursor-pointer ${
              options.mode === 'delimiter'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            စိတ်ကြိုက် ခွဲထုတ်ရန်
          </button>
        </div>

        {options.mode === 'myanmar_record' ? (
          <div className="space-y-2.5">
            <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={options.extractAddress}
                onChange={(e) => updateOption('extractAddress', e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
              />
              <span>နေရပ်လိပ်စာ Column ခွဲထုတ်မည်</span>
            </label>

            <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={options.extractRaceReligion}
                onChange={(e) => updateOption('extractRaceReligion', e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
              />
              <span>လူမျိုး/ဘာသာ Column ခွဲထုတ်မည်</span>
            </label>

            <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={options.splitAlias}
                onChange={(e) => updateOption('splitAlias', e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
              />
              <span>အခြားအမည် (ခ) ကို Column သီးသန့်ခွဲမည်</span>
            </label>

            <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={options.extractNotes}
                onChange={(e) => updateOption('extractNotes', e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
              />
              <span>မှတ်ချက် (ဥပမာ - မမိ) သီးသန့်ခွဲမည်</span>
            </label>

            <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={options.splitNrcDetails}
                onChange={(e) => updateOption('splitNrcDetails', e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
              />
              <span>မှတ်ပုံတင် တိုင်း/မြို့နယ် ကုဒ် Column ခွဲမည်</span>
            </label>

            <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={options.normalizeU}
                onChange={(e) => updateOption('normalizeU', e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
              />
              <span>ဉီး ကို ဦး အဖြစ် စံပြုညှိမည်</span>
            </label>

            <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={options.normalizeNrcSpacing}
                onChange={(e) => updateOption('normalizeNrcSpacing', e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
              />
              <span>မှတ်ပုံတင် Space ညီညာအောင် ညှိမည်</span>
            </label>

            <div className="pt-1.5">
              <p className="text-[11px] font-medium text-slate-500 mb-1.5">ဂဏန်းပုံစံ (Numeral Style)</p>
              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => updateOption('numeralStyle', 'myanmar')}
                  className={`px-2 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    options.numeralStyle === 'myanmar'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  မြန်မာ (၁၂၃)
                </button>
                <button
                  type="button"
                  onClick={() => updateOption('numeralStyle', 'arabic')}
                  className={`px-2 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    options.numeralStyle === 'arabic'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  English (123)
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Column ပိုင်းခြားမည့် သင်္ကေတ (Delimiter)
              </label>
              <select
                value={options.delimiterType}
                onChange={(e) => updateOption('delimiterType', e.target.value as DelimiterType)}
                className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-800 focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600"
              >
                {DELIMITER_CHOICES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            {options.delimiterType === 'custom' && (
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  စိတ်ကြိုက် သင်္ကေတ ရိုက်ထည့်ရန်
                </label>
                <input
                  type="text"
                  value={options.customDelimiter}
                  onChange={(e) => updateOption('customDelimiter', e.target.value)}
                  placeholder="ဥပမာ - : သို့မဟုတ် /"
                  className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600"
                />
              </div>
            )}

            <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={options.firstRowAsHeader}
                onChange={(e) => updateOption('firstRowAsHeader', e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
              />
              <span>ပထမဆုံး စာကြောင်းကို Column ခေါင်းစဉ်အဖြစ် ယူမည်</span>
            </label>
          </div>
        )}
      </section>

      {/* Section 3: Excel Target & New Sheet */}
      <section className="p-4 flex-1 flex flex-col">
        <h2 className="text-xs font-semibold text-slate-900 mb-3">
          ၃. Excel File New Sheet သတ်မှတ်ချက်
        </h2>

        <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg mb-3.5">
          <button
            type="button"
            onClick={() => onExportTargetChange('new_file')}
            className={`inline-flex items-center justify-center gap-1 px-2 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap truncate cursor-pointer ${
              exportTarget === 'new_file'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FilePlus2 className="w-3.5 h-3.5 shrink-0" />
            <span>ဖိုင်အသစ်</span>
          </button>
          <button
            type="button"
            onClick={() => onExportTargetChange('append_sheet')}
            className={`inline-flex items-center justify-center gap-1 px-2 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap truncate cursor-pointer ${
              exportTarget === 'append_sheet'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FolderOpen className="w-3.5 h-3.5 shrink-0" />
            <span>ရှိပြီးသားဖိုင်ထဲ</span>
          </button>
        </div>

        {exportTarget === 'append_sheet' && (
          <div className="mb-3.5">
            {!existingWorkbook ? (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOverXlsx(true);
                }}
                onDragLeave={() => setDragOverXlsx(false)}
                onDrop={handleXlsxDrop}
                onClick={() => xlsxInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    xlsxInputRef.current?.click();
                  }
                }}
                className={`rounded-lg border border-dashed p-3 transition-colors cursor-pointer ${
                  dragOverXlsx
                    ? 'border-emerald-600 bg-emerald-50/60'
                    : 'border-slate-300 bg-slate-50/70 hover:border-slate-400'
                }`}
              >
                <input
                  ref={xlsxInputRef}
                  type="file"
                  accept=".xlsx,.xls"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) onExistingWorkbookUpload(file);
                    e.target.value = '';
                  }}
                />
                <div className="flex items-center gap-2.5">
                  <FileSpreadsheet className="w-5 h-5 text-emerald-700 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-800">
                      ရှိပြီးသား Excel ဖိုင် ရွေးရန်
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      မူလ Sheet များ မပျက်စီးဘဲ New Sheet ထပ်ထည့်ပေးမည်
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <FileSpreadsheet className="w-4 h-4 text-emerald-700 shrink-0" />
                    <span
                      className="text-xs font-semibold text-slate-800 truncate"
                      title={existingWorkbook.fileName}
                    >
                      {existingWorkbook.fileName}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={onClearExistingWorkbook}
                    aria-label="Remove existing Excel file"
                    className="text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <p className="text-[11px] text-slate-500 mt-2 leading-relaxed">
                  ရှိပြီးသား Sheet ({existingWorkbook.sheetNames.length}):{' '}
                  <span className="text-slate-700 font-medium">
                    {existingWorkbook.sheetNames.join(' · ')}
                  </span>
                </p>
              </div>
            )}
          </div>
        )}

        <div className="space-y-3">
          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="sheet-name-input" className="text-[11px] font-medium text-slate-600">
                New Sheet အမည်
              </label>
              <span className="text-[11px] text-slate-400 tabular-nums">
                {sanitizedSheet.length}/31
              </span>
            </div>
            <input
              id="sheet-name-input"
              type="text"
              maxLength={31}
              value={sheetName}
              onChange={(e) => onSheetNameChange(e.target.value)}
              placeholder="ဥပမာ - Data_14122026"
              className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600"
            />
            {hasSheetCollision && (
              <div className="mt-2 rounded-md border border-amber-200 bg-amber-50 p-2 text-[11px] text-amber-900">
                <div className="flex items-start gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-medium">
                      “{sanitizedSheet}” အမည်ရှိ Sheet ရှိပြီးသား ဖြစ်နေပါသည်။
                    </p>
                    <label className="mt-1.5 flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={overwriteExistingSheet}
                        onChange={(e) => onOverwriteExistingSheetChange(e.target.checked)}
                        className="rounded border-amber-400 text-amber-700 focus:ring-amber-600"
                      />
                      <span>ရှိပြီးသား Sheet ပေါ် ထပ်ရေးမည်</span>
                    </label>
                    {!overwriteExistingSheet && (
                      <p className="mt-1 text-amber-800">
                        ထပ်မရေးပါက <span className="font-semibold">“{suggestedSheetName}”</span> ဟု
                        အသစ်ဖန်တီးပေးမည်။
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          <div>
            <label
              htmlFor="output-filename-input"
              className="block text-[11px] font-medium text-slate-600 mb-1"
            >
              ထုတ်ယူမည့် Excel ဖိုင်အမည်
            </label>
            <div className="relative">
              <input
                id="output-filename-input"
                type="text"
                value={outputFileName}
                onChange={(e) => onOutputFileNameChange(e.target.value)}
                placeholder="14122026_parsed.xlsx"
                className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600"
              />
            </div>
          </div>
        </div>

        <div className="mt-5 pt-4 border-t border-slate-200 space-y-2">
          <button
            type="button"
            onClick={onExportExcel}
            disabled={!canExport || (exportTarget === 'append_sheet' && !existingWorkbook)}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 active:bg-emerald-900 transition-colors disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4 shrink-0" />
            <span>
              {exportTarget === 'append_sheet'
                ? 'New Sheet ထည့်ပြီး Excel ဒေါင်းလုဒ်ဆွဲမည်'
                : 'Excel (.xlsx) ဖိုင် ထုတ်ယူမည်'}
            </span>
          </button>

          <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
            <span className="tabular-nums">
              {exportRowCount} ကြောင်း · {visibleColCount} Column
            </span>
            <button
              type="button"
              onClick={onExportCsv}
              disabled={!canExport}
              className="font-medium text-slate-600 hover:text-emerald-700 hover:underline disabled:opacity-45 cursor-pointer whitespace-nowrap"
            >
              CSV (UTF-8) ထုတ်မည်
            </button>
          </div>
        </div>
      </section>
    </aside>
  );
};
