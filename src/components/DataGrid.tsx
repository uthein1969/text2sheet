import React, { useState } from 'react';
import { Plus, Trash2, AlertCircle, FileUp, RotateCcw } from 'lucide-react';
import { ColumnDef, ParsedRow } from '../types';

interface DataGridProps {
  columns: ColumnDef[];
  rows: ParsedRow[];
  totalRowCount: number;
  searchQuery: string;
  onCellChange: (rowId: string, colId: string, value: string) => void;
  onDeleteRow: (rowId: string) => void;
  onAddRow: () => void;
  onClearFilter: () => void;
  onUploadClick: () => void;
  onReloadSample: () => void;
}

interface EditingCell {
  rowId: string;
  colId: string;
}

const FLAG_LABELS: Record<string, string> = {
  multiple_nrc: 'မှတ်ပုံတင် ၂ ခု',
  missing_nrc: 'မှတ်ပုံတင် မတွေ့ပါ',
  missing_father: 'အဘအမည် မတွေ့ပါ',
  unparsed: 'စစ်ဆေးရန်',
};

export const DataGrid: React.FC<DataGridProps> = ({
  columns,
  rows,
  totalRowCount,
  searchQuery,
  onCellChange,
  onDeleteRow,
  onAddRow,
  onClearFilter,
  onUploadClick,
  onReloadSample,
}) => {
  const [editing, setEditing] = useState<EditingCell | null>(null);
  const visibleCols = columns.filter((c) => c.visible);

  // Empty state: no data loaded at all
  if (totalRowCount === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-12 text-center bg-white">
        <div className="w-12 h-12 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-500 mb-4">
          <FileUp className="w-5 h-5" />
        </div>
        <h3 className="text-sm font-semibold text-slate-900">
          စာရင်းအချက်အလက် မရှိသေးပါ
        </h3>
        <p className="text-xs text-slate-500 mt-1.5 max-w-md leading-relaxed">
          Text ဖိုင် (.txt) တစ်ခုခု တင်သွင်းပါ သို့မဟုတ် “စာသားမူရင်း” ဘက်သို့ ပြောင်း၍ စာသားများ တိုက်ရိုက် Paste လုပ်ပြီး Excel Column များ ခွဲထုတ်နိုင်ပါသည်။
        </p>
        <div className="mt-5 flex items-center gap-3">
          <button
            type="button"
            onClick={onUploadClick}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            <FileUp className="w-3.5 h-3.5" />
            <span>Text ဖိုင် တင်သွင်းမည်</span>
          </button>
          <button
            type="button"
            onClick={onReloadSample}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-medium hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>နမူနာဖိုင် ဖွင့်ကြည့်မည်</span>
          </button>
        </div>
      </div>
    );
  }

  // Empty search / filter result state
  if (rows.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-12 text-center bg-white">
        <p className="text-sm font-semibold text-slate-800">
          “{searchQuery || 'ရွေးထားသော စစ်ထုတ်မှု'}” နှင့် ကိုက်ညီသော စာကြောင်း မတွေ့ပါ
        </p>
        <p className="text-xs text-slate-500 mt-1">
          ရှာဖွေမှုစာသား ပြန်ရှင်းပြီး စာရင်းအားလုံးကို ကြည့်ရှုနိုင်ပါသည်။
        </p>
        <button
          type="button"
          onClick={onClearFilter}
          className="mt-4 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
        >
          စစ်ထုတ်မှု ရှင်းလင်းမည်
        </button>
      </div>
    );
  }

  const moveSelection = (rowIdx: number, colIdx: number, deltaRow: number, deltaCol: number) => {
    const nextRow = rows[rowIdx + deltaRow];
    const nextCol = visibleCols[colIdx + deltaCol];
    if (nextRow && nextCol) {
      setEditing({ rowId: nextRow.id, colId: nextCol.id });
    } else {
      setEditing(null);
    }
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-white">
      <div className="flex-1 overflow-auto">
        <table className="w-full border-collapse text-left">
          <thead className="sticky top-0 z-10 bg-slate-100 border-b border-slate-200">
            <tr>
              <th className="w-10 px-2 py-2.5 text-[11px] font-semibold text-slate-500 text-center border-r border-slate-200 select-none">
                #
              </th>
              {visibleCols.map((col, idx) => (
                <th
                  key={col.id}
                  style={{ minWidth: col.minWidth ? `${col.minWidth}px` : '140px' }}
                  className={`px-3 py-2.5 text-xs font-semibold text-slate-800 border-r border-slate-200 whitespace-nowrap select-none ${
                    col.align === 'center'
                      ? 'text-center'
                      : col.align === 'right'
                      ? 'text-right'
                      : 'text-left'
                  }`}
                >
                  <span className="font-mono text-[10px] text-slate-400 mr-1.5">
                    {String.fromCharCode(65 + (idx % 26))}
                  </span>
                  <span>{col.label}</span>
                </th>
              ))}
              <th className="w-28 px-3 py-2.5 text-[11px] font-semibold text-slate-500 whitespace-nowrap select-none">
                စစ်ဆေးချက်
              </th>
              <th className="w-10 px-2 py-2.5 text-center select-none" aria-label="Row actions" />
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-200 text-[13px] text-slate-800">
            {rows.map((row, rowIdx) => {
              const warningFlags = row.flags.filter((f) => f !== 'has_note');
              const hasWarning = warningFlags.length > 0;

              return (
                <tr
                  key={row.id}
                  className={`group transition-colors ${
                    hasWarning ? 'bg-amber-50/40 hover:bg-amber-50/75' : 'hover:bg-slate-50/90'
                  }`}
                >
                  <td
                    className="px-2 py-2 text-[11px] font-mono tabular-nums text-slate-400 text-center border-r border-slate-200 select-none"
                    title={row.rawLine}
                  >
                    {rowIdx + 1}
                  </td>

                  {visibleCols.map((col, colIdx) => {
                    const value = row.cells[col.id] ?? '';
                    const isEditing = editing?.rowId === row.id && editing?.colId === col.id;

                    return (
                      <td
                        key={col.id}
                        onClick={() => setEditing({ rowId: row.id, colId: col.id })}
                        className={`p-0 border-r border-slate-200 align-middle cursor-text ${
                          col.isNumeric ? 'tabular-nums' : ''
                        } ${
                          col.align === 'center'
                            ? 'text-center'
                            : col.align === 'right'
                            ? 'text-right'
                            : 'text-left'
                        }`}
                      >
                        {isEditing ? (
                          <input
                            type="text"
                            autoFocus
                            value={value}
                            onChange={(e) => onCellChange(row.id, col.id, e.target.value)}
                            onBlur={() => setEditing(null)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                moveSelection(rowIdx, colIdx, 1, 0);
                              } else if (e.key === 'Tab') {
                                e.preventDefault();
                                moveSelection(rowIdx, colIdx, 0, e.shiftKey ? -1 : 1);
                              } else if (e.key === 'Escape') {
                                setEditing(null);
                              }
                            }}
                            className="w-full h-full min-h-[38px] px-3 py-2 text-[13px] bg-white text-slate-900 outline-none ring-2 ring-inset ring-emerald-600"
                          />
                        ) : (
                          <div className="px-3 py-2 min-h-[38px] flex items-center">
                            <span
                              className={`w-full ${
                                col.align === 'center'
                                  ? 'text-center'
                                  : col.align === 'right'
                                  ? 'text-right'
                                  : 'text-left'
                              } ${value ? 'text-slate-900' : 'text-slate-300'}`}
                            >
                              {value || '—'}
                            </span>
                          </div>
                        )}
                      </td>
                    );
                  })}

                  <td className="px-3 py-2 text-[11px] whitespace-nowrap align-middle">
                    {hasWarning ? (
                      <span
                        className="inline-flex items-center gap-1 font-medium text-amber-700"
                        title={row.rawLine}
                      >
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>{warningFlags.map((f) => FLAG_LABELS[f] ?? f).join(' · ')}</span>
                      </span>
                    ) : (
                      <span className="text-slate-400">အဆင်သင့်</span>
                    )}
                  </td>

                  <td className="px-2 py-2 text-center align-middle">
                    <button
                      type="button"
                      onClick={() => onDeleteRow(row.id)}
                      title="ဤအတန်းကို ဖျက်ရန်"
                      aria-label={`Delete row ${rowIdx + 1}`}
                      className="p-1 rounded text-slate-300 group-hover:text-slate-500 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Bottom quick action bar */}
      <div className="border-t border-slate-200 bg-slate-50 px-4 py-2 flex items-center justify-between gap-4 text-xs text-slate-500 shrink-0">
        <button
          type="button"
          onClick={onAddRow}
          className="inline-flex items-center gap-1.5 font-medium text-slate-700 hover:text-emerald-700 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>အတန်းအသစ် ထည့်ရန်</span>
        </button>
        <span className="text-[11px] text-slate-400 hidden sm:inline">
          ဇယားအကွက် တစ်ခုချင်းစီကို နှိပ်၍ တိုက်ရိုက် ပြင်ဆင်နိုင်ပါသည် (Enter ဖြင့် အောက်ဆင်း / Tab ဖြင့် ဘေးရွှေ့)
        </span>
      </div>
    </div>
  );
};
