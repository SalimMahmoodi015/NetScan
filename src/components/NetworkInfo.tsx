'use client';

import { NetworkInfo } from '@/types';

interface Props { info: NetworkInfo | null; loading: boolean; }

export default function NetworkInfoCard({ info, loading }: Props) {
  const items = [
    { label: 'LOCAL IP',  value: info?.local_ip,  icon: '◈' },
    { label: 'HOSTNAME',  value: info?.hostname,  icon: '◉' },
    { label: 'SUBNET',    value: info?.subnet,    icon: '◎' },
  ];

  return (
    <div className="grid grid-cols-3 gap-3">
      {items.map((item) => (
        <div key={item.label} className="relative overflow-hidden rounded-xl border border-cyan-900/40 bg-[#0d1424] p-4 group hover:border-cyan-500/40 transition-colors">
          <div className="absolute top-0 left-0 w-full h-0.5 bg-gradient-to-r from-transparent via-cyan-500/50 to-transparent" />
          <p className="text-cyan-600 text-[10px] font-bold tracking-widest font-mono mb-2">{item.icon} {item.label}</p>
          {loading ? (
            <div className="h-4 w-28 bg-slate-800 rounded animate-pulse" />
          ) : (
            <p className="text-white font-mono text-sm font-bold truncate">{item.value ?? '—'}</p>
          )}
        </div>
      ))}
    </div>
  );
}
