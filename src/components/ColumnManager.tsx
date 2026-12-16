import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Eye, EyeOff, Plus, Trash2 } from 'lucide-react';
import { ColumnDef } from '../types';

interface ColumnManagerProps {
  columns: ColumnDef[];
  onToggleVisibility: (colId: string) => void;
  onRenameColumn: (colId: string, label: string) => void;
  onMoveColumn: (colId: string, direction: 'left' | 'right') => void;
  onAddCustomColumn: (label: string) => void;
  onRemoveCustomColumn: (colId: string) => void;
}

export const ColumnManager: React.FC<ColumnManagerProps> = ({
  columns,
  onToggleVisibility,
  onRenameColumn,
  onMoveColumn,
  onAddCustomColumn,
  onRemoveCustomColumn,
}) => {
  const [newColName, setNewColName] = useState('');

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newColName.trim();
    if (!trimmed) return;
    onAddCustomColumn(trimmed);
    setNewColName('');
  };

  return (
    <div className="bg-slate-50 border-b border-slate-200 px-5 py-3.5">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <div>
          <h3 className="text-xs font-semibold text-slate-900">
            Excel Column စီမံခန့်ခွဲရန် (အမည်ပြင် / နေရာရွှေ့ / အဖွင့်အပိတ်)
          </h3>
          <p className="text-[11px] text-slate-500 mt-0.5">
            ဖွင့်ထားသော Column များကိုသာ Excel New Sheet ထဲသို့ ထည့်သွင်းပေးပါမည်။
          </p>
        </div>

        <form onSubmit={handleAdd} className="flex items-center gap-2">
          <input
            type="text"
            value={newColName}
            onChange={(e) => setNewColName(e.target.value)}
            placeholder="Column အသစ်အမည် (ဥပမာ - နေရပ်)"
            className="w-56 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600"
          />
          <button
            type="submit"
            disabled={!newColName.trim()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Column ထည့်မည်</span>
          </button>
        </form>
      </div>

      <div className="flex flex-wrap gap-2">
        {columns.map((col, idx) => {
          const isCustom = col.id.startsWith('custom_');
          return (
            <div
              key={col.id}
              className={`flex items-center gap-1.5 rounded-md border px-2 py-1.5 bg-white transition-colors ${
                col.visible ? 'border-slate-300' : 'border-slate-200 opacity-60'
              }`}
            >
              <button
                type="button"
                onClick={() => onToggleVisibility(col.id)}
                title={col.visible ? 'Column ဖျောက်ရန်' : 'Column ပြန်ဖွင့်ရန်'}
                className="text-slate-500 hover:text-emerald-700 cursor-pointer p-0.5"
              >
                {col.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              </button>

              <input
                type="text"
                value={col.label}
                onChange={(e) => onRenameColumn(col.id, e.target.value)}
                aria-label={`Column name for ${col.id}`}
                className="w-32 text-xs font-medium text-slate-800 bg-transparent border-b border-transparent hover:border-slate-300 focus:border-emerald-600 focus:outline-none px-0.5 py-0.5"
              />

              <div className="flex items-center border-l border-slate-200 pl-1 gap-0.5">
                <button
                  type="button"
                  onClick={() => onMoveColumn(col.id, 'left')}
                  disabled={idx === 0}
                  aria-label="Move column left"
                  className="p-0.5 text-slate-400 hover:text-slate-700 disabled:opacity-25 cursor-pointer"
                >
                  <ArrowLeft className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => onMoveColumn(col.id, 'right')}
                  disabled={idx === columns.length - 1}
                  aria-label="Move column right"
                  className="p-0.5 text-slate-400 hover:text-slate-700 disabled:opacity-25 cursor-pointer"
                >
                  <ArrowRight className="w-3 h-3" />
                </button>
                {isCustom && (
                  <button
                    type="button"
                    onClick={() => onRemoveCustomColumn(col.id)}
                    aria-label="Remove custom column"
                    className="p-0.5 text-slate-400 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
