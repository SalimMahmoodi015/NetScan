'use client';

import { useEffect, useState, useCallback } from 'react';
import { NetworkInfo, Device, ScanHistory } from '@/types';
import DeviceCard from '@/components/DeviceCard';
import PingTool from '@/components/PingTool';
import ScanHistoryPanel from '@/components/ScanHistory';

type Tab = 'scan' | 'ping' | 'history';

export default function Home() {
  const [tab, setTab]                 = useState<Tab>('scan');
  const [netInfo, setNetInfo]         = useState<NetworkInfo | null>(null);
  const [infoLoading, setInfoLoading] = useState(true);
  const [subnet, setSubnet]           = useState('');
  const [scanning, setScanning]       = useState(false);
  const [devices, setDevices]         = useState<Device[]>([]);
  const [scanned, setScanned]         = useState(false);
  const [scanError, setScanError]     = useState('');
  const [history, setHistory]         = useState<ScanHistory[]>([]);
  const [scanTime, setScanTime]       = useState<number | null>(null);
  const [progress, setProgress]       = useState(0);
  const [clock, setClock]             = useState('');

  const fetchInfo = useCallback(async () => {
    try {
      const res = await fetch('/python/info');
      const data = await res.json();
      setNetInfo(data);
      setSubnet(data.subnet);
    } catch { }
    setInfoLoading(false);
  }, []);

  const fetchHistory = useCallback(async () => {
    try {
      const res = await fetch('/python/history');
      setHistory(await res.json());
    } catch { }
  }, []);

  useEffect(() => { fetchInfo(); fetchHistory(); }, [fetchInfo, fetchHistory]);

  useEffect(() => {
    setClock(new Date().toLocaleTimeString('en-US', { hour12: false }));
    const id = setInterval(() => setClock(new Date().toLocaleTimeString('en-US', { hour12: false })), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!scanning) { setProgress(0); return; }
    setProgress(5);
    const id = setInterval(() => setProgress(p => p >= 88 ? 88 : p + Math.random() * 7), 900);
    return () => clearInterval(id);
  }, [scanning]);

  async function handleScan(e: React.FormEvent) {
    e.preventDefault();
    setScanning(true); setScanError(''); setDevices([]); setScanned(false);
    const start = Date.now();
    try {
      // Start async scan job
      const startRes = await fetch('/python/scan/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subnet: subnet.trim() || netInfo?.subnet }),
      });
      const startData = await startRes.json();
      if (startData.error) { setScanError(startData.error); setScanning(false); return; }

      const jobId = startData.job_id;

      // Poll for live results
      const poll = setInterval(async () => {
        try {
          const statusRes = await fetch(`/python/scan/status/${jobId}`);
          const statusData = await statusRes.json();
          if (statusData.devices) setDevices(statusData.devices);
          if (statusData.done) {
            clearInterval(poll);
            setProgress(100);
            setScanned(true);
            setScanTime(Date.now() - start);
            setScanning(false);
            fetchHistory();
          }
        } catch {
          clearInterval(poll);
          setScanError('Lost connection to backend during scan.');
          setScanning(false);
        }
      }, 600);
    } catch { setScanError('Cannot connect to backend. Is the Python server running?'); setScanning(false); }
  }

  function exportCSV() {
    if (!devices.length) return;
    const headers = ['IP', 'Hostname', 'OS', 'Manufacturer', 'MAC', 'TTL'];
    const rows = devices.map(d => [
      d.ip,
      d.hostname !== d.ip ? d.hostname : '',
      d.os ?? '',
      d.manufacturer ?? '',
      d.mac ?? '',
      d.ttl ?? '',
    ]);
    const csv = [headers, ...rows].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `netscan-${subnet.replace(/\//g, '-')}-${Date.now()}.csv`;
    a.click(); URL.revokeObjectURL(url);
  }

  async function deleteHistory(id: number) {
    await fetch(`/python/history/${id}`, { method: 'DELETE' });
    setHistory(p => p.filter(s => s.id !== id));
  }

  function restoreScan(s: string) { setSubnet(s); setTab('scan'); }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', overflow: 'hidden' }}>

      {/* ── TOP BAR ── */}
      <header style={{ flexShrink: 0, borderBottom: '1px solid #1e293b', background: '#080d18', zIndex: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 32px', height: '52px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <div style={{ display: 'flex', gap: '6px' }}>
              <span style={{ width: 12, height: 12, borderRadius: '50%', background: '#ef4444', display: 'block' }} />
              <span style={{ width: 12, height: 12, borderRadius: '50%', background: '#f59e0b', display: 'block' }} />
              <span style={{ width: 12, height: 12, borderRadius: '50%', background: '#10b981', display: 'block' }} />
            </div>
            <span style={{ color: '#475569', fontFamily: 'monospace' }}>|</span>
            <span style={{ color: '#fff', fontFamily: 'monospace', fontWeight: 900, fontSize: '15px', letterSpacing: '4px' }}>
              NET<span style={{ color: '#22d3ee' }}>SCAN</span>
            </span>
            <span style={{ color: '#334155', fontFamily: 'monospace', fontSize: '10px', border: '1px solid #1e293b', padding: '2px 6px', borderRadius: '4px' }}>v1.0</span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '24px' }}>
            {scanning && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#22d3ee', fontFamily: 'monospace', fontSize: '12px' }}>
                <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#22d3ee', display: 'block', animation: 'blink 1s step-end infinite' }} />
                SCANNING IN PROGRESS
              </div>
            )}
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#10b981', display: 'block' }} />
              <span style={{ color: '#cbd5e1', fontFamily: 'monospace', fontSize: '13px' }}>{netInfo?.local_ip ?? '...'}</span>
            </div>
            {clock && <span style={{ color: '#334155', fontFamily: 'monospace', fontSize: '13px' }}>{clock}</span>}
          </div>
        </div>

        {scanning && (
          <div style={{ height: '2px', background: '#0f172a' }}>
            <div style={{ height: '100%', background: 'linear-gradient(90deg, #0891b2, #3b82f6)', transition: 'width 0.7s ease', width: `${progress}%` }} />
          </div>
        )}
      </header>

      {/* ── BODY ── */}
      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>

        {/* ── SIDEBAR ── */}
        <aside style={{ width: '240px', flexShrink: 0, borderRight: '1px solid #1e293b', background: '#080d18', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>

          {/* Nav */}
          <div style={{ padding: '20px 16px', borderBottom: '1px solid #1e293b' }}>
            <p style={{ color: '#1e3a5f', fontFamily: 'monospace', fontSize: '10px', letterSpacing: '3px', textTransform: 'uppercase', marginBottom: '12px', paddingLeft: '8px' }}>Menu</p>
            {([
              { id: 'scan' as Tab,    label: 'Network Scan' },
              { id: 'ping' as Tab,    label: 'Ping Tool' },
              { id: 'history' as Tab, label: `History ${history.length > 0 ? `(${history.length})` : ''}` },
            ]).map(t => (
              <button key={t.id} onClick={() => setTab(t.id)} style={{
                width: '100%', display: 'flex', alignItems: 'center', gap: '10px',
                padding: '10px 12px', borderRadius: '8px', marginBottom: '4px',
                fontFamily: 'monospace', fontSize: '12px', fontWeight: 700, letterSpacing: '1px',
                textTransform: 'uppercase', border: tab === t.id ? '1px solid #164e63' : '1px solid transparent',
                background: tab === t.id ? 'rgba(6,182,212,0.08)' : 'transparent',
                color: tab === t.id ? '#22d3ee' : '#475569', cursor: 'pointer', transition: 'all 0.15s',
              }}>
                {tab === t.id && <span style={{ width: 3, height: 16, background: '#22d3ee', borderRadius: 2, flexShrink: 0 }} />}
                {t.label}
              </button>
            ))}
          </div>

          {/* Network info */}
          <div style={{ padding: '20px 24px', borderBottom: '1px solid #1e293b' }}>
            <p style={{ color: '#1e3a5f', fontFamily: 'monospace', fontSize: '10px', letterSpacing: '3px', textTransform: 'uppercase', marginBottom: '16px' }}>Local Network</p>
            {[
              { label: 'IP ADDRESS', value: netInfo?.local_ip },
              { label: 'HOSTNAME',   value: netInfo?.hostname },
              { label: 'SUBNET',     value: netInfo?.subnet },
            ].map(item => (
              <div key={item.label} style={{ marginBottom: '16px' }}>
                <p style={{ color: '#1e3a5f', fontFamily: 'monospace', fontSize: '9px', letterSpacing: '2px', marginBottom: '4px' }}>{item.label}</p>
                {infoLoading
                  ? <div style={{ height: '16px', width: '120px', background: '#1e293b', borderRadius: '4px' }} />
                  : <p style={{ color: '#e2e8f0', fontFamily: 'monospace', fontSize: '13px', fontWeight: 700 }}>{item.value ?? '—'}</p>}
              </div>
            ))}
          </div>

          {/* Last scan stats */}
          {scanned && (
            <div style={{ padding: '20px 24px', borderBottom: '1px solid #1e293b' }}>
              <p style={{ color: '#1e3a5f', fontFamily: 'monospace', fontSize: '10px', letterSpacing: '3px', textTransform: 'uppercase', marginBottom: '16px' }}>Last Scan</p>
              <div style={{ marginBottom: '16px' }}>
                <p style={{ color: '#1e3a5f', fontFamily: 'monospace', fontSize: '9px', letterSpacing: '2px', marginBottom: '4px' }}>DEVICES FOUND</p>
                <p style={{ color: '#22d3ee', fontFamily: 'monospace', fontSize: '36px', fontWeight: 900, lineHeight: 1 }}>{devices.length}</p>
              </div>
              <div>
                <p style={{ color: '#1e3a5f', fontFamily: 'monospace', fontSize: '9px', letterSpacing: '2px', marginBottom: '4px' }}>DURATION</p>
                <p style={{ color: '#94a3b8', fontFamily: 'monospace', fontSize: '16px', fontWeight: 700 }}>{scanTime ? `${(scanTime / 1000).toFixed(1)}s` : '—'}</p>
              </div>
            </div>
          )}

          <div style={{ flex: 1 }} />
          <div style={{ padding: '16px 24px', borderTop: '1px solid #1e293b' }}>
            <p style={{ color: '#1e3a5f', fontFamily: 'monospace', fontSize: '10px', textAlign: 'center' }}>Salim Mahmoodi</p>
          </div>
        </aside>

        {/* ── MAIN CONTENT ── */}
        <main style={{ flex: 1, overflow: 'auto', padding: '32px 40px', display: 'flex', flexDirection: 'column', gap: '24px' }}>

          {/* SCAN TAB */}
          {tab === 'scan' && <>
            {/* Form card */}
            <div style={{ background: '#0d1424', border: '1px solid #1e293b', borderRadius: '16px', overflow: 'hidden' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 24px', borderBottom: '1px solid #1e293b' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <span style={{ width: 4, height: 20, background: '#22d3ee', borderRadius: 2 }} />
                  <span style={{ color: '#cbd5e1', fontFamily: 'monospace', fontSize: '12px', fontWeight: 700, letterSpacing: '3px', textTransform: 'uppercase' }}>Network Scan</span>
                </div>
                {scanning && devices.length > 0 && (
                  <span style={{ color: '#22d3ee', fontFamily: 'monospace', fontSize: '11px', background: 'rgba(6,182,212,0.08)', border: '1px solid rgba(6,182,212,0.2)', padding: '4px 12px', borderRadius: '20px' }}>
                    ● LIVE — {devices.length} found so far
                  </span>
                )}
                {scanned && !scanning && (
                  <span style={{ color: '#10b981', fontFamily: 'monospace', fontSize: '11px', background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.2)', padding: '4px 12px', borderRadius: '20px' }}>
                    ● COMPLETE — {devices.length} hosts
                  </span>
                )}
              </div>
              <div style={{ padding: '24px' }}>
                <form onSubmit={handleScan} style={{ display: 'flex', gap: '12px' }}>
                  <div style={{ flex: 1, position: 'relative' }}>
                    <span style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: '#164e63', fontFamily: 'monospace', fontSize: '14px', userSelect: 'none' }}>$</span>
                    <input
                      type="text" value={subnet} onChange={e => setSubnet(e.target.value)}
                      placeholder="192.168.1.0/24"
                      style={{ width: '100%', paddingLeft: '36px', paddingRight: '16px', paddingTop: '12px', paddingBottom: '12px', background: '#060a12', border: '1px solid #1e293b', borderRadius: '10px', color: '#fff', fontFamily: 'monospace', fontSize: '14px', outline: 'none' }}
                    />
                  </div>
                  <button type="submit" disabled={scanning} style={{
                    padding: '12px 32px', background: 'rgba(6,182,212,0.07)', border: '1px solid #164e63',
                    borderRadius: '10px', color: '#22d3ee', fontFamily: 'monospace', fontWeight: 700,
                    fontSize: '13px', cursor: scanning ? 'not-allowed' : 'pointer', opacity: scanning ? 0.5 : 1,
                    display: 'flex', alignItems: 'center', gap: '8px', letterSpacing: '1px', whiteSpace: 'nowrap',
                  }}>
                    {scanning
                      ? <><span style={{ width: 14, height: 14, border: '2px solid #22d3ee', borderTopColor: 'transparent', borderRadius: '50%', display: 'block', animation: 'spin 0.8s linear infinite' }} /> scanning...</>
                      : '[ RUN SCAN ]'}
                  </button>
                </form>
                <p style={{ color: '#1e3a5f', fontFamily: 'monospace', fontSize: '11px', marginTop: '10px' }}>
                  Pings all 254 hosts concurrently · Run PowerShell as Administrator for best results
                </p>
              </div>
            </div>

            {/* Scanning animation — only show while no devices yet */}
            {scanning && devices.length === 0 && (
              <div style={{ background: '#0d1424', border: '1px solid #164e63', borderRadius: '16px', padding: '40px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '48px' }}>
                  <div style={{ position: 'relative', width: '100px', height: '100px', flexShrink: 0 }}>
                    {[0, 1, 2].map(i => (
                      <div key={i} style={{ position: 'absolute', inset: `${i * 16}px`, borderRadius: '50%', border: '1px solid rgba(6,182,212,0.2)' }} />
                    ))}
                    <div style={{ position: 'absolute', inset: 0, animation: 'radar-spin 3s linear infinite', transformOrigin: 'center' }}>
                      <div style={{ position: 'absolute', top: '50%', left: '50%', width: '48px', height: '1px', background: 'linear-gradient(90deg, #22d3ee, transparent)', transformOrigin: 'left center', transform: 'translateY(-50%)' }} />
                    </div>
                    <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <span style={{ width: 8, height: 8, background: '#22d3ee', borderRadius: '50%', boxShadow: '0 0 12px #22d3ee', display: 'block' }} />
                    </div>
                  </div>
                  <div>
                    <p style={{ color: '#22d3ee', fontFamily: 'monospace', fontSize: '20px', fontWeight: 900, marginBottom: '8px' }}>
                      SCANNING {subnet || netInfo?.subnet}<span className="animate-blink">_</span>
                    </p>
                    <p style={{ color: '#475569', fontFamily: 'monospace', fontSize: '13px', marginBottom: '4px' }}>Sending ICMP packets to 254 hosts in parallel</p>
                    <p style={{ color: '#334155', fontFamily: 'monospace', fontSize: '12px', marginBottom: '16px' }}>Typically completes in 15–30 seconds</p>
                    <div style={{ width: '320px', height: '6px', background: '#1e293b', borderRadius: '3px', overflow: 'hidden' }}>
                      <div style={{ height: '100%', background: 'linear-gradient(90deg,#0891b2,#3b82f6)', borderRadius: '3px', transition: 'width 0.7s ease', width: `${progress}%` }} />
                    </div>
                    <p style={{ color: '#334155', fontFamily: 'monospace', fontSize: '11px', marginTop: '6px' }}>{Math.round(progress)}% complete</p>
                  </div>
                </div>
              </div>
            )}

            {/* Error */}
            {scanError && (
              <div style={{ background: 'rgba(220,38,38,0.05)', border: '1px solid rgba(220,38,38,0.2)', borderRadius: '12px', padding: '16px 20px' }}>
                <p style={{ color: '#f87171', fontFamily: 'monospace', fontSize: '13px' }}><strong>ERROR · </strong>{scanError}</p>
              </div>
            )}

            {/* Results — show during scan (live feed) and after */}
            {(scanned || (scanning && devices.length > 0)) && (
              <div style={{ background: '#0d1424', border: '1px solid #1e293b', borderRadius: '16px', overflow: 'hidden', flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 24px', borderBottom: '1px solid #1e293b' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <span style={{ width: 4, height: 20, background: '#10b981', borderRadius: 2 }} />
                    <span style={{ color: '#cbd5e1', fontFamily: 'monospace', fontSize: '12px', fontWeight: 700, letterSpacing: '3px', textTransform: 'uppercase' }}>Discovered Hosts</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                    <span style={{ color: '#10b981', fontFamily: 'monospace', fontSize: '13px', fontWeight: 700 }}>{devices.length} online</span>
                    {scanTime && <span style={{ color: '#334155', fontFamily: 'monospace', fontSize: '12px' }}>{(scanTime / 1000).toFixed(1)}s</span>}
                    {scanning && <span style={{ color: '#22d3ee', fontFamily: 'monospace', fontSize: '11px', animation: 'blink 1s step-end infinite' }}>live ●</span>}
                    <button
                      onClick={exportCSV}
                      disabled={!devices.length}
                      style={{ padding: '5px 14px', background: 'rgba(16,185,129,0.07)', border: '1px solid rgba(16,185,129,0.2)', borderRadius: '8px', color: '#10b981', fontFamily: 'monospace', fontSize: '11px', fontWeight: 700, cursor: devices.length ? 'pointer' : 'not-allowed', opacity: devices.length ? 1 : 0.3, letterSpacing: '1px' }}
                    >
                      ↓ CSV
                    </button>
                  </div>
                </div>

                {devices.length > 0 && (
                  <div style={{ display: 'grid', gridTemplateColumns: '40px 24px 176px 130px 1fr 120px', gap: '12px', padding: '10px 24px', borderBottom: '1px solid #0f172a', background: 'rgba(15,23,42,0.5)' }}>
                    {['#', 'ST', 'IP ADDRESS', 'OS', 'MANUFACTURER / MAC', 'PORTS'].map(h => (
                      <span key={h} style={{ color: '#1e3a5f', fontFamily: 'monospace', fontSize: '9px', letterSpacing: '2px', textTransform: 'uppercase' }}>{h}</span>
                    ))}
                  </div>
                )}

                <div style={{ overflowY: 'auto', maxHeight: 'calc(100vh - 420px)' }}>
                  {devices.length === 0 ? (
                    <div style={{ padding: '80px', textAlign: 'center', color: '#334155', fontFamily: 'monospace' }}>
                      <p style={{ fontSize: '40px', marginBottom: '12px' }}>[ 0 ]</p>
                      <p>No hosts responded</p>
                    </div>
                  ) : (
                    devices.map((d, i) => <DeviceCard key={d.ip} device={d} index={i} />)
                  )}
                </div>
              </div>
            )}

            {/* Empty state */}
            {!scanned && !scanning && !scanError && (
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', border: '1px dashed #1e293b', borderRadius: '16px', padding: '60px', textAlign: 'center' }}>
                <div style={{ position: 'relative', width: '80px', height: '80px', marginBottom: '24px' }}>
                  {[0, 1, 2].map(i => (
                    <div key={i} style={{ position: 'absolute', inset: `${i * 14}px`, borderRadius: '50%', border: '1px solid #1e293b' }} />
                  ))}
                  <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <span style={{ width: 10, height: 10, background: '#1e293b', borderRadius: '50%', display: 'block' }} />
                  </div>
                </div>
                <p style={{ color: '#475569', fontFamily: 'monospace', fontSize: '15px', marginBottom: '8px' }}>ready to scan</p>
                <p style={{ color: '#1e3a5f', fontFamily: 'monospace', fontSize: '12px' }}>enter a subnet above and press [ RUN SCAN ]</p>
              </div>
            )}
          </>}

          {tab === 'ping' && <PingTool />}
          {tab === 'history' && <ScanHistoryPanel history={history} onDelete={deleteHistory} onRestore={restoreScan} />}
        </main>
      </div>
    </div>
  );
}
