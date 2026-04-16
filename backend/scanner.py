from flask import Flask, jsonify, request, Response
from flask_cors import CORS
import socket
import subprocess
import platform
import threading
import sqlite3
import json
import os
import re
import uuid
import ipaddress
from datetime import datetime
from concurrent.futures import ThreadPoolExecutor, as_completed

app = Flask(__name__)
CORS(app)

DB_PATH = os.path.join(os.path.dirname(__file__), 'scans.db')

COMMON_PORTS = {
    21: 'FTP', 22: 'SSH', 23: 'Telnet', 25: 'SMTP', 53: 'DNS',
    80: 'HTTP', 110: 'POP3', 143: 'IMAP', 443: 'HTTPS', 3306: 'MySQL',
    3389: 'RDP', 5900: 'VNC', 8080: 'HTTP-Alt', 8443: 'HTTPS-Alt',
}

# Top OUI manufacturer prefixes
OUI_DB = {
    '00:50:56': 'VMware', '00:0C:29': 'VMware', '00:1C:42': 'Parallels',
    'AC:DE:48': 'Apple', 'F8:FF:C2': 'Apple', '3C:22:FB': 'Apple',
    'A4:C3:F0': 'Apple', 'F0:18:98': 'Apple', '98:01:A7': 'Apple',
    'DC:A9:04': 'Apple', '00:1A:2B': 'Cisco', '00:1B:2B': 'Cisco',
    'FC:FB:FB': 'Cisco', '00:17:94': 'Cisco', 'B8:27:EB': 'Raspberry Pi',
    'DC:A6:32': 'Raspberry Pi', 'E4:5F:01': 'Raspberry Pi',
    '00:15:5D': 'Microsoft', '00:50:F2': 'Microsoft',
    '28:D2:44': 'Samsung', '8C:77:12': 'Samsung', 'F4:7B:5E': 'Samsung',
    '00:26:37': 'Samsung', '40:B0:FA': 'Samsung',
    '18:65:90': 'Google', 'F4:F5:D8': 'Google', '54:60:09': 'Google',
    '00:1D:09': 'Dell', '14:18:77': 'Dell', 'F8:DB:88': 'Dell',
    '00:21:70': 'Dell', 'B0:83:FE': 'Dell',
    '00:25:90': 'HP', '3C:D9:2B': 'HP', 'B4:99:BA': 'HP',
    'FC:15:B4': 'HP', '00:1E:0B': 'HP',
    '00:90:27': 'Intel', '8C:EC:4B': 'Intel', 'AC:FD:CE': 'Intel',
    '00:1B:21': 'Intel', '00:23:14': 'Intel',
    'CC:40:D0': 'Aruba Networks', '00:0B:86': 'Aruba Networks',
    '00:18:74': 'Linksys', '00:14:BF': 'Linksys',
    '00:19:5B': 'D-Link', '00:1B:11': 'D-Link', '1C:BD:B9': 'D-Link',
    '00:22:B0': 'NETGEAR', '00:26:F2': 'NETGEAR', 'C0:3F:0E': 'NETGEAR',
    '00:1E:2A': 'NETGEAR', '20:4E:7F': 'NETGEAR',
    '00:90:4C': 'ASUS', '04:D4:C4': 'ASUS', '50:46:5D': 'ASUS',
    '00:E0:4C': 'Realtek', '52:54:00': 'QEMU/KVM',
    '00:16:3E': 'Xen', '08:00:27': 'VirtualBox',
    '00:11:32': 'Synology', '00:11:4F': 'Synology',
    '00:13:3B': 'TP-Link', '50:C7:BF': 'TP-Link', 'C4:E9:84': 'TP-Link',
    '14:CC:20': 'TP-Link', 'EC:08:6B': 'TP-Link', '98:DE:D0': 'TP-Link',
}

# Active scan jobs
scan_jobs: dict = {}

# ── Database ──────────────────────────────────────────────────────────────────

def get_db():
    db = sqlite3.connect(DB_PATH)
    db.row_factory = sqlite3.Row
    db.execute('''
        CREATE TABLE IF NOT EXISTS scans (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            subnet TEXT NOT NULL,
            devices TEXT NOT NULL,
            count INTEGER DEFAULT 0,
            scanned_at TEXT DEFAULT (datetime('now'))
        )
    ''')
    db.commit()
    return db

# ── Helpers ───────────────────────────────────────────────────────────────────

def get_manufacturer(mac: str | None) -> str:
    if not mac:
        return 'Unknown'
    prefix = mac[:8].upper()
    return OUI_DB.get(prefix, 'Unknown')


def detect_os(ttl: int | None) -> str:
    if ttl is None:
        return 'Unknown'
    if ttl <= 64:
        return 'Linux / macOS'
    if ttl <= 128:
        return 'Windows'
    return 'Network Device'


def get_arp_table() -> dict:
    """Return {ip: mac} from the ARP cache."""
    result = {}
    try:
        out = subprocess.run(['arp', '-a'], capture_output=True, text=True, timeout=5)
        for line in out.stdout.split('\n'):
            parts = line.split()
            if len(parts) >= 2:
                ip_candidate  = parts[0].strip()
                mac_candidate = parts[1].strip() if len(parts) > 1 else ''
                try:
                    socket.inet_aton(ip_candidate)
                    if ('-' in mac_candidate or ':' in mac_candidate) and len(mac_candidate) >= 17:
                        mac_norm = mac_candidate.replace('-', ':').upper()
                        result[ip_candidate] = mac_norm
                except Exception:
                    pass
    except Exception:
        pass
    return result


def ping_host(ip: str) -> dict | None:
    """Ping a host and return info including TTL."""
    is_win = platform.system().lower() == 'windows'
    cmd = ['ping', '-n', '1', '-w', '500', str(ip)] if is_win else ['ping', '-c', '1', '-W', '1', str(ip)]
    try:
        res = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=2)
        if res.returncode == 0:
            output = res.stdout.decode('utf-8', errors='ignore')
            ttl = None
            m = re.search(r'TTL[=\s](\d+)', output, re.IGNORECASE)
            if m:
                ttl = int(m.group(1))
            try:
                hostname = socket.gethostbyaddr(str(ip))[0]
            except Exception:
                hostname = str(ip)
            return {
                'ip':       str(ip),
                'hostname': hostname,
                'status':   'online',
                'ttl':      ttl,
                'os':       detect_os(ttl),
            }
    except Exception:
        pass
    return None


def scan_port(ip: str, port: int) -> dict | None:
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        s.settimeout(0.5)
        if s.connect_ex((ip, port)) == 0:
            s.close()
            return {'port': port, 'service': COMMON_PORTS.get(port, 'Unknown'), 'state': 'open'}
        s.close()
    except Exception:
        pass
    return None


def get_local_ip() -> str:
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(('8.8.8.8', 80))
        ip = s.getsockname()[0]
        s.close()
        return ip
    except Exception:
        return '127.0.0.1'


def get_subnet(ip: str) -> str:
    p = ip.split('.')
    return f"{p[0]}.{p[1]}.{p[2]}.0/24"

# ── Routes ────────────────────────────────────────────────────────────────────

@app.route('/api/info', methods=['GET'])
def get_info():
    local_ip = get_local_ip()
    try:
        hostname = socket.gethostname()
    except Exception:
        hostname = 'Unknown'
    return jsonify({'local_ip': local_ip, 'hostname': hostname, 'subnet': get_subnet(local_ip)})


@app.route('/api/ping', methods=['POST'])
def ping():
    data = request.json or {}
    ip   = data.get('ip', '').strip()
    if not ip:
        return jsonify({'error': 'IP address required'}), 400
    try:
        socket.inet_aton(ip)
    except socket.error:
        return jsonify({'error': 'Invalid IP address'}), 400
    result = ping_host(ip)
    if result:
        return jsonify({'reachable': True, **result})
    return jsonify({'reachable': False, 'ip': ip})


@app.route('/api/scan/start', methods=['POST'])
def start_scan():
    """Start an async scan. Returns a job_id to poll."""
    data   = request.json or {}
    subnet = data.get('subnet', '').strip() or get_subnet(get_local_ip())

    try:
        network = ipaddress.IPv4Network(subnet, strict=False)
    except ValueError:
        return jsonify({'error': 'Invalid subnet'}), 400

    if len(list(network.hosts())) > 254:
        return jsonify({'error': 'Subnet too large — use a /24'}), 400

    job_id = str(uuid.uuid4())
    scan_jobs[job_id] = {'devices': [], 'done': False, 'error': None, 'subnet': subnet}

    def run():
        hosts = list(network.hosts())
        with ThreadPoolExecutor(max_workers=50) as ex:
            futures = {ex.submit(ping_host, str(h)): h for h in hosts}
            for future in as_completed(futures):
                result = future.result()
                if result:
                    scan_jobs[job_id]['devices'].append(result)

        # Enrich with MAC + manufacturer from ARP table
        arp = get_arp_table()
        for d in scan_jobs[job_id]['devices']:
            mac = arp.get(d['ip'])
            d['mac']          = mac
            d['manufacturer'] = get_manufacturer(mac)

        # Sort by IP
        scan_jobs[job_id]['devices'].sort(key=lambda d: list(map(int, d['ip'].split('.'))))

        # Save to history
        devices = scan_jobs[job_id]['devices']
        try:
            db = get_db()
            db.execute('INSERT INTO scans (subnet, devices, count) VALUES (?, ?, ?)',
                       (subnet, json.dumps(devices), len(devices)))
            db.commit()
            db.close()
        except Exception:
            pass

        scan_jobs[job_id]['done'] = True

    threading.Thread(target=run, daemon=True).start()
    return jsonify({'job_id': job_id})


@app.route('/api/scan/status/<job_id>', methods=['GET'])
def scan_status(job_id):
    if job_id not in scan_jobs:
        return jsonify({'error': 'Job not found'}), 404
    job = scan_jobs[job_id]
    devices = sorted(job['devices'], key=lambda d: list(map(int, d['ip'].split('.'))))
    return jsonify({
        'devices': devices,
        'count':   len(devices),
        'done':    job['done'],
        'subnet':  job['subnet'],
        'error':   job.get('error'),
    })


@app.route('/api/ports', methods=['POST'])
def scan_ports():
    data = request.json or {}
    ip   = data.get('ip', '').strip()
    if not ip:
        return jsonify({'error': 'IP required'}), 400
    open_ports = []
    with ThreadPoolExecutor(max_workers=20) as ex:
        futures = {ex.submit(scan_port, ip, port): port for port in COMMON_PORTS}
        for future in as_completed(futures):
            result = future.result()
            if result:
                open_ports.append(result)
    open_ports.sort(key=lambda p: p['port'])
    return jsonify({'ip': ip, 'open_ports': open_ports})


@app.route('/api/history', methods=['GET'])
def get_history():
    db   = get_db()
    rows = db.execute('SELECT * FROM scans ORDER BY scanned_at DESC LIMIT 20').fetchall()
    db.close()
    return jsonify([{
        'id': r['id'], 'subnet': r['subnet'], 'count': r['count'],
        'scanned_at': r['scanned_at'], 'devices': json.loads(r['devices']),
    } for r in rows])


@app.route('/api/history/<int:scan_id>', methods=['DELETE'])
def delete_scan(scan_id):
    db = get_db()
    db.execute('DELETE FROM scans WHERE id = ?', (scan_id,))
    db.commit()
    db.close()
    return jsonify({'success': True})


if __name__ == '__main__':
    app.run(port=5001, debug=True)
