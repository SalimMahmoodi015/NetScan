'use client';

import { ScanHistory } from '@/types';

interface Props {
  history: ScanHistory[];
  onDelete: (id: number) => void;
  onRestore: (subnet: string) => void;
}

export default function ScanHistoryPanel({ history, onDelete, onRestore }: Props) {
  if (history.length === 0) {
    return (
      <div className="border border-slate-800 bg-[#0d1424] rounded-xl p-12 text-center">
        <p className="text-slate-700 font-mono text-4xl mb-3">[ ]</p>
        <p className="text-slate-500 font-mono text-sm">no scan history</p>
        <p className="text-slate-700 font-mono text-xs mt-1">run a scan to populate history</p>
      </div>
    );
  }

  return (
    <div className="border border-slate-800 bg-[#0d1424] rounded-xl overflow-hidden">
      {/* Header */}
      <div className="flex items-center gap-3 px-5 py-3 border-b border-slate-800">
        <div className="w-1.5 h-4 rounded-full bg-cyan-500" />
        <h3 className="text-xs font-bold text-slate-300 uppercase tracking-widest font-mono">Scan History</h3>
        <span className="ml-auto text-xs font-mono text-slate-600">{history.length} record{history.length !== 1 ? 's' : ''}</span>
      </div>

      {/* Table header */}
      <div className="grid grid-cols-12 gap-3 px-5 py-2 border-b border-slate-800/60">
        <span className="col-span-1 text-[10px] font-mono text-slate-700 uppercase tracking-wider">#</span>
        <span className="col-span-4 text-[10px] font-mono text-slate-700 uppercase tracking-wider">Subnet</span>
        <span className="col-span-2 text-[10px] font-mono text-slate-700 uppercase tracking-wider">Devices</span>
        <span className="col-span-3 text-[10px] font-mono text-slate-700 uppercase tracking-wider">Time</span>
        <span className="col-span-2 text-[10px] font-mono text-slate-700 uppercase tracking-wider">Actions</span>
      </div>

      {/* Rows */}
      <div className="divide-y divide-slate-800/40">
        {history.map((scan, i) => (
          <div key={scan.id} className="grid grid-cols-12 gap-3 px-5 py-3 hover:bg-slate-800/20 transition-colors group">
            <span className="col-span-1 text-xs font-mono text-slate-700">{String(i + 1).padStart(2, '0')}</span>
            <span className="col-span-4 text-xs font-mono text-white">{scan.subnet}</span>
            <div className="col-span-2 flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 flex-shrink-0" />
              <span className="text-xs font-mono text-emerald-400">{scan.count}</span>
            </div>
            <span className="col-span-3 text-xs font-mono text-slate-500">
              {new Date(scan.scanned_at).toLocaleDateString('en-US', {
                month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
              })}
            </span>
            <div className="col-span-2 flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
              <button
                onClick={() => onRestore(scan.subnet)}
                className="text-[10px] font-mono font-bold text-cyan-500 hover:text-cyan-300 transition-colors"
              >
                rescan
              </button>
              <span className="text-slate-700">·</span>
              <button
                onClick={() => onDelete(scan.id)}
                className="text-[10px] font-mono font-bold text-slate-600 hover:text-rose-400 transition-colors"
              >
                del
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
