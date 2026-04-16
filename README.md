# NetScan — Network Scanner & Analyzer

A full-stack network scanning tool built with **Next.js**, **Python (Flask)**, and **SQLite**. Scan your local network, discover connected devices, detect operating systems, identify device manufacturers, check open ports, and ping any host — all from a clean terminal-style web interface.

> Built by a Computer Engineering Technology graduate — this project applies real networking knowledge (ICMP, ARP, TTL, OUI, TCP port scanning) in a practical full-stack application.

---

## Screenshots

| Scan In Progress | Discovered Hosts |
|:-:|:-:|
| ![Scanning](screenshots/scan-progress.png) | ![Results](screenshots/scan-results.png) |

| Port Scanner | Ping Tool |
|:-:|:-:|
| ![Ports](screenshots/port-scan.png) | ![Ping](screenshots/ping-tool.png) |

---

## Features

- **Live Network Scanner** — Scans all 254 hosts in a /24 subnet concurrently using 50 parallel threads. Devices appear in real time as they respond
- **OS Detection** — Identifies Windows, Linux/macOS, and network devices using TTL analysis from ICMP responses
- **MAC Address Lookup** — Reads the ARP table to retrieve hardware MAC addresses for each discovered device
- **Manufacturer Identification** — Maps MAC OUI prefixes to 60+ known vendors (Apple, Cisco, Samsung, TP-Link, Raspberry Pi, etc.)
- **Port Scanner** — Checks 15 common ports (SSH, HTTP, HTTPS, RDP, FTP, MySQL, VNC, etc.) on any device
- **Copy IP** — One-click copy button on every device row
- **Export CSV** — Download full scan results as a CSV file with IP, OS, manufacturer, MAC, and TTL
- **Ping Tool** — Ping any IP address with live reachability status and hostname resolution
- **Scan History** — Every scan saved to SQLite with device count and timestamp
- **Rescan** — Re-run any previous scan directly from history

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Next.js 16, TypeScript, Tailwind CSS v4 |
| Backend | Python 3, Flask, Flask-CORS |
| Networking | ICMP ping, ARP table parsing, TCP port scanning, TTL analysis, OUI lookup |
| Database | SQLite |
| Concurrency | Python `ThreadPoolExecutor` (50 workers) |
| API | REST — Next.js proxies `/python/*` → Flask on port 5001 |

---

## Getting Started

### Prerequisites
- Node.js 18+
- Python 3.10+

### Installation

```bash
git clone https://github.com/SalimMahmoodi015/NetScan.git
cd NetScan
npm install
pip install flask flask-cors
```

### Running the App

You need **two terminals**:

**Terminal 1 — Python backend (run as Administrator on Windows):**
```bash
python backend/scanner.py
```

**Terminal 2 — Next.js frontend:**
```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

> **Windows:** Right-click PowerShell → "Run as Administrator" for full ARP and ICMP access.

---

## API Endpoints (Flask — port 5001)

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/info` | Local IP, hostname, subnet |
| POST | `/api/scan/start` | Start async subnet scan — returns `job_id` |
| GET | `/api/scan/status/:job_id` | Poll scan progress and live results |
| POST | `/api/ping` | Ping a single IP address |
| POST | `/api/ports` | Scan common TCP ports on a host |
| GET | `/api/history` | Retrieve scan history (last 20) |
| DELETE | `/api/history/:id` | Delete a scan record |

---

## How It Works

```
1. Frontend calls /api/scan/start  →  Flask spawns 50 threads
2. Each thread pings one host      →  Extracts TTL from ICMP response
3. After scan, ARP table parsed    →  MAC addresses mapped to each IP
4. OUI prefix lookup               →  Manufacturer identified from MAC
5. TTL value analyzed              →  OS fingerprinted (≤64 Linux, ≤128 Windows)
6. Frontend polls every 600ms      →  Devices appear live as discovered
7. Results saved to SQLite         →  Persisted in scan history
```

---

## Project Structure

```
NetScan/
├── backend/
│   └── scanner.py           # Flask API — all network logic
├── screenshots/
│   ├── scan-progress.png
│   ├── scan-results.png
│   ├── port-scan.png
│   └── ping-tool.png
├── src/
│   ├── app/
│   │   ├── page.tsx          # Main app — scan UI, live polling
│   │   └── layout.tsx
│   ├── components/
│   │   ├── DeviceCard.tsx    # Device row — OS, MAC, manufacturer, copy IP, ports
│   │   ├── PingTool.tsx      # Ping utility with history
│   │   └── ScanHistory.tsx   # Scan history panel
│   └── types/
│       └── index.ts          # TypeScript interfaces
└── next.config.ts            # Rewrites /python/* → Flask
```

---

## Author

**Salim Mahmoodi**  
Computer Engineering Technology Graduate · CS Student at Sheridan College  
[LinkedIn](https://linkedin.com/in/salim-mahmoodi-ba23b3231) · [GitHub](https://github.com/SalimMahmoodi015)
