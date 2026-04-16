'use client';

import { useState } from 'react';

export default function PingTool() {
  const [ip, setIp] = useState('');
  const [result, setResult] = useState<{ reachable: boolean; ip: string; hostname?: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [history, setHistory] = useState<{ ip: string; reachable: boolean }[]>([]);

  async function handlePing(e: React.FormEvent) {
    e.preventDefault();
    if (!ip.trim()) return;
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const res = await fetch('/python/ping', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ip: ip.trim() }),
      });
      const data = await res.json();
      if (data.error) {
        setError(data.error);
      } else {
        setResult(data);
        setHistory((prev) => [{ ip: ip.trim(), reachable: data.reachable }, ...prev.slice(0, 9)]);
      }
    } catch {
      setError('Cannot reach backend. Is the Python server running?');
    }
    setLoading(false);
  }

  return (
    <div className="space-y-4">
      {/* Input */}
      <div className="border border-slate-800 bg-[#0d1424] rounded-xl p-5">
        <div className="flex items-center gap-2 mb-4">
          <div className="w-1.5 h-4 rounded-full bg-cyan-500" />
          <h3 className="text-xs font-bold text-slate-300 uppercase tracking-widest font-mono">Ping Host</h3>
        </div>
        <form onSubmit={handlePing} className="flex gap-2">
          <div className="flex-1 relative">
            <input
              type="text"
              value={ip}
              onChange={(e) => setIp(e.target.value)}
              placeholder="e.g. 192.168.1.1"
              className="w-full px-4 py-2.5 bg-[#060a12] border border-slate-800 focus:border-cyan-800 rounded-lg text-sm text-white font-mono placeholder-slate-700 focus:outline-none transition-colors"
            />
          </div>
          <button
            type="submit"
            disabled={loading || !ip.trim()}
            className="bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-800/60 hover:border-cyan-600 disabled:opacity-30 disabled:cursor-not-allowed text-cyan-400 font-mono font-bold text-sm px-5 py-2.5 rounded-lg transition-all"
          >
            {loading ? (
              <span className="w-4 h-4 border border-cyan-500 border-t-transparent rounded-full animate-spin block" />
            ) : 'PING'}
          </button>
        </form>

        {error && (
          <div className="mt-3 flex items-center gap-2 text-rose-400 text-xs font-mono">
            <span>✗</span> {error}
          </div>
        )}

        {result && (
          <div className={`mt-4 p-4 rounded-xl border font-mono ${result.reachable ? 'border-emerald-900/60 bg-emerald-950/20' : 'border-rose-900/60 bg-rose-950/20'}`}>
            <div className="flex items-center gap-3">
              <span className={`text-lg ${result.reachable ? 'text-emerald-400' : 'text-rose-400'}`}>
                {result.reachable ? '●' : '○'}
              </span>
              <div>
                <p className={`text-sm font-bold ${result.reachable ? 'text-emerald-300' : 'text-rose-300'}`}>
                  {result.ip}
                  <span className={`ml-2 text-xs px-1.5 py-0.5 rounded ${result.reachable ? 'bg-emerald-500/10 text-emerald-500' : 'bg-rose-500/10 text-rose-500'}`}>
                    {result.reachable ? 'REACHABLE' : 'UNREACHABLE'}
                  </span>
                </p>
                {result.reachable && result.hostname && result.hostname !== result.ip && (
                  <p className="text-slate-500 text-xs mt-0.5">{result.hostname}</p>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Ping history */}
      {history.length > 0 && (
        <div className="border border-slate-800 bg-[#0d1424] rounded-xl p-5">
          <div className="flex items-center gap-2 mb-3">
            <div className="w-1.5 h-4 rounded-full bg-slate-600" />
            <h3 className="text-xs font-bold text-slate-500 uppercase tracking-widest font-mono">Recent Pings</h3>
          </div>
          <div className="space-y-1.5">
            {history.map((h, i) => (
              <div key={i} className="flex items-center gap-3 py-1.5">
                <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${h.reachable ? 'bg-emerald-400' : 'bg-rose-400'}`} />
                <span className="text-sm font-mono text-slate-300">{h.ip}</span>
                <span className={`text-xs font-mono ml-auto ${h.reachable ? 'text-emerald-600' : 'text-rose-600'}`}>
                  {h.reachable ? 'up' : 'down'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
