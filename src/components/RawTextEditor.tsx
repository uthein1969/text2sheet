import React from 'react';
import { Trash2, RotateCcw } from 'lucide-react';

interface RawTextEditorProps {
  value: string;
  onChange: (next: string) => void;
  onClear: () => void;
  onReloadSample: () => void;
}

export const RawTextEditor: React.FC<RawTextEditorProps> = ({
  value,
  onChange,
  onClear,
  onReloadSample,
}) => {
  const lineCount = value ? value.replace(/\r\n/g, '\n').split('\n').filter((l) => l.trim()).length : 0;

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-white">
      <div className="px-5 py-2.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-4">
        <div className="text-xs text-slate-600">
          <span className="font-medium text-slate-800">စာသားမူရင်း တိုက်ရိုက်ပြင်ဆင်ရန်</span>
          <span className="mx-2 text-slate-300" aria-hidden="true">·</span>
          <span className="tabular-nums text-slate-500">စာကြောင်း {lineCount} ကြောင်း</span>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onReloadSample}
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-emerald-700 transition-colors cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>နမူနာဖိုင် ပြန်ထည့်ရန်</span>
          </button>
          <button
            type="button"
            onClick={onClear}
            disabled={!value}
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-red-600 disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>အားလုံးရှင်းမည်</span>
          </button>
        </div>
      </div>

      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        spellCheck={false}
        placeholder="Text ဖိုင်ထဲမှ စာကြောင်းများကို ဤနေရာတွင် တိုက်ရိုက် Paste လုပ်နိုင်ပါသည်..."
        className="flex-1 w-full p-5 font-mono text-[13px] leading-7 text-slate-800 bg-white resize-none focus:outline-none"
      />
    </div>
  );
};
