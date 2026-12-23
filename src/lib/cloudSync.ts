import {User} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  PaymentMethod,
  ProduceItem,
  ReceiptData,
  StoreSettings,
} from '../types/kiosk';
import {OperationType, db, handleFirestoreError} from './firebase';

export const STORE_ADMIN_EMAIL = 'markkenmadrid05@gmail.com';

const VALID_ID_RE = /^[a-zA-Z0-9_\-]+$/;
const VALID_CATEGORIES = new Set(['Vegetable', 'Fruit', 'Egg', 'Oil', 'Groceries', 'Rice']);
const VALID_UNITS = new Set([
  'kg',
  'bandil',
  'tali',
  'piece',
  'box',
  'tray',
  'half_tray',
  'bottle',
  'gallon',
  'half_gallon',
  'container',
  'pack',
  'bal',
  'sack',
  'five_kilo_sack',
]);
const VALID_PAYMENT_METHODS = new Set<PaymentMethod>(['Cash', 'GCash', 'Maya']);

export function sanitizeDocId(raw: string, fallbackPrefix: string, maxLen = 64): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_\-]/g, '-').replace(/-+/g, '-').slice(0, maxLen);
  if (cleaned.length > 0 && VALID_ID_RE.test(cleaned)) {
    return cleaned;
  }
  return `${fallbackPrefix}-${Date.now()}`.slice(0, maxLen);
}

function clampStr(val: unknown, maxLen: number, fallback = ''): string {
  if (typeof val !== 'string') return fallback.slice(0, maxLen);
  return val.slice(0, maxLen);
}

function cleanOptionalNum(val: unknown): number | null {
  if (typeof val !== 'number' || !Number.isFinite(val) || val < 0) return null;
  return Math.min(100000000, Math.round(val * 100) / 100);
}

function cleanNum(val: unknown, fallback = 0): number {
  if (typeof val !== 'number' || !Number.isFinite(val) || val < 0) return fallback;
  return Math.min(100000000, Math.round(val * 100) / 100);
}

export function sharedCatalogCollectionRef() {
  return collection(db, 'catalog');
}

export function sharedCatalogDocRef(itemId: string) {
  return doc(db, 'catalog', itemId);
}

export function userSettingsDocRef(uid: string) {
  return doc(db, 'users', uid, 'store', 'settings');
}

export function userReceiptsCollectionRef(uid: string) {
  return collection(db, 'users', uid, 'receipts');
}

export function userReceiptDocRef(uid: string, receiptId: string) {
  return doc(db, 'users', uid, 'receipts', receiptId);
}

export async function checkIsCatalogAdmin(user: User | null): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  if (user.email === STORE_ADMIN_EMAIL) return true;

  try {
    const adminSnap = await getDoc(doc(db, 'admins', user.uid));
    return adminSnap.exists();
  } catch {
    return false;
  }
}

export function buildStoreSettingsPayload(
  uid: string,
  settings: StoreSettings,
  includeCreatedAt: boolean
) {
  const base = {
    ownerId: uid,
    storeName: clampStr(settings.storeName.trim() || 'Sariwa Gulayan', 80, 'Sariwa Gulayan'),
    storeAddress: clampStr(settings.storeAddress, 160),
    storeContact: clampStr(settings.storeContact, 80),
    nextReceiptSeq: Math.max(1, Math.min(100000000, Math.floor(settings.nextReceiptSeq || 1))),
    updatedAt: serverTimestamp(),
  };
  return includeCreatedAt ? {...base, createdAt: serverTimestamp()} : base;
}

export function buildSharedCatalogItemPayload(
  uid: string,
  item: ProduceItem,
  includeCreatedAt: boolean
) {
  const safeId = sanitizeDocId(item.id, 'item', 128);
  const category = VALID_CATEGORIES.has(item.category) ? item.category : 'Vegetable';
  const defaultUnit = VALID_UNITS.has(item.defaultUnit) ? item.defaultUnit : 'kg';

  const base = {
    catalogScope: 'shared',
    updatedBy: uid,
    id: safeId,
    name: clampStr(item.name.trim() || 'Item', 100, 'Item'),
    englishName: clampStr(item.englishName, 140),
    category,
    defaultUnit,
    pricePerKg: cleanOptionalNum(item.pricePerKg),
    pricePerBandil: cleanOptionalNum(item.pricePerBandil),
    pricePerTali: cleanOptionalNum(item.pricePerTali),
    pricePerPiece: cleanOptionalNum(item.pricePerPiece),
    pricePerBox: cleanOptionalNum(item.pricePerBox),
    pricePerTray: cleanOptionalNum(item.pricePerTray),
    pricePerHalfTray: cleanOptionalNum(item.pricePerHalfTray),
    pricePerBottle: cleanOptionalNum(item.pricePerBottle),
    pricePerGallon: cleanOptionalNum(item.pricePerGallon),
    pricePerHalfGallon: cleanOptionalNum(item.pricePerHalfGallon),
    pricePerContainer: cleanOptionalNum(item.pricePerContainer),
    pricePerPack: cleanOptionalNum(item.pricePerPack),
    pricePerBal: cleanOptionalNum(item.pricePerBal),
    pricePerSack: cleanOptionalNum(item.pricePerSack),
    pricePerFiveKiloSack: cleanOptionalNum(item.pricePerFiveKiloSack),
    wholesalePricePerKg: cleanOptionalNum(item.wholesalePricePerKg),
    wholesalePricePerBandil: cleanOptionalNum(item.wholesalePricePerBandil),
    wholesalePricePerTali: cleanOptionalNum(item.wholesalePricePerTali),
    wholesalePricePerPiece: cleanOptionalNum(item.wholesalePricePerPiece),
    wholesalePricePerBox: cleanOptionalNum(item.wholesalePricePerBox),
    wholesalePricePerTray: cleanOptionalNum(item.wholesalePricePerTray),
    wholesalePricePerHalfTray: cleanOptionalNum(item.wholesalePricePerHalfTray),
    wholesalePricePerBottle: cleanOptionalNum(item.wholesalePricePerBottle),
    wholesalePricePerGallon: cleanOptionalNum(item.wholesalePricePerGallon),
    wholesalePricePerHalfGallon: cleanOptionalNum(item.wholesalePricePerHalfGallon),
    wholesalePricePerContainer: cleanOptionalNum(item.wholesalePricePerContainer),
    wholesalePricePerPack: cleanOptionalNum(item.wholesalePricePerPack),
    wholesalePricePerBal: cleanOptionalNum(item.wholesalePricePerBal),
    wholesalePricePerSack: cleanOptionalNum(item.wholesalePricePerSack),
    wholesalePricePerFiveKiloSack: cleanOptionalNum(item.wholesalePricePerFiveKiloSack),
    imageUrl:
      typeof item.imageUrl === 'string' && !item.imageUrl.startsWith('data:')
        ? clampStr(item.imageUrl, 300)
        : null,
    artworkId: typeof item.artworkId === 'string' ? clampStr(item.artworkId, 40) : null,
    inStock: Boolean(item.inStock),
    origin: clampStr(item.origin, 100),
    popular: Boolean(item.popular),
    updatedAt: serverTimestamp(),
  };

  return includeCreatedAt ? {...base, createdAt: serverTimestamp()} : base;
}

export function buildReceiptPayload(
  uid: string,
  receipt: ReceiptData,
  includeCreatedAt: boolean
) {
  const safeReceiptNumber = sanitizeDocId(receipt.receiptNumber, 'SG', 64);
  const safeItems = receipt.items.slice(0, 100).map((it) => ({
    name: clampStr(it.name || 'Item', 100, 'Item'),
    unit: VALID_UNITS.has(it.unit) ? it.unit : 'piece',
    unitPrice: cleanNum(it.unitPrice),
    quantity: cleanNum(it.quantity, 1),
    lineTotal: cleanNum(it.lineTotal),
  }));

  const balanceDue = cleanNum(receipt.balanceDue ?? 0);
  const amountPaid = cleanNum(receipt.amountPaid ?? receipt.total);
  const paymentStatus =
    receipt.paymentStatus === 'Paid' ||
    receipt.paymentStatus === 'Partial' ||
    receipt.paymentStatus === 'Unpaid'
      ? receipt.paymentStatus
      : balanceDue > 0
        ? amountPaid > 0
          ? 'Partial'
          : 'Unpaid'
        : 'Paid';

  const paymentMethod: PaymentMethod = VALID_PAYMENT_METHODS.has(receipt.paymentMethod)
    ? receipt.paymentMethod
    : 'Cash';

  const customerType = receipt.customerType === 'wholesale' ? 'wholesale' : 'retail';

  const carriedFromReceipts = (receipt.carriedFromReceipts ?? [])
    .filter((s) => typeof s === 'string' && s.length > 0)
    .slice(0, 50)
    .map((s) => clampStr(s, 64));

  const balancePayments = (receipt.balancePayments ?? []).slice(0, 100).map((bp) => ({
    dateIso: clampStr(bp.dateIso || new Date().toISOString(), 40),
    amount: cleanNum(bp.amount),
    method: VALID_PAYMENT_METHODS.has(bp.method) ? bp.method : 'Cash',
  }));

  const base = {
    ownerId: uid,
    receiptNumber: safeReceiptNumber,
    createdAtIso: clampStr(receipt.createdAtIso || new Date().toISOString(), 40),
    customerName: clampStr(receipt.customerName.trim() || 'Walk-in Customer', 100, 'Walk-in Customer'),
    customerType,
    paymentMethod,
    items: safeItems.length > 0 ? safeItems : [{name: 'Item', unit: 'piece', unitPrice: 0, quantity: 1, lineTotal: 0}],
    subtotal: cleanNum(receipt.subtotal),
    discountAmount: cleanNum(receipt.discountAmount),
    previousBalance: cleanNum(receipt.previousBalance ?? 0),
    total: cleanNum(receipt.total),
    cashTendered: cleanNum(receipt.cashTendered),
    changeAmount: cleanNum(receipt.changeAmount),
    amountPaid,
    balanceDue,
    paymentStatus,
    carriedOverToReceipt: receipt.carriedOverToReceipt
      ? clampStr(receipt.carriedOverToReceipt, 64)
      : null,
    carriedFromReceipts,
    balancePayments,
    storeName: clampStr(receipt.storeName.trim() || 'Sariwa Gulayan', 80, 'Sariwa Gulayan'),
    storeAddress: clampStr(receipt.storeAddress, 160),
    storeContact: clampStr(receipt.storeContact, 80),
    updatedAt: serverTimestamp(),
  };

  return includeCreatedAt ? {...base, createdAt: serverTimestamp()} : base;
}

export function extractStoreSettings(raw: Record<string, unknown>): StoreSettings {
  return {
    storeName:
      typeof raw.storeName === 'string' && raw.storeName.trim() ? raw.storeName : 'Sariwa Gulayan',
    storeAddress: typeof raw.storeAddress === 'string' ? raw.storeAddress : '',
    storeContact: typeof raw.storeContact === 'string' ? raw.storeContact : '',
    nextReceiptSeq:
      typeof raw.nextReceiptSeq === 'number' &&
      Number.isFinite(raw.nextReceiptSeq) &&
      raw.nextReceiptSeq >= 1
        ? Math.floor(raw.nextReceiptSeq)
        : 101,
  };
}

export function extractCatalogItem(raw: Record<string, unknown>): ProduceItem {
  const {
    ownerId: _o,
    catalogScope: _s,
    updatedBy: _ub,
    createdAt: _c,
    updatedAt: _u,
    ...rest
  } = raw;
  return {
    ...rest,
    imageUrl: typeof rest.imageUrl === 'string' && rest.imageUrl ? rest.imageUrl : undefined,
    artworkId: typeof rest.artworkId === 'string' && rest.artworkId ? rest.artworkId : undefined,
  } as unknown as ProduceItem;
}

export function extractReceipt(raw: Record<string, unknown>): ReceiptData {
  const {ownerId: _o, createdAt: _c, updatedAt: _u, ...rest} = raw;
  return {
    ...rest,
    carriedOverToReceipt:
      typeof rest.carriedOverToReceipt === 'string' && rest.carriedOverToReceipt
        ? rest.carriedOverToReceipt
        : undefined,
    carriedFromReceipts:
      Array.isArray(rest.carriedFromReceipts) && rest.carriedFromReceipts.length > 0
        ? (rest.carriedFromReceipts as string[])
        : undefined,
    balancePayments:
      Array.isArray(rest.balancePayments) && rest.balancePayments.length > 0
        ? (rest.balancePayments as ReceiptData['balancePayments'])
        : undefined,
  } as unknown as ReceiptData;
}

async function commitOpsInChunks(
  ops: Array<(batch: ReturnType<typeof writeBatch>) => void>,
  errPath: string
): Promise<void> {
  const CHUNK_SIZE = 350;
  for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
    const batch = writeBatch(db);
    const slice = ops.slice(i, i + CHUNK_SIZE);
    for (const apply of slice) {
      apply(batch);
    }
    await batch.commit().catch((err) => handleFirestoreError(err, OperationType.WRITE, errPath));
  }
}

/**
 * Bootstrap signed-in workspace:
 * - Shared /catalog is the single source of truth for ALL users.
 * - If /catalog is empty and user is Admin, seed it once from local catalog.
 * - Receipts & StoreSettings stay isolated inside /users/{uid}.
 */
export async function bootstrapCloudWorkspace(
  uid: string,
  isAdmin: boolean,
  localCatalog: ProduceItem[],
  localReceipts: ReceiptData[],
  localSettings: StoreSettings
): Promise<{
  catalog: ProduceItem[];
  receipts: ReceiptData[];
  storeSettings: StoreSettings;
  seededSharedCatalog: boolean;
}> {
  const settingsPath = `users/${uid}/store/settings`;
  const catalogPath = 'catalog';
  const receiptsPath = `users/${uid}/receipts`;

  const [settingsSnap, sharedCatalogSnap, receiptsSnap] = await Promise.all([
    getDoc(userSettingsDocRef(uid)).catch((err) =>
      handleFirestoreError(err, OperationType.GET, settingsPath)
    ),
    getDocs(
      query(sharedCatalogCollectionRef(), where('catalogScope', '==', 'shared'), limit(500))
    ).catch((err) => handleFirestoreError(err, OperationType.LIST, catalogPath)),
    getDocs(
      query(userReceiptsCollectionRef(uid), where('ownerId', '==', uid), limit(500))
    ).catch((err) => handleFirestoreError(err, OperationType.LIST, receiptsPath)),
  ]);

  let seededSharedCatalog = false;
  let resolvedCatalog = sharedCatalogSnap.docs.map((d) =>
    extractCatalogItem(d.data() as Record<string, unknown>)
  );

  // If shared master catalog is empty and this user is a verified admin, seed it once
  if (sharedCatalogSnap.empty && isAdmin && localCatalog.length > 0) {
    const seedOps = localCatalog.map((item) => {
      const safeId = sanitizeDocId(item.id, 'item', 128);
      return (b: ReturnType<typeof writeBatch>) =>
        b.set(sharedCatalogDocRef(safeId), buildSharedCatalogItemPayload(uid, item, true));
    });
    await commitOpsInChunks(seedOps, catalogPath);
    resolvedCatalog = localCatalog;
    seededSharedCatalog = true;
  } else if (sharedCatalogSnap.empty) {
    // Non-admin viewing before admin publishes shared catalog
    resolvedCatalog = localCatalog;
  }

  // Private user store settings & receipts
  let resolvedSettings = localSettings;
  let resolvedReceipts = receiptsSnap.docs
    .map((d) => extractReceipt(d.data() as Record<string, unknown>))
    .sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));

  if (!settingsSnap.exists() && receiptsSnap.empty) {
    const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];
    ops.push((b) =>
      b.set(userSettingsDocRef(uid), buildStoreSettingsPayload(uid, localSettings, true))
    );
    for (const r of localReceipts.slice(0, 500)) {
      const safeId = sanitizeDocId(r.receiptNumber, 'SG', 64);
      ops.push((b) => b.set(userReceiptDocRef(uid, safeId), buildReceiptPayload(uid, r, true)));
    }
    await commitOpsInChunks(ops, receiptsPath);
    resolvedReceipts = localReceipts;
  } else {
    resolvedSettings = settingsSnap.exists()
      ? extractStoreSettings(settingsSnap.data() as Record<string, unknown>)
      : localSettings;
    if (!settingsSnap.exists()) {
      await setDoc(
        userSettingsDocRef(uid),
        buildStoreSettingsPayload(uid, resolvedSettings, true)
      ).catch((err) => handleFirestoreError(err, OperationType.CREATE, settingsPath));
    }
  }

  return {
    catalog: resolvedCatalog,
    receipts: resolvedReceipts,
    storeSettings: resolvedSettings,
    seededSharedCatalog,
  };
}

export async function syncSaveStoreSettings(uid: string, settings: StoreSettings): Promise<void> {
  const path = `users/${uid}/store/settings`;
  const ref = userSettingsDocRef(uid);
  try {
    await updateDoc(ref, {
      storeName: clampStr(settings.storeName.trim() || 'Sariwa Gulayan', 80, 'Sariwa Gulayan'),
      storeAddress: clampStr(settings.storeAddress, 160),
      storeContact: clampStr(settings.storeContact, 80),
      nextReceiptSeq: Math.max(1, Math.min(100000000, Math.floor(settings.nextReceiptSeq || 1))),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    const code = (err as {code?: string})?.code;
    if (code === 'not-found') {
      await setDoc(ref, buildStoreSettingsPayload(uid, settings, true)).catch((e) =>
        handleFirestoreError(e, OperationType.CREATE, path)
      );
      return;
    }
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function syncCreateSharedCatalogItem(uid: string, item: ProduceItem): Promise<void> {
  const safeId = sanitizeDocId(item.id, 'item', 128);
  const path = `catalog/${safeId}`;
  await setDoc(sharedCatalogDocRef(safeId), buildSharedCatalogItemPayload(uid, item, true)).catch(
    (err) => handleFirestoreError(err, OperationType.CREATE, path)
  );
}

export async function syncUpdateSharedCatalogItem(uid: string, item: ProduceItem): Promise<void> {
  const safeId = sanitizeDocId(item.id, 'item', 128);
  const path = `catalog/${safeId}`;
  const full = buildSharedCatalogItemPayload(uid, item, false);
  const {catalogScope: _s, id: _i, ...updateFields} = full;
  try {
    await updateDoc(sharedCatalogDocRef(safeId), updateFields);
  } catch (err) {
    const code = (err as {code?: string})?.code;
    if (code === 'not-found') {
      await setDoc(
        sharedCatalogDocRef(safeId),
        buildSharedCatalogItemPayload(uid, item, true)
      ).catch((e) => handleFirestoreError(e, OperationType.CREATE, path));
      return;
    }
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function syncDeleteSharedCatalogItem(itemId: string): Promise<void> {
  const safeId = sanitizeDocId(itemId, 'item', 128);
  const path = `catalog/${safeId}`;
  await deleteDoc(sharedCatalogDocRef(safeId)).catch((err) =>
    handleFirestoreError(err, OperationType.DELETE, path)
  );
}

export async function syncPublishSharedCatalog(
  uid: string,
  catalog: ProduceItem[],
  currentSharedCatalog: ProduceItem[]
): Promise<void> {
  const existingIds = new Set(currentSharedCatalog.map((d) => sanitizeDocId(d.id, 'item', 128)));
  const nextIds = new Set(catalog.map((d) => sanitizeDocId(d.id, 'item', 128)));
  const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];

  for (const existing of currentSharedCatalog) {
    const safeId = sanitizeDocId(existing.id, 'item', 128);
    if (!nextIds.has(safeId)) {
      ops.push((b) => b.delete(sharedCatalogDocRef(safeId)));
    }
  }
  for (const item of catalog) {
    const safeId = sanitizeDocId(item.id, 'item', 128);
    if (existingIds.has(safeId)) {
      const full = buildSharedCatalogItemPayload(uid, item, false);
      const {catalogScope: _s, id: _i, ...updateFields} = full;
      ops.push((b) => b.update(sharedCatalogDocRef(safeId), updateFields));
    } else {
      ops.push((b) =>
        b.set(sharedCatalogDocRef(safeId), buildSharedCatalogItemPayload(uid, item, true))
      );
    }
  }
  await commitOpsInChunks(ops, 'catalog');
}

export async function syncCheckoutToCloud(
  uid: string,
  newReceipt: ReceiptData,
  carriedReceiptNumbers: string[],
  updatedSettings: StoreSettings
): Promise<void> {
  const batch = writeBatch(db);
  const safeNewId = sanitizeDocId(newReceipt.receiptNumber, 'SG', 64);

  batch.set(userReceiptDocRef(uid, safeNewId), buildReceiptPayload(uid, newReceipt, true));

  for (const oldNum of carriedReceiptNumbers) {
    const safeOldId = sanitizeDocId(oldNum, 'SG', 64);
    batch.update(userReceiptDocRef(uid, safeOldId), {
      balanceDue: 0,
      paymentStatus: 'Paid',
      carriedOverToReceipt: safeNewId,
      updatedAt: serverTimestamp(),
    });
  }

  batch.update(userSettingsDocRef(uid), {
    storeName: clampStr(updatedSettings.storeName.trim() || 'Sariwa Gulayan', 80, 'Sariwa Gulayan'),
    storeAddress: clampStr(updatedSettings.storeAddress, 160),
    storeContact: clampStr(updatedSettings.storeContact, 80),
    nextReceiptSeq: Math.max(1, Math.min(100000000, Math.floor(updatedSettings.nextReceiptSeq || 1))),
    updatedAt: serverTimestamp(),
  });

  await batch
    .commit()
    .catch((err) =>
      handleFirestoreError(err, OperationType.WRITE, `users/${uid}/receipts/${safeNewId}`)
    );
}

export async function syncRecordBalancePayment(
  uid: string,
  updatedReceipt: ReceiptData
): Promise<void> {
  const safeId = sanitizeDocId(updatedReceipt.receiptNumber, 'SG', 64);
  const path = `users/${uid}/receipts/${safeId}`;
  const balancePayments = (updatedReceipt.balancePayments ?? []).slice(0, 100).map((bp) => ({
    dateIso: clampStr(bp.dateIso || new Date().toISOString(), 40),
    amount: cleanNum(bp.amount),
    method: VALID_PAYMENT_METHODS.has(bp.method) ? bp.method : 'Cash',
  }));
  const balanceDue = cleanNum(updatedReceipt.balanceDue ?? 0);
  const amountPaid = cleanNum(updatedReceipt.amountPaid ?? updatedReceipt.total);

  await updateDoc(userReceiptDocRef(uid, safeId), {
    amountPaid,
    balanceDue,
    paymentStatus: balanceDue <= 0 ? 'Paid' : 'Partial',
    balancePayments,
    updatedAt: serverTimestamp(),
  }).catch((err) => handleFirestoreError(err, OperationType.UPDATE, path));
}

export async function syncAttachRecentBalance(
  uid: string,
  updatedTarget: ReceiptData,
  carriedReceiptNumbers: string[]
): Promise<void> {
  const safeTargetId = sanitizeDocId(updatedTarget.receiptNumber, 'SG', 64);
  const batch = writeBatch(db);

  batch.update(userReceiptDocRef(uid, safeTargetId), {
    previousBalance: cleanNum(updatedTarget.previousBalance ?? 0),
    total: cleanNum(updatedTarget.total),
    balanceDue: cleanNum(updatedTarget.balanceDue ?? 0),
    paymentStatus: updatedTarget.paymentStatus ?? 'Unpaid',
    carriedFromReceipts: (updatedTarget.carriedFromReceipts ?? [])
      .filter((s) => typeof s === 'string' && s.length > 0)
      .slice(0, 50)
      .map((s) => clampStr(s, 64)),
    updatedAt: serverTimestamp(),
  });

  for (const oldNum of carriedReceiptNumbers) {
    const safeOldId = sanitizeDocId(oldNum, 'SG', 64);
    batch.update(userReceiptDocRef(uid, safeOldId), {
      balanceDue: 0,
      paymentStatus: 'Paid',
      carriedOverToReceipt: safeTargetId,
      updatedAt: serverTimestamp(),
    });
  }

  await batch
    .commit()
    .catch((err) =>
      handleFirestoreError(err, OperationType.UPDATE, `users/${uid}/receipts/${safeTargetId}`)
    );
}

export async function syncClearReceipts(uid: string, receipts: ReceiptData[]): Promise<void> {
  const ops = receipts.map((r) => {
    const safeId = sanitizeDocId(r.receiptNumber, 'SG', 64);
    return (b: ReturnType<typeof writeBatch>) => b.delete(userReceiptDocRef(uid, safeId));
  });
  await commitOpsInChunks(ops, `users/${uid}/receipts`);
}

export async function syncReplaceWorkspaceFromBackup(
  uid: string,
  isAdmin: boolean,
  currentCatalog: ProduceItem[],
  currentReceipts: ReceiptData[],
  nextCatalog: ProduceItem[],
  nextReceipts: ReceiptData[],
  nextSettings: StoreSettings
): Promise<void> {
  const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];

  for (const oldRec of currentReceipts) {
    const safeId = sanitizeDocId(oldRec.receiptNumber, 'SG', 64);
    ops.push((b) => b.delete(userReceiptDocRef(uid, safeId)));
  }
  ops.push((b) =>
    b.set(userSettingsDocRef(uid), buildStoreSettingsPayload(uid, nextSettings, true))
  );
  for (const r of nextReceipts.slice(0, 500)) {
    const safeId = sanitizeDocId(r.receiptNumber, 'SG', 64);
    ops.push((b) => b.set(userReceiptDocRef(uid, safeId), buildReceiptPayload(uid, r, true)));
  }

  await commitOpsInChunks(ops, `users/${uid}`);

  if (isAdmin) {
    await syncPublishSharedCatalog(uid, nextCatalog, currentCatalog);
  }
}
