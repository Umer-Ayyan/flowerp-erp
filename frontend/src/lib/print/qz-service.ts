/**
 * QZ Tray Service
 * Handles connection to QZ Tray (local WebSocket bridge to thermal printers)
 * QZ Tray must be installed on the device: https://qz.io/download/
 */

let qz: any = null;
let connecting = false;

async function loadQZ(): Promise<any> {
  if (qz) return qz;
  if (typeof window === 'undefined') return null;

  // Dynamically import to avoid SSR issues
  const mod = await import('qz-tray');
  qz = mod.default || mod;

  // Allow unsigned certificates (for self-hosted / SME use)
  // For production enterprise: replace with actual QZ certificate
  qz.security.setCertificatePromise((_resolve: any, reject: any) => {
    // Using unsigned mode — QZ Tray will show a one-time warning
    // User can click "Remember" to suppress future warnings
    _resolve(undefined);
  });
  qz.security.setSignaturePromise((toSign: any) => {
    return (_resolve: any, reject: any) => {
      _resolve(undefined);
    };
  });

  return qz;
}

export type QZStatus = 'disconnected' | 'connecting' | 'connected' | 'not_installed';

let statusListeners: ((s: QZStatus) => void)[] = [];

export function onStatusChange(cb: (s: QZStatus) => void) {
  statusListeners.push(cb);
  return () => { statusListeners = statusListeners.filter(l => l !== cb); };
}

function emitStatus(s: QZStatus) {
  statusListeners.forEach(l => l(s));
}

export async function connectQZ(): Promise<boolean> {
  const q = await loadQZ();
  if (!q) return false;

  if (q.websocket.isActive()) return true;
  if (connecting) return false;

  connecting = true;
  emitStatus('connecting');

  try {
    await q.websocket.connect({ retries: 2, delay: 1 });
    connecting = false;
    emitStatus('connected');
    return true;
  } catch (e) {
    connecting = false;
    emitStatus('not_installed');
    return false;
  }
}

export async function disconnectQZ(): Promise<void> {
  const q = await loadQZ();
  if (q?.websocket.isActive()) {
    await q.websocket.disconnect();
    emitStatus('disconnected');
  }
}

export async function isQZConnected(): Promise<boolean> {
  const q = await loadQZ();
  return q?.websocket.isActive() ?? false;
}

export async function getAvailablePrinters(): Promise<string[]> {
  const connected = await connectQZ();
  if (!connected) return [];
  const q = await loadQZ();
  try {
    const printers = await q.printers.find('');
    return Array.isArray(printers) ? printers : [printers];
  } catch {
    return [];
  }
}

export async function printRaw(printerName: string, data: string): Promise<void> {
  const connected = await connectQZ();
  if (!connected) throw new Error('QZ Tray not connected');

  const q = await loadQZ();
  const config = q.configs.create(printerName, {
    copies: 1,
    jobName: 'FlowERP Print',
  });

  await q.print(config, [{
    type: 'raw',
    format: 'plain',
    data,
    options: { language: 'ESCP' },
  }]);
}

// ── Printer Settings (per device, stored in localStorage) ─────────────────
export interface PrinterSettings {
  kitchenPrinter: string;
  receiptPrinter: string;
  restaurantName: string;
  restaurantAddress: string;
  restaurantPhone: string;
  footerText: string;
  autoPrintKOT: boolean;
  autoPrintReceipt: boolean;
}

const SETTINGS_KEY = 'flowerp_printer_settings';

export function getPrinterSettings(): PrinterSettings {
  if (typeof window === 'undefined') return defaultSettings();
  try {
    const stored = localStorage.getItem(SETTINGS_KEY);
    return stored ? { ...defaultSettings(), ...JSON.parse(stored) } : defaultSettings();
  } catch {
    return defaultSettings();
  }
}

export function savePrinterSettings(settings: PrinterSettings): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

function defaultSettings(): PrinterSettings {
  return {
    kitchenPrinter: '',
    receiptPrinter: '',
    restaurantName: 'Restaurant',
    restaurantAddress: '',
    restaurantPhone: '',
    footerText: 'Thank you for dining with us!',
    autoPrintKOT: true,
    autoPrintReceipt: false,
  };
}
