'use client';

import { useState } from 'react';
import { Device, Port } from '@/types';

interface Props { device: Device; index: number; }

const PORT_COLORS: Record<string, string> = {
  SSH: 'text-yellow-400 border-yellow-500/30 bg-yellow-500/5',
  HTTP: 'text-sky-400 border-sky-500/30 bg-sky-500/5',
  HTTPS: 'text-emerald-400 border-emerald-500/30 bg-emerald-500/5',
  RDP: 'text-rose-400 border-rose-500/30 bg-rose-500/5',
  FTP: 'text-purple-400 border-purple-500/30 bg-purple-500/5',
  MySQL: 'text-orange-400 border-orange-500/30 bg-orange-500/5',
};

const OS_ICON: Record<string, string> = {
  'Windows': '⊞',
  'Linux / macOS': '⌘',
  'Network Device': '⬡',
  'Unknown': '?',
};

export default function DeviceCard({ device, index }: Props) {
  const [ports, setPorts] = useState<Port[]>([]);
  const [scanning, setScanning] = useState(false);
  const [scanned, setScanned] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);

  async function scanPorts() {
    setScanning(true);
    setExpanded(true);
    try {
      const res = await fetch('/python/ports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ip: device.ip }),
      });
      const data = await res.json();
      setPorts(data.open_ports ?? []);
      setScanned(true);
    } catch {
      setScanned(true);
    }
    setScanning(false);
  }

  function copyIP() {
    navigator.clipboard.writeText(device.ip).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  }

  const ipParts = device.ip.split('.');
  const ipLast = ipParts[ipParts.length - 1];
  const osLabel = device.os ?? 'Unknown';
  const osIcon = OS_ICON[osLabel] ?? '?';

  return (
    <div
      className="animate-slide-up border border-slate-800 hover:border-cyan-900/60 bg-[#0d1424] rounded-xl overflow-hidden transition-all duration-200"
      style={{ animationDelay: `${index * 25}ms` }}
    >
      <div className="flex items-center gap-3 px-4 py-3">
        {/* Index */}
        <span className="text-slate-700 font-mono text-xs w-5 flex-shrink-0 text-right">{String(index + 1).padStart(2, '0')}</span>

        {/* Status dot */}
        <div className="w-2 h-2 rounded-full bg-emerald-400 flex-shrink-0" style={{ boxShadow: '0 0 6px #34d399' }} />

        {/* IP + copy */}
        <div className="flex items-center gap-2 flex-shrink-0 w-36">
          <div className="flex items-baseline gap-0.5">
            <span className="text-slate-500 font-mono text-xs">{ipParts.slice(0, 3).join('.')}.</span>
            <span className="text-white font-mono text-sm font-bold">{ipLast}</span>
          </div>
          <button
            onClick={copyIP}
            title="Copy IP"
            className="text-slate-700 hover:text-cyan-400 transition-colors flex-shrink-0"
            style={{ fontSize: '11px', lineHeight: 1 }}
          >
            {copied ? '✓' : '⎘'}
          </button>
        </div>

        {/* OS badge */}
        <div
          className="flex-shrink-0 flex items-center gap-1 px-2 py-0.5 rounded font-mono text-xs border"
          style={{
            background: 'rgba(15,23,42,0.8)',
            borderColor: '#1e293b',
            color: '#475569',
            minWidth: '130px',
          }}
          title={osLabel}
        >
          <span>{osIcon}</span>
          <span className="truncate">{osLabel}</span>
        </div>

        {/* Manufacturer */}
        <div className="flex-1 min-w-0 flex flex-col gap-0.5">
          <p className="text-slate-300 text-xs font-mono truncate font-semibold">
            {device.manufacturer && device.manufacturer !== 'Unknown' ? device.manufacturer : (
              device.hostname !== device.ip ? device.hostname : '—'
            )}
          </p>
          {device.mac && (
            <p className="text-slate-600 text-xs font-mono tracking-wider truncate">{device.mac}</p>
          )}
          {!device.mac && device.hostname !== device.ip && (
            <p className="text-slate-600 text-xs font-mono truncate">{device.hostname}</p>
          )}
        </div>

        {/* Port scan button */}
        <button
          onClick={scanPorts}
          disabled={scanning}
          className={`text-xs font-mono font-bold px-3 py-1.5 rounded-lg border transition-all flex-shrink-0
            ${scanning
              ? 'border-cyan-900/50 text-cyan-700 cursor-not-allowed'
              : scanned
              ? 'border-slate-700 text-slate-400 hover:border-slate-600'
              : 'border-cyan-800/60 text-cyan-400 hover:bg-cyan-500/10 hover:border-cyan-600'
            }`}
        >
          {scanning ? (
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 border border-cyan-500 border-t-transparent rounded-full animate-spin" />
              scanning
            </span>
          ) : scanned ? `${ports.length} port${ports.length !== 1 ? 's' : ''}` : '[ ports ]'}
        </button>
      </div>

      {/* Open ports row */}
      {expanded && scanned && (
        <div className="px-4 pb-3 pt-0 border-t border-slate-800/60">
          {ports.length === 0 ? (
            <p className="text-xs text-slate-600 font-mono pt-2">no open ports found</p>
          ) : (
            <div className="flex flex-wrap gap-1.5 pt-2">
              {ports.map((p) => {
                const color = PORT_COLORS[p.service] ?? 'text-slate-400 border-slate-700 bg-slate-800/50';
                return (
                  <span key={p.port} className={`inline-flex items-center gap-1.5 text-xs font-mono font-semibold px-2.5 py-1 rounded-lg border ${color}`}>
                    <span className="opacity-50">/</span>{p.port}
                    <span className="opacity-40">·</span>
                    {p.service}
                  </span>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
