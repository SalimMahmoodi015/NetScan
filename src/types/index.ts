export interface Device {
  ip: string;
  hostname: string;
  status: 'online' | 'offline';
  ttl?: number | null;
  os?: string;
  mac?: string | null;
  manufacturer?: string;
}

export interface Port {
  port: number;
  service: string;
  state: 'open' | 'closed';
}

export interface ScanResult {
  subnet: string;
  devices: Device[];
  count: number;
}

export interface ScanHistory {
  id: number;
  subnet: string;
  count: number;
  scanned_at: string;
  devices: Device[];
}

export interface NetworkInfo {
  local_ip: string;
  hostname: string;
  subnet: string;
}
