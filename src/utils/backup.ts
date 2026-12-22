import {ProduceItem, ReceiptData, StoreSettings} from '../types/kiosk';
import {DEFAULT_STORE_SETTINGS} from '../data/produceCatalog';

export const BACKUP_APP_ID = 'sariwa-gulayan';
export const BACKUP_VERSION = 1;
export const LAST_BACKUP_STORAGE_KEY = 'sariwa_gulayan_last_backup_at_v1';

export interface BackupDataPayload {
  app: typeof BACKUP_APP_ID;
  version: number;
  exportedAt: string;
  data: {
    catalog: ProduceItem[];
    receipts: ReceiptData[];
    storeSettings: StoreSettings;
  };
}

export interface ParsedBackupResult {
  payload: BackupDataPayload;
  itemsCount: number;
  receiptsCount: number;
  unpaidCount: number;
  unpaidTotal: number;
  storeName: string;
  exportedAtLabel: string;
}

export function createBackupPayload(
  catalog: ProduceItem[],
  receipts: ReceiptData[],
  storeSettings: StoreSettings
): BackupDataPayload {
  return {
    app: BACKUP_APP_ID,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    data: {
      catalog,
      receipts,
      storeSettings,
    },
  };
}

export function buildBackupFilename(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `sariwa-gulayan-backup-${year}-${month}-${day}.json`;
}

export function downloadBackupFile(payload: BackupDataPayload): string {
  const filename = buildBackupFilename(new Date(payload.exportedAt));
  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], {type: 'application/json'});
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  // Release object URL after download starts
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);

  return filename;
}

export function loadLastBackupAt(): string | null {
  try {
    return localStorage.getItem(LAST_BACKUP_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function saveLastBackupAt(isoString: string): void {
  try {
    localStorage.setItem(LAST_BACKUP_STORAGE_KEY, isoString);
  } catch {
    // Ignore storage errors
  }
}

export function formatBackupTimestamp(isoString: string): string {
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) {
    return 'Unknown date';
  }
  return parsed.toLocaleString('en-PH', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function parseAndValidateBackup(rawText: string): ParsedBackupResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('This file is not a valid JSON backup file.');
  }

  if (!isPlainObject(parsed)) {
    throw new Error('Backup file format is invalid.');
  }

  if (parsed.app !== BACKUP_APP_ID) {
    throw new Error('This file is not a Sariwa Gulayan backup file.');
  }

  const data = parsed.data;
  if (!isPlainObject(data)) {
    throw new Error('Backup file is missing its store data.');
  }

  if (!Array.isArray(data.catalog) || data.catalog.length === 0) {
    throw new Error('Backup file does not contain any catalog items.');
  }

  const hasInvalidCatalogItem = data.catalog.some(
    (item) => !isPlainObject(item) || typeof item.id !== 'string' || typeof item.name !== 'string'
  );
  if (hasInvalidCatalogItem) {
    throw new Error('Some catalog items in the backup file are corrupted.');
  }

  if (!Array.isArray(data.receipts)) {
    throw new Error('Backup file is missing receipt records.');
  }

  const hasInvalidReceipt = data.receipts.some(
    (r) =>
      !isPlainObject(r) ||
      typeof r.receiptNumber !== 'string' ||
      !Array.isArray(r.items) ||
      typeof r.total !== 'number'
  );
  if (hasInvalidReceipt) {
    throw new Error('Some receipt records in the backup file are corrupted.');
  }

  const rawSettings = isPlainObject(data.storeSettings) ? data.storeSettings : {};
  const storeSettings: StoreSettings = {
    storeName:
      typeof rawSettings.storeName === 'string' && rawSettings.storeName.trim()
        ? rawSettings.storeName.trim()
        : DEFAULT_STORE_SETTINGS.storeName,
    storeAddress:
      typeof rawSettings.storeAddress === 'string'
        ? rawSettings.storeAddress
        : DEFAULT_STORE_SETTINGS.storeAddress,
    storeContact:
      typeof rawSettings.storeContact === 'string'
        ? rawSettings.storeContact
        : DEFAULT_STORE_SETTINGS.storeContact,
    nextReceiptSeq:
      typeof rawSettings.nextReceiptSeq === 'number' &&
      Number.isFinite(rawSettings.nextReceiptSeq) &&
      rawSettings.nextReceiptSeq >= 1
        ? Math.floor(rawSettings.nextReceiptSeq)
        : DEFAULT_STORE_SETTINGS.nextReceiptSeq,
  };

  const exportedAt =
    typeof parsed.exportedAt === 'string' && !Number.isNaN(new Date(parsed.exportedAt).getTime())
      ? parsed.exportedAt
      : new Date().toISOString();

  const receipts = data.receipts as ReceiptData[];
  let unpaidCount = 0;
  let unpaidTotal = 0;
  for (const r of receipts) {
    const due = typeof r.balanceDue === 'number' && r.balanceDue > 0 ? r.balanceDue : 0;
    if (due > 0) {
      unpaidCount += 1;
      unpaidTotal += due;
    }
  }

  return {
    payload: {
      app: BACKUP_APP_ID,
      version: typeof parsed.version === 'number' ? parsed.version : BACKUP_VERSION,
      exportedAt,
      data: {
        catalog: data.catalog as ProduceItem[],
        receipts,
        storeSettings,
      },
    },
    itemsCount: data.catalog.length,
    receiptsCount: receipts.length,
    unpaidCount,
    unpaidTotal,
    storeName: storeSettings.storeName,
    exportedAtLabel: formatBackupTimestamp(exportedAt),
  };
}
