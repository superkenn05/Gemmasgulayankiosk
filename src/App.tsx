import {useEffect, useMemo, useRef, useState} from 'react';
import {
  Cloud,
  CloudOff,
  Minus,
  Plus,
  ReceiptText,
  Scale,
  Search,
  ShoppingBasket,
  Trash2,
  X,
} from 'lucide-react';
import {User, onAuthStateChanged} from 'firebase/auth';
import {limit, onSnapshot, query, where} from 'firebase/firestore';
import {DEFAULT_STORE_SETTINGS, INITIAL_PRODUCE_CATALOG} from './data/produceCatalog';
import {
  CartItem,
  CustomerType,
  PaymentMethod,
  PricingUnit,
  ProduceCategory,
  ProduceItem,
  ReceiptData,
  StoreSettings,
} from './types/kiosk';
import {
  formatPeso,
  formatQuantityLabel,
  formatUnitPrice,
  getAvailableUnits,
  getCategoryLabel,
  getCustomerTypeLabel,
  getPriceForUnit,
  getQuickAddLabel,
  getRecentUnpaidForLatestReceipt,
  getRetailPriceForUnit,
  getUnitLabel,
  roundKg,
} from './utils/formatters';
import {ProduceArtwork} from './components/ProduceArtwork';
import {WeightQuantityModal} from './components/WeightQuantityModal';
import {ReceiptPictureModal} from './components/ReceiptPictureModal';
import {ReceiptHistoryView} from './components/ReceiptHistoryView';
import {InventoryManagerView} from './components/InventoryManagerView';
import {ConfirmDialog} from './components/ConfirmDialog';
import {PWAInstallButton} from './components/PWAInstallButton';
import {OfflineIndicator} from './components/OfflineIndicator';
import {CloudSyncState} from './components/CloudSyncCard';
import {CustomerTypeSelectorView} from './components/CustomerTypeSelectorView';
import {BackupDataPayload} from './utils/backup';
import {
  OperationType,
  auth,
  handleFirestoreError,
  signInWithGoogle,
  signOutUser,
} from './lib/firebase';
import {
  bootstrapCloudWorkspace,
  checkIsCatalogAdmin,
  extractCatalogItem,
  extractReceipt,
  extractStoreSettings,
  sharedCatalogCollectionRef,
  syncAttachRecentBalance,
  syncCheckoutToCloud,
  syncClearReceipts,
  syncCreateSharedCatalogItem,
  syncDeleteSharedCatalogItem,
  syncPublishSharedCatalog,
  syncRecordBalancePayment,
  syncReplaceWorkspaceFromBackup,
  syncSaveStoreSettings,
  syncUpdateSharedCatalogItem,
  userReceiptsCollectionRef,
  userSettingsDocRef,
} from './lib/cloudSync';

type AppTab = 'kiosk' | 'resibo' | 'pamamahala';

const STORAGE_KEYS = {
  catalog: 'sariwa_gulayan_catalog_v1',
  receipts: 'sariwa_gulayan_receipts_v1',
  settings: 'sariwa_gulayan_settings_v1',
  seededCategoriesV2: 'sariwa_gulayan_seeded_categories_v2',
};

const CATEGORIES: ProduceCategory[] = [
  'Lahat',
  'Vegetable',
  'Fruit',
  'Egg',
  'Oil',
  'Groceries',
  'Rice',
];

const LEGACY_VEGETABLE_CATEGORIES = new Set([
  'Madahon',
  'Bunga',
  'Ugat at Sibuyas',
  'Pang-Luto',
  'Pakete',
]);

const VALID_ITEM_CATEGORIES = new Set<Exclude<ProduceCategory, 'Lahat'>>([
  'Vegetable',
  'Fruit',
  'Egg',
  'Oil',
  'Groceries',
  'Rice',
]);

function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

type LegacyProduceItem = Partial<ProduceItem> & {
  id: string;
  name: string;
  price?: number;
  unit?: string;
};

function normalizeCatalogItems(
  stored: LegacyProduceItem[],
  applyOneTimeSeed: boolean
): ProduceItem[] {
  const normalized = stored.map((raw) => {
    const template = INITIAL_PRODUCE_CATALOG.find((t) => t.id === raw.id);
    const rawCat = raw.category as string;
    const normalizedCat: Exclude<ProduceCategory, 'Lahat'> = LEGACY_VEGETABLE_CATEGORIES.has(rawCat)
      ? 'Vegetable'
      : VALID_ITEM_CATEGORIES.has(rawCat as Exclude<ProduceCategory, 'Lahat'>)
        ? (rawCat as Exclude<ProduceCategory, 'Lahat'>)
        : (template?.category ?? 'Vegetable');

    const normalizedName =
      raw.id === 'sinigang-pack' && raw.name === 'Pang-Sinigang Pakete'
        ? 'Pang-Sinigang Set'
        : raw.id === 'pinakbet-pack' && raw.name === 'Pang-Pinakbet Pakete'
          ? 'Pang-Pinakbet Set'
          : raw.name;

    const hasFiveUnitFields =
      'pricePerTali' in raw || 'pricePerPiece' in raw || 'pricePerBox' in raw;
    const hasWholesaleFields =
      'wholesalePricePerKg' in raw ||
      'wholesalePricePerBandil' in raw ||
      'wholesalePricePerTali' in raw ||
      'wholesalePricePerPiece' in raw ||
      'wholesalePricePerBox' in raw;

    let candidate: ProduceItem;
    if ('pricePerKg' in raw || 'pricePerBandil' in raw || 'pricePerBottle' in raw || 'pricePerTray' in raw) {
      candidate = {
        ...(template ?? {}),
        ...raw,
        name: normalizedName,
        category: normalizedCat,
        pricePerKg: raw.pricePerKg ?? null,
        pricePerBandil: raw.pricePerBandil ?? null,
        pricePerTali: hasFiveUnitFields
          ? (raw.pricePerTali ?? null)
          : (template?.pricePerTali ?? null),
        pricePerPiece: hasFiveUnitFields
          ? (raw.pricePerPiece ?? null)
          : (template?.pricePerPiece ?? null),
        pricePerBox: hasFiveUnitFields
          ? (raw.pricePerBox ?? null)
          : (template?.pricePerBox ?? null),
        pricePerTray: 'pricePerTray' in raw ? (raw.pricePerTray ?? null) : (template?.pricePerTray ?? null),
        pricePerHalfTray:
          'pricePerHalfTray' in raw
            ? (raw.pricePerHalfTray ?? null)
            : (template?.pricePerHalfTray ?? null),
        pricePerBottle:
          'pricePerBottle' in raw
            ? (raw.pricePerBottle ?? null)
            : (template?.pricePerBottle ?? null),
        pricePerGallon:
          'pricePerGallon' in raw
            ? (raw.pricePerGallon ?? null)
            : (template?.pricePerGallon ?? null),
        pricePerHalfGallon:
          'pricePerHalfGallon' in raw
            ? (raw.pricePerHalfGallon ?? null)
            : (template?.pricePerHalfGallon ?? null),
        pricePerContainer:
          'pricePerContainer' in raw
            ? (raw.pricePerContainer ?? null)
            : (template?.pricePerContainer ?? null),
        pricePerPack:
          'pricePerPack' in raw ? (raw.pricePerPack ?? null) : (template?.pricePerPack ?? null),
        pricePerBal:
          'pricePerBal' in raw ? (raw.pricePerBal ?? null) : (template?.pricePerBal ?? null),
        pricePerSack:
          'pricePerSack' in raw ? (raw.pricePerSack ?? null) : (template?.pricePerSack ?? null),
        pricePerFiveKiloSack:
          'pricePerFiveKiloSack' in raw
            ? (raw.pricePerFiveKiloSack ?? null)
            : (template?.pricePerFiveKiloSack ?? null),
        wholesalePricePerKg: hasWholesaleFields
          ? (raw.wholesalePricePerKg ?? null)
          : (template?.wholesalePricePerKg ?? null),
        wholesalePricePerBandil: hasWholesaleFields
          ? (raw.wholesalePricePerBandil ?? null)
          : (template?.wholesalePricePerBandil ?? null),
        wholesalePricePerTali: hasWholesaleFields
          ? (raw.wholesalePricePerTali ?? null)
          : (template?.wholesalePricePerTali ?? null),
        wholesalePricePerPiece: hasWholesaleFields
          ? (raw.wholesalePricePerPiece ?? null)
          : (template?.wholesalePricePerPiece ?? null),
        wholesalePricePerBox: hasWholesaleFields
          ? (raw.wholesalePricePerBox ?? null)
          : (template?.wholesalePricePerBox ?? null),
        wholesalePricePerTray:
          'wholesalePricePerTray' in raw
            ? (raw.wholesalePricePerTray ?? null)
            : (template?.wholesalePricePerTray ?? null),
        wholesalePricePerHalfTray:
          'wholesalePricePerHalfTray' in raw
            ? (raw.wholesalePricePerHalfTray ?? null)
            : (template?.wholesalePricePerHalfTray ?? null),
        wholesalePricePerBottle:
          'wholesalePricePerBottle' in raw
            ? (raw.wholesalePricePerBottle ?? null)
            : (template?.wholesalePricePerBottle ?? null),
        wholesalePricePerGallon:
          'wholesalePricePerGallon' in raw
            ? (raw.wholesalePricePerGallon ?? null)
            : (template?.wholesalePricePerGallon ?? null),
        wholesalePricePerHalfGallon:
          'wholesalePricePerHalfGallon' in raw
            ? (raw.wholesalePricePerHalfGallon ?? null)
            : (template?.wholesalePricePerHalfGallon ?? null),
        wholesalePricePerContainer:
          'wholesalePricePerContainer' in raw
            ? (raw.wholesalePricePerContainer ?? null)
            : (template?.wholesalePricePerContainer ?? null),
        wholesalePricePerPack:
          'wholesalePricePerPack' in raw
            ? (raw.wholesalePricePerPack ?? null)
            : (template?.wholesalePricePerPack ?? null),
        wholesalePricePerBal:
          'wholesalePricePerBal' in raw
            ? (raw.wholesalePricePerBal ?? null)
            : (template?.wholesalePricePerBal ?? null),
        wholesalePricePerSack:
          'wholesalePricePerSack' in raw
            ? (raw.wholesalePricePerSack ?? null)
            : (template?.wholesalePricePerSack ?? null),
        wholesalePricePerFiveKiloSack:
          'wholesalePricePerFiveKiloSack' in raw
            ? (raw.wholesalePricePerFiveKiloSack ?? null)
            : (template?.wholesalePricePerFiveKiloSack ?? null),
        defaultUnit: raw.defaultUnit ?? template?.defaultUnit ?? 'kg',
        imageUrl: raw.imageUrl || template?.imageUrl,
        inStock: raw.inStock ?? true,
        englishName: raw.englishName ?? '',
        origin: raw.origin ?? 'Local Market',
      } as ProduceItem;
    } else {
      // Legacy single-price migration
      const wasKg = raw.unit === 'kg';
      const legacyPrice = typeof raw.price === 'number' && raw.price > 0 ? raw.price : null;
      candidate = {
        ...(template ?? {}),
        ...raw,
        name: normalizedName,
        category: normalizedCat,
        pricePerKg: wasKg ? legacyPrice : (template?.pricePerKg ?? null),
        pricePerBandil: !wasKg ? legacyPrice : (template?.pricePerBandil ?? null),
        pricePerTali: template?.pricePerTali ?? null,
        pricePerPiece: template?.pricePerPiece ?? null,
        pricePerBox: template?.pricePerBox ?? null,
        pricePerTray: template?.pricePerTray ?? null,
        pricePerHalfTray: template?.pricePerHalfTray ?? null,
        pricePerBottle: template?.pricePerBottle ?? null,
        pricePerGallon: template?.pricePerGallon ?? null,
        pricePerHalfGallon: template?.pricePerHalfGallon ?? null,
        pricePerContainer: template?.pricePerContainer ?? null,
        pricePerPack: template?.pricePerPack ?? null,
        pricePerBal: template?.pricePerBal ?? null,
        pricePerSack: template?.pricePerSack ?? null,
        pricePerFiveKiloSack: template?.pricePerFiveKiloSack ?? null,
        wholesalePricePerKg: template?.wholesalePricePerKg ?? null,
        wholesalePricePerBandil: template?.wholesalePricePerBandil ?? null,
        wholesalePricePerTali: template?.wholesalePricePerTali ?? null,
        wholesalePricePerPiece: template?.wholesalePricePerPiece ?? null,
        wholesalePricePerBox: template?.wholesalePricePerBox ?? null,
        wholesalePricePerTray: template?.wholesalePricePerTray ?? null,
        wholesalePricePerHalfTray: template?.wholesalePricePerHalfTray ?? null,
        wholesalePricePerBottle: template?.wholesalePricePerBottle ?? null,
        wholesalePricePerGallon: template?.wholesalePricePerGallon ?? null,
        wholesalePricePerHalfGallon: template?.wholesalePricePerHalfGallon ?? null,
        wholesalePricePerContainer: template?.wholesalePricePerContainer ?? null,
        wholesalePricePerPack: template?.wholesalePricePerPack ?? null,
        wholesalePricePerBal: template?.wholesalePricePerBal ?? null,
        wholesalePricePerSack: template?.wholesalePricePerSack ?? null,
        wholesalePricePerFiveKiloSack: template?.wholesalePricePerFiveKiloSack ?? null,
        defaultUnit: wasKg ? 'kg' : 'bandil',
        inStock: raw.inStock ?? true,
        englishName: raw.englishName ?? '',
        origin: raw.origin ?? 'Local Market',
      } as ProduceItem;
    }

    const available = getAvailableUnits(candidate, 'retail');
    const availableWs = getAvailableUnits(candidate, 'wholesale');
    const unionAvailable = available.length > 0 ? available : availableWs;
    if (unionAvailable.length > 0 && !unionAvailable.includes(candidate.defaultUnit)) {
      candidate.defaultUnit = unionAvailable[0];
    }
    return candidate;
  });

  // One-time seed of newly added Fruit, Egg, Oil, and Groceries items for returning browsers
  if (applyOneTimeSeed) {
    try {
      const alreadySeeded = localStorage.getItem(STORAGE_KEYS.seededCategoriesV2) === 'true';
      if (!alreadySeeded) {
        const existingIds = new Set(normalized.map((item) => item.id));
        const missingNewItems = INITIAL_PRODUCE_CATALOG.filter((item) => !existingIds.has(item.id));
        localStorage.setItem(STORAGE_KEYS.seededCategoriesV2, 'true');
        if (missingNewItems.length > 0) {
          return [...normalized, ...missingNewItems];
        }
      }
    } catch {
      // Ignore storage access errors
    }
  }

  return normalized;
}

function loadNormalizedCatalog(): ProduceItem[] {
  const stored = loadFromStorage<LegacyProduceItem[]>(STORAGE_KEYS.catalog, INITIAL_PRODUCE_CATALOG);
  return normalizeCatalogItems(stored, true);
}

function normalizeReceiptsList(stored: ReceiptData[]): ReceiptData[] {
  return stored.map((r) => {
    const balanceDue = r.balanceDue ?? 0;
    const amountPaid = r.amountPaid ?? r.total;
    const paymentStatus =
      r.paymentStatus ?? (balanceDue > 0 ? (amountPaid > 0 ? 'Partial' : 'Unpaid') : 'Paid');
    return {
      ...r,
      customerType: r.customerType ?? 'retail',
      previousBalance: r.previousBalance ?? 0,
      amountPaid,
      balanceDue,
      paymentStatus,
    };
  });
}

function loadNormalizedReceipts(): ReceiptData[] {
  const stored = loadFromStorage<ReceiptData[]>(STORAGE_KEYS.receipts, []);
  return normalizeReceiptsList(stored);
}

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('kiosk');
  const [catalog, setCatalog] = useState<ProduceItem[]>(loadNormalizedCatalog);
  const [receiptHistory, setReceiptHistory] = useState<ReceiptData[]>(loadNormalizedReceipts);
  const [storeSettings, setStoreSettings] = useState<StoreSettings>(() =>
    loadFromStorage<StoreSettings>(STORAGE_KEYS.settings, DEFAULT_STORE_SETTINGS)
  );

  // Kiosk Filter & Cart State
  const [selectedCategory, setSelectedCategory] = useState<ProduceCategory>('Lahat');
  const [searchQuery, setSearchQuery] = useState('');
  const [customerType, setCustomerType] = useState<CustomerType>('retail');
  const [hasSelectedTier, setHasSelectedTier] = useState(false);
  const [selectedUnits, setSelectedUnits] = useState<Record<string, PricingUnit>>({});
  const [cart, setCart] = useState<CartItem[]>([]);
  const [customerName, setCustomerName] = useState('');
  const [discountRate, setDiscountRate] = useState<number>(0);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Cash');
  const [paymentMode, setPaymentMode] = useState<'full' | 'balance'>('full');
  const [cashTenderedStr, setCashTenderedStr] = useState<string>('');
  const [partialPaidStr, setPartialPaidStr] = useState<string>('0');
  const [includeExistingBalance, setIncludeExistingBalance] = useState(false);
  const [showManualPrevBalance, setShowManualPrevBalance] = useState(false);
  const [manualPrevBalanceStr, setManualPrevBalanceStr] = useState('');

  // Modals & Drawers
  const [weightModalState, setWeightModalState] = useState<{
    item: ProduceItem;
    initialUnit: PricingUnit;
    initialQuantity?: number;
    editingCartItemId?: string;
  } | null>(null);
  const [activeReceipt, setActiveReceipt] = useState<ReceiptData | null>(null);
  const [isCompletedCheckout, setIsCompletedCheckout] = useState(false);
  const [mobileCartOpen, setMobileCartOpen] = useState(false);
  const [confirmClearCartOpen, setConfirmClearCartOpen] = useState(false);
  const [confirmCheckoutOpen, setConfirmCheckoutOpen] = useState(false);

  // Firebase Auth & Cloud Sync State
  const [cloudUser, setCloudUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [linkedUid, setLinkedUid] = useState<string | null>(null);
  const [isCatalogAdmin, setIsCatalogAdmin] = useState(false);
  const [syncState, setSyncState] = useState<CloudSyncState>('signed_out');
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [cloudError, setCloudError] = useState('');
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  // Refs holding latest local state for safe one-time bootstrap without listener loops
  const catalogRef = useRef(catalog);
  const receiptsRef = useRef(receiptHistory);
  const settingsRef = useRef(storeSettings);
  const linkedUidRef = useRef<string | null>(linkedUid);
  useEffect(() => {
    catalogRef.current = catalog;
  }, [catalog]);
  useEffect(() => {
    receiptsRef.current = receiptHistory;
  }, [receiptHistory]);
  useEffect(() => {
    settingsRef.current = storeSettings;
  }, [storeSettings]);
  useEffect(() => {
    linkedUidRef.current = linkedUid;
  }, [linkedUid]);

  // Track browser connectivity for accurate offline/pending cloud sync badge
  useEffect(() => {
    const goOnline = () => setIsOnline(true);
    const goOffline = () => {
      setIsOnline(false);
      setSyncState((prev) => (prev === 'synced' || prev === 'connecting' ? 'pending_offline' : prev));
    };
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  // Auth readiness gate
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCloudUser(user);
      setAuthReady(true);
      if (!user) {
        setLinkedUid(null);
        setIsCatalogAdmin(false);
        setSyncState('signed_out');
        setCloudError('');
      }
    });
    return unsubscribe;
  }, []);

  // Global real-time listener for shared master /catalog (works signed-in, signed-out, and offline from IndexedDB cache)
  useEffect(() => {
    const unsubSharedCatalog = onSnapshot(
      query(sharedCatalogCollectionRef(), where('catalogScope', '==', 'shared'), limit(500)),
      (snap) => {
        if (!snap.empty) {
          const nextItems = snap.docs.map((d) =>
            extractCatalogItem(d.data() as Record<string, unknown>)
          );
          setCatalog(normalizeCatalogItems(nextItems, false));
          try {
            localStorage.setItem(STORAGE_KEYS.seededCategoriesV2, 'true');
          } catch {
            // Ignore storage access errors
          }
        }
        if (linkedUidRef.current) {
          if (snap.metadata.hasPendingWrites || !navigator.onLine) {
            setSyncState('pending_offline');
          } else {
            setSyncState('synced');
            setLastSyncedAt(new Date().toISOString());
          }
        }
      },
      (error) => {
        const code = (error as {code?: string})?.code;
        if (code === 'unavailable' || !navigator.onLine) {
          if (linkedUidRef.current) {
            setSyncState('pending_offline');
          }
          return;
        }
        if (linkedUidRef.current) {
          setSyncState('error');
          setCloudError('Catalog sync paused.');
        }
        console.error('Shared catalog listener error:', error);
      }
    );

    return unsubSharedCatalog;
  }, []);

  const runCloudTask = (task: Promise<void>) => {
    if (!isOnline) {
      setSyncState('pending_offline');
    }
    task
      .then(() => {
        setLastSyncedAt(new Date().toISOString());
        setCloudError('');
        setSyncState(navigator.onLine ? 'synced' : 'pending_offline');
      })
      .catch((err) => {
        const msg = err instanceof Error ? err.message : 'Unable to sync right now.';
        setCloudError(msg.includes('Quota') ? 'Daily cloud quota reached.' : 'Sync issue — Tap Sync Now.');
        setSyncState(navigator.onLine ? 'error' : 'pending_offline');
      });
  };

  const linkAndBootstrapCloud = async (uid: string) => {
    setSyncState('connecting');
    setCloudError('');
    try {
      const activeUser = auth.currentUser?.uid === uid ? auth.currentUser : cloudUser;
      const adminFlag = await checkIsCatalogAdmin(activeUser);
      setIsCatalogAdmin(adminFlag);
      const result = await bootstrapCloudWorkspace(
        uid,
        adminFlag,
        catalogRef.current,
        receiptsRef.current,
        settingsRef.current
      );
      if (result.catalog.length > 0) {
        setCatalog(normalizeCatalogItems(result.catalog, false));
      }
      setReceiptHistory(normalizeReceiptsList(result.receipts));
      setStoreSettings(result.storeSettings);
      try {
        localStorage.setItem(STORAGE_KEYS.seededCategoriesV2, 'true');
      } catch {
        // Ignore storage access errors
      }
      setLinkedUid(uid);
      setLastSyncedAt(new Date().toISOString());
      setSyncState(navigator.onLine ? 'synced' : 'pending_offline');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to connect to cloud.';
      setCloudError(msg.includes('Quota') ? 'Daily cloud quota reached.' : 'Could not sync yet — Tap Sync Now.');
      setSyncState(navigator.onLine ? 'error' : 'pending_offline');
    }
  };

  // Bootstrap once per signed-in user session
  const cloudUid = cloudUser?.uid ?? null;
  useEffect(() => {
    if (!authReady || !cloudUid || linkedUid === cloudUid) return;
    void linkAndBootstrapCloud(cloudUid);
  }, [authReady, cloudUid, linkedUid]);

  // Real-time listeners for private user settings & receipts (shared /catalog is subscribed globally above)
  useEffect(() => {
    if (!authReady || !cloudUid || linkedUid !== cloudUid) return;

    const settingsPath = `users/${cloudUid}/store/settings`;
    const receiptsPath = `users/${cloudUid}/receipts`;

    const unsubSettings = onSnapshot(
      userSettingsDocRef(cloudUid),
      (snap) => {
        if (!snap.exists()) return;
        setStoreSettings(extractStoreSettings(snap.data() as Record<string, unknown>));
        if (snap.metadata.hasPendingWrites || !navigator.onLine) {
          setSyncState('pending_offline');
        } else {
          setSyncState('synced');
          setLastSyncedAt(new Date().toISOString());
        }
      },
      (error) => {
        setSyncState('error');
        setCloudError('Settings sync paused.');
        handleFirestoreError(error, OperationType.GET, settingsPath);
      }
    );

    const unsubReceipts = onSnapshot(
      query(userReceiptsCollectionRef(cloudUid), where('ownerId', '==', cloudUid), limit(500)),
      (snap) => {
        const nextReceipts = snap.docs
          .map((d) => extractReceipt(d.data() as Record<string, unknown>))
          .sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));
        setReceiptHistory(normalizeReceiptsList(nextReceipts));
        if (snap.metadata.hasPendingWrites || !navigator.onLine) {
          setSyncState('pending_offline');
        } else {
          setSyncState('synced');
          setLastSyncedAt(new Date().toISOString());
        }
      },
      (error) => {
        setSyncState('error');
        setCloudError('Receipts sync paused.');
        handleFirestoreError(error, OperationType.LIST, receiptsPath);
      }
    );

    return () => {
      unsubSettings();
      unsubReceipts();
    };
  }, [authReady, cloudUid, linkedUid]);

  const handleGoogleSignIn = async () => {
    setIsSigningIn(true);
    setCloudError('');
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in cancelled.';
      if (!msg.includes('popup-closed-by-user')) {
        setCloudError('Google sign-in failed. Please try again.');
        setSyncState('error');
      }
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleGoogleSignOut = async () => {
    try {
      await signOutUser();
    } catch {
      setCloudError('Could not sign out.');
    }
  };

  const handleSyncNow = () => {
    if (!cloudUid) return;
    void linkAndBootstrapCloud(cloudUid);
  };

  // Sync persistence (always saved locally first so offline works 100%)
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.catalog, JSON.stringify(catalog));
    } catch {
      // Ignore storage quota errors
    }
  }, [catalog]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.receipts, JSON.stringify(receiptHistory));
    } catch {
      // Ignore storage quota errors
    }
  }, [receiptHistory]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(storeSettings));
    } catch {
      // Ignore storage quota errors
    }
  }, [storeSettings]);

  const retailItemCount = useMemo(
    () => catalog.filter((item) => getAvailableUnits(item, 'retail').length > 0).length,
    [catalog]
  );

  const wholesaleItemCount = useMemo(
    () => catalog.filter((item) => getAvailableUnits(item, 'wholesale').length > 0).length,
    [catalog]
  );

  const filteredProduce = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return catalog.filter((item) => {
      if (getAvailableUnits(item, customerType).length === 0) return false;
      const matchesCat = selectedCategory === 'Lahat' || item.category === selectedCategory;
      const matchesQuery =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.englishName.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        getCategoryLabel(item.category).toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [catalog, selectedCategory, searchQuery, customerType]);

  // Existing Customer Unpaid Balances
  const customersWithBalances = useMemo(() => {
    const map = new Map<string, {displayName: string; totalBalance: number}>();
    receiptHistory.forEach((r) => {
      const bal = r.balanceDue ?? 0;
      if (bal <= 0) return;
      const name = r.customerName.trim();
      if (!name || name.toLowerCase() === 'walk-in customer') return;
      const key = name.toLowerCase();
      const existing = map.get(key);
      if (existing) {
        existing.totalBalance = Math.round((existing.totalBalance + bal) * 100) / 100;
      } else {
        map.set(key, {displayName: name, totalBalance: Math.round(bal * 100) / 100});
      }
    });
    return Array.from(map.values());
  }, [receiptHistory]);

  const matchingUnpaidReceipts = useMemo(() => {
    const q = customerName.trim().toLowerCase();
    if (!q || q === 'walk-in customer') return [];
    return receiptHistory.filter(
      (r) => (r.balanceDue ?? 0) > 0 && r.customerName.trim().toLowerCase() === q
    );
  }, [receiptHistory, customerName]);

  const matchingExistingBalance = useMemo(
    () =>
      Math.round(
        matchingUnpaidReceipts.reduce((sum, r) => sum + (r.balanceDue ?? 0), 0) * 100
      ) / 100,
    [matchingUnpaidReceipts]
  );

  // Cart Calculations
  const subtotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0),
    [cart]
  );
  const discountAmount = useMemo(
    () => Math.round(subtotal * discountRate * 100) / 100,
    [subtotal, discountRate]
  );
  const grandTotal = useMemo(
    () => Math.max(0, Math.round((subtotal - discountAmount) * 100) / 100),
    [subtotal, discountAmount]
  );

  const parsedManualPrev = parseFloat(manualPrevBalanceStr);
  const manualPrevBalance =
    showManualPrevBalance && !Number.isNaN(parsedManualPrev) && parsedManualPrev > 0
      ? Math.round(parsedManualPrev * 100) / 100
      : 0;
  const carriedExistingBalance = includeExistingBalance ? matchingExistingBalance : 0;
  const effectivePreviousBalance =
    Math.round((carriedExistingBalance + manualPrevBalance) * 100) / 100;

  const totalWithBalance = Math.max(
    0,
    Math.round((grandTotal + effectivePreviousBalance) * 100) / 100
  );

  const parsedCash = parseFloat(cashTenderedStr);
  const parsedPartial = parseFloat(partialPaidStr);

  const actualAmountPaid =
    paymentMode === 'balance'
      ? Math.min(
          totalWithBalance,
          Math.max(0, Number.isNaN(parsedPartial) ? 0 : Math.round(parsedPartial * 100) / 100)
        )
      : totalWithBalance;

  const remainingBalanceDue =
    paymentMode === 'balance'
      ? Math.max(0, Math.round((totalWithBalance - actualAmountPaid) * 100) / 100)
      : 0;

  const cashTendered =
    paymentMode === 'balance'
      ? actualAmountPaid
      : paymentMethod === 'Cash'
        ? Number.isNaN(parsedCash)
          ? totalWithBalance
          : parsedCash
        : totalWithBalance;

  const changeAmount =
    paymentMode === 'full' && paymentMethod === 'Cash'
      ? Math.max(0, Math.round((cashTendered - totalWithBalance) * 100) / 100)
      : 0;

  const isInsufficientCash =
    paymentMode === 'full' &&
    paymentMethod === 'Cash' &&
    cashTenderedStr.trim() !== '' &&
    cashTendered < totalWithBalance;

  const handleSwitchCustomerType = (nextType: CustomerType) => {
    if (nextType === customerType) return;
    setCustomerType(nextType);
    setCart((prev) =>
      prev.flatMap((cartItem) => {
        const catalogItem = catalog.find((p) => p.id === cartItem.produceId);
        if (!catalogItem) return [cartItem];
        const nextPrice = getPriceForUnit(catalogItem, cartItem.unit, nextType);
        if (nextPrice && nextPrice > 0) {
          return [{...cartItem, unitPrice: nextPrice}];
        }
        return [];
      })
    );
  };

  const getActiveUnitForItem = (item: ProduceItem): PricingUnit => {
    const available = getAvailableUnits(item, customerType);
    const chosen = selectedUnits[item.id];
    if (chosen && available.includes(chosen)) return chosen;
    if (available.includes(item.defaultUnit)) return item.defaultUnit;
    return available[0] ?? 'kg';
  };

  const addToCart = (
    item: ProduceItem,
    unit: PricingUnit,
    quantity: number,
    replaceCartItemId?: string
  ) => {
    if (!item.inStock) return;
    const unitPrice = getPriceForUnit(item, unit, customerType) ?? 0;
    if (unitPrice <= 0) return;

    const cleanQty = unit === 'kg' ? roundKg(quantity) : Math.round(quantity * 10) / 10;
    if (cleanQty <= 0) return;

    setCart((prev) => {
      if (replaceCartItemId) {
        const withoutEdited = prev.filter((c) => c.cartItemId !== replaceCartItemId);
        const existingTarget = withoutEdited.find(
          (c) => c.produceId === item.id && c.unit === unit
        );
        if (existingTarget) {
          return withoutEdited.map((c) =>
            c.cartItemId === existingTarget.cartItemId
              ? {
                  ...c,
                  unitPrice,
                  quantity:
                    unit === 'kg'
                      ? roundKg(c.quantity + cleanQty)
                      : Math.round((c.quantity + cleanQty) * 10) / 10,
                }
              : c
          );
        }
        return prev.map((c) =>
          c.cartItemId === replaceCartItemId
            ? {...c, unit, unitPrice, quantity: cleanQty}
            : c
        );
      }

      const existing = prev.find((c) => c.produceId === item.id && c.unit === unit);
      if (existing) {
        return prev.map((c) =>
          c.produceId === item.id && c.unit === unit
            ? {
                ...c,
                unitPrice,
                quantity:
                  unit === 'kg'
                    ? roundKg(c.quantity + cleanQty)
                    : Math.round((c.quantity + cleanQty) * 10) / 10,
              }
            : c
        );
      }
      return [
        ...prev,
        {
          cartItemId: `${item.id}-${unit}-${Date.now()}`,
          produceId: item.id,
          name: item.name,
          unit,
          unitPrice,
          quantity: cleanQty,
        },
      ];
    });
  };

  const updateCartQty = (cartItemId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.cartItemId !== cartItemId) return item;
          const nextQty =
            item.unit === 'kg'
              ? roundKg(item.quantity + delta)
              : Math.round((item.quantity + delta) * 10) / 10;
          return {...item, quantity: nextQty};
        })
        .filter((item) => item.quantity > 0.0001)
    );
  };

  const removeCartItem = (cartItemId: string) => {
    setCart((prev) => prev.filter((item) => item.cartItemId !== cartItemId));
  };

  const clearCurrentOrder = () => {
    setCart([]);
    setCustomerName('');
    setCustomerType('retail');
    setHasSelectedTier(false);
    setDiscountRate(0);
    setCashTenderedStr('');
    setPartialPaidStr('0');
    setPaymentMode('full');
    setPaymentMethod('Cash');
    setIncludeExistingBalance(false);
    setShowManualPrevBalance(false);
    setManualPrevBalanceStr('');
  };

  const handleSelectInitialTier = (tier: CustomerType) => {
    handleSwitchCustomerType(tier);
    setHasSelectedTier(true);
    setSelectedCategory('Lahat');
    setSearchQuery('');
  };

  const handleCheckout = () => {
    if (cart.length === 0 || isInsufficientCash) return;

    const seq = String(storeSettings.nextReceiptSeq).padStart(4, '0');
    const receiptNumber = `SG-${new Date().getFullYear()}-${seq}`;
    const paymentStatus =
      remainingBalanceDue > 0 ? (actualAmountPaid > 0 ? 'Partial' : 'Unpaid') : 'Paid';

    const carriedIds = new Set(
      includeExistingBalance ? matchingUnpaidReceipts.map((r) => r.receiptNumber) : []
    );
    const carriedFromList =
      includeExistingBalance && matchingUnpaidReceipts.length > 0
        ? matchingUnpaidReceipts.map((r) => r.receiptNumber)
        : undefined;

    const newReceipt: ReceiptData = {
      receiptNumber,
      createdAtIso: new Date().toISOString(),
      customerName: customerName.trim() || 'Walk-in Customer',
      customerType,
      paymentMethod,
      items: cart.map((item) => ({
        name: item.name,
        unit: item.unit,
        unitPrice: item.unitPrice,
        quantity: item.quantity,
        lineTotal: Math.round(item.unitPrice * item.quantity * 100) / 100,
      })),
      subtotal: Math.round(subtotal * 100) / 100,
      discountAmount,
      previousBalance: effectivePreviousBalance,
      total: totalWithBalance,
      cashTendered,
      changeAmount,
      amountPaid: actualAmountPaid,
      balanceDue: remainingBalanceDue,
      paymentStatus,
      carriedFromReceipts: carriedFromList,
      storeName: storeSettings.storeName,
      storeAddress: storeSettings.storeAddress,
      storeContact: storeSettings.storeContact,
    };

    const nextSettings: StoreSettings = {
      ...storeSettings,
      nextReceiptSeq: storeSettings.nextReceiptSeq + 1,
    };

    setReceiptHistory((prev) => [
      newReceipt,
      ...prev.map((r) =>
        carriedIds.has(r.receiptNumber)
          ? {
              ...r,
              balanceDue: 0,
              paymentStatus: 'Paid' as const,
              carriedOverToReceipt: receiptNumber,
            }
          : r
      ),
    ]);
    setStoreSettings(nextSettings);
    setIsCompletedCheckout(true);
    setActiveReceipt(newReceipt);
    setMobileCartOpen(false);

    if (cloudUid && linkedUid === cloudUid) {
      runCloudTask(
        syncCheckoutToCloud(cloudUid, newReceipt, Array.from(carriedIds), nextSettings)
      );
    }
  };

  const handlePayBalance = (receiptNumber: string, amount: number, method: PaymentMethod) => {
    const cleanAmount = Math.round(amount * 100) / 100;
    if (cleanAmount <= 0) return;

    let syncedTarget: ReceiptData | null = null;
    const updateReceipt = (r: ReceiptData): ReceiptData => {
      if (r.receiptNumber !== receiptNumber) return r;
      const currentBal = r.balanceDue ?? 0;
      const applied = Math.min(currentBal, cleanAmount);
      const nextBal = Math.max(0, Math.round((currentBal - applied) * 100) / 100);
      const nextPaid = Math.round(((r.amountPaid ?? r.total) + applied) * 100) / 100;
      const next: ReceiptData = {
        ...r,
        amountPaid: nextPaid,
        balanceDue: nextBal,
        paymentStatus: nextBal <= 0 ? 'Paid' : 'Partial',
        balancePayments: [
          ...(r.balancePayments ?? []),
          {dateIso: new Date().toISOString(), amount: applied, method},
        ],
      };
      syncedTarget = next;
      return next;
    };

    setReceiptHistory((prev) => prev.map(updateReceipt));
    setActiveReceipt((prev) => (prev ? updateReceipt(prev) : null));

    if (cloudUid && linkedUid === cloudUid && syncedTarget) {
      runCloudTask(syncRecordBalancePayment(cloudUid, syncedTarget));
    }
  };

  const handleAttachRecentBalance = (targetReceiptNumber: string) => {
    const target = receiptHistory.find((r) => r.receiptNumber === targetReceiptNumber);
    if (!target) return;

    const olderUnpaid = getRecentUnpaidForLatestReceipt(target, receiptHistory);
    if (olderUnpaid.length === 0) return;

    const addedBalance =
      Math.round(olderUnpaid.reduce((sum, r) => sum + (r.balanceDue ?? 0), 0) * 100) / 100;
    if (addedBalance <= 0) return;

    const carriedNumbers = olderUnpaid.map((r) => r.receiptNumber);
    const carriedSet = new Set(carriedNumbers);

    const currentPaid = target.amountPaid ?? target.total;
    const nextBalanceDue = Math.round(((target.balanceDue ?? 0) + addedBalance) * 100) / 100;
    const updatedTarget: ReceiptData = {
      ...target,
      previousBalance: Math.round(((target.previousBalance ?? 0) + addedBalance) * 100) / 100,
      total: Math.round((target.total + addedBalance) * 100) / 100,
      balanceDue: nextBalanceDue,
      paymentStatus: nextBalanceDue > 0 ? (currentPaid > 0 ? 'Partial' : 'Unpaid') : 'Paid',
      carriedFromReceipts: Array.from(
        new Set([...(target.carriedFromReceipts ?? []), ...carriedNumbers])
      ),
    };

    setReceiptHistory((prev) =>
      prev.map((r) => {
        if (r.receiptNumber === targetReceiptNumber) return updatedTarget;
        if (carriedSet.has(r.receiptNumber)) {
          return {
            ...r,
            balanceDue: 0,
            paymentStatus: 'Paid' as const,
            carriedOverToReceipt: targetReceiptNumber,
          };
        }
        return r;
      })
    );
    setActiveReceipt((prev) =>
      prev && prev.receiptNumber === targetReceiptNumber ? updatedTarget : prev
    );

    if (cloudUid && linkedUid === cloudUid) {
      runCloudTask(syncAttachRecentBalance(cloudUid, updatedTarget, carriedNumbers));
    }
  };

  const handleFinishNewOrder = () => {
    clearCurrentOrder();
    setActiveReceipt(null);
    setIsCompletedCheckout(false);
  };

  const handleCloseReceiptModal = () => {
    if (isCompletedCheckout) {
      clearCurrentOrder();
    }
    setActiveReceipt(null);
    setIsCompletedCheckout(false);
  };

  const renderCartContent = (onCloseMobile?: () => void) => (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex shrink-0 items-center justify-between border-b border-[#E2E6DC] px-4 py-3.5 sm:px-5 sm:py-4">
        <div className="flex items-center gap-2.5">
          <ShoppingBasket className="h-5 w-5 text-[#1F5E3B]" />
          <h2 className="font-display text-lg font-bold text-[#18221B]">Customer Basket</h2>
          <span className="font-mono text-xs font-semibold text-[#5B685E] tabular-nums">
            ({cart.length})
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          {cart.length > 0 && (
            <button
              type="button"
              onClick={() => setConfirmClearCartOpen(true)}
              className="text-xs font-semibold text-[#5B685E] transition-colors hover:text-red-700"
            >
              Clear
            </button>
          )}
          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close basket"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E2E6DC] bg-white text-[#5B685E] hover:text-[#18221B]"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Unified Scrollable Basket Items + Checkout Options */}
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {/* Cart Items List */}
        <div className="px-4 py-4 sm:px-5">
          {cart.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-6 text-center">
              <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-[#F1F3EE] text-[#5B685E]">
                <ShoppingBasket className="h-5 w-5" />
              </div>
              <p className="font-display text-base font-semibold text-[#18221B]">
                Your basket is empty
              </p>
              <p className="mt-1 max-w-[230px] text-xs leading-relaxed text-[#5B685E]">
                Tap any item on the left to add it to your basket and generate a picture receipt.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#E2E6DC]">
              {cart.map((item) => {
                const step = item.unit === 'kg' ? 0.25 : 1;
                const lineTotal = item.unitPrice * item.quantity;
                return (
                  <div key={item.cartItemId} className="py-3.5 first:pt-0 last:pb-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[#18221B]">{item.name}</p>
                        <p className="font-mono text-xs text-[#5B685E] tabular-nums">
                          {formatUnitPrice(item.unitPrice, item.unit)}
                        </p>
                      </div>
                      <p className="font-mono text-sm font-bold text-[#18221B] tabular-nums">
                        {formatPeso(lineTotal)}
                      </p>
                    </div>

                    <div className="mt-2.5 flex items-center justify-between">
                      <div className="inline-flex items-center rounded-lg border border-[#DCE2D7] bg-[#F8F9F6]">
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.cartItemId, -step)}
                          aria-label={`Decrease ${item.name}`}
                          className="flex h-8 w-8 items-center justify-center text-[#18221B] transition-colors hover:bg-[#EFF2EC]"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const catalogItem = catalog.find((p) => p.id === item.produceId);
                            if (catalogItem) {
                              setWeightModalState({
                                item: catalogItem,
                                initialUnit: item.unit,
                                initialQuantity: item.quantity,
                                editingCartItemId: item.cartItemId,
                              });
                            }
                          }}
                          title="Tap to edit exact weight"
                          className="min-w-[72px] px-2.5 py-1 text-center font-mono text-xs font-semibold text-[#18221B] tabular-nums transition-colors hover:bg-[#EFF2EC]"
                        >
                          {formatQuantityLabel(item.quantity, item.unit)}
                        </button>
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.cartItemId, step)}
                          aria-label={`Increase ${item.name}`}
                          className="flex h-8 w-8 items-center justify-center text-[#18221B] transition-colors hover:bg-[#EFF2EC]"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => removeCartItem(item.cartItemId)}
                        aria-label={`Remove ${item.name}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-[#5B685E] transition-colors hover:bg-red-50 hover:text-red-700"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Scrollable Checkout Options */}
        <div className="space-y-3.5 border-t border-[#E2E6DC] bg-[#F8F9F6] px-4 py-4 sm:px-5">
          {/* Customer Tier: Retail vs Wholesale */}
        <div>
          <p className="mb-1 text-[11px] font-semibold text-[#5B685E]">Customer Price Tier</p>
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#EAEEDE] p-1">
            {(['retail', 'wholesale'] as CustomerType[]).map((tier) => {
              const active = customerType === tier;
              return (
                <button
                  key={tier}
                  type="button"
                  onClick={() => handleSwitchCustomerType(tier)}
                  className={`min-h-[38px] rounded-lg px-2 text-xs font-semibold whitespace-nowrap transition-colors sm:min-h-[34px] ${
                    active
                      ? tier === 'wholesale'
                        ? 'bg-white text-[#1F5E3B] shadow-xs'
                        : 'bg-white text-[#18221B] shadow-xs'
                      : 'text-[#5B685E] hover:text-[#18221B]'
                  }`}
                >
                  {getCustomerTypeLabel(tier)}
                </button>
              );
            })}
          </div>
        </div>

        {/* Customer Name & Discount */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-[#5B685E]">
              Customer Name
            </label>
            <input
              type="text"
              list="customer-balance-suggestions"
              value={customerName}
              onChange={(e) => {
                const nextVal = e.target.value;
                setCustomerName(nextVal);
                const normalized = nextVal.trim().toLowerCase();
                const hasMatch =
                  Boolean(normalized) &&
                  customersWithBalances.some(
                    (c) => c.displayName.toLowerCase() === normalized
                  );
                setIncludeExistingBalance(hasMatch);
              }}
              placeholder="e.g. Maria Santos"
              className="w-full rounded-lg border border-[#DCE2D7] bg-white px-2.5 py-2 text-base text-[#18221B] placeholder:text-[#5B685E]/60 focus:border-[#1F5E3B] focus:outline-none sm:text-xs"
            />
            {customersWithBalances.length > 0 && (
              <datalist id="customer-balance-suggestions">
                {customersWithBalances.map((c) => (
                  <option key={c.displayName} value={c.displayName}>
                    Unpaid: {formatPeso(c.totalBalance)}
                  </option>
                ))}
              </datalist>
            )}
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-[#5B685E]">
              Discount
            </label>
            <select
              value={discountRate}
              onChange={(e) => setDiscountRate(parseFloat(e.target.value))}
              className="w-full rounded-lg border border-[#DCE2D7] bg-white px-2.5 py-2 text-base font-medium text-[#18221B] focus:border-[#1F5E3B] focus:outline-none sm:text-xs"
            >
              <option value={0}>None (0%)</option>
              <option value={0.05}>Regular (5%)</option>
              <option value={0.1}>Senior / PWD (10%)</option>
            </select>
          </div>
        </div>

        {/* Quick-pick customers with recent unpaid balance */}
        {customersWithBalances.length > 0 && matchingExistingBalance === 0 && (
          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold text-[#5B685E]">
              Customers with recent balance (tap to attach):
            </p>
            <div className="flex flex-wrap gap-1.5">
              {customersWithBalances.slice(0, 6).map((c) => (
                <button
                  key={c.displayName}
                  type="button"
                  onClick={() => {
                    setCustomerName(c.displayName);
                    setIncludeExistingBalance(true);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-900 transition-colors hover:bg-amber-100"
                >
                  <span>{c.displayName}</span>
                  <span className="font-mono tabular-nums">({formatPeso(c.totalBalance)})</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Detected Previous Balance or Manual Prior Balance */}
        {matchingExistingBalance > 0 && (
          <div className="flex items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs">
            <div className="min-w-0">
              <p className="text-amber-900">
                <span className="font-medium">Recent balance: </span>
                <span className="font-mono font-bold tabular-nums">
                  {formatPeso(matchingExistingBalance)}
                </span>
              </p>
              <p className="truncate font-mono text-[10px] text-amber-800">
                {matchingUnpaidReceipts.map((r) => r.receiptNumber).join(', ')}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIncludeExistingBalance((prev) => !prev)}
              className={`shrink-0 rounded-md px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap transition-colors ${
                includeExistingBalance
                  ? 'bg-amber-800 text-white'
                  : 'border border-amber-300 bg-white text-amber-900 hover:bg-amber-100'
              }`}
            >
              {includeExistingBalance ? 'Added to Receipt' : 'Add to Receipt'}
            </button>
          </div>
        )}

        {cart.length > 0 && (
          <div className="flex items-center justify-between text-xs">
            <button
              type="button"
              onClick={() => {
                setShowManualPrevBalance((prev) => !prev);
                if (showManualPrevBalance) setManualPrevBalanceStr('');
              }}
              className="font-semibold text-[#5B685E] hover:text-[#1F5E3B]"
            >
              {showManualPrevBalance ? 'Remove manual prior balance' : '+ Add prior balance'}
            </button>

            {showManualPrevBalance && (
              <div className="relative w-28">
                <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 font-mono text-xs text-[#5B685E]">
                  ₱
                </span>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={manualPrevBalanceStr}
                  onChange={(e) => setManualPrevBalanceStr(e.target.value)}
                  placeholder="0"
                  aria-label="Manual previous balance"
                  className="w-full rounded-lg border border-[#DCE2D7] bg-white py-1 pr-2.5 pl-6 text-right font-mono text-base font-semibold text-[#18221B] tabular-nums focus:border-[#1F5E3B] focus:outline-none sm:text-xs"
                />
              </div>
            )}
          </div>
        )}

        {/* Payment Method & Terms */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <div>
            <p className="mb-1 text-[11px] font-semibold text-[#5B685E]">Payment Method</p>
            <div className="grid grid-cols-3 gap-1 rounded-xl bg-[#EAEEDE] p-1">
              {(['Cash', 'GCash', 'Maya'] as PaymentMethod[]).map((method) => (
                <button
                  key={method}
                  type="button"
                  onClick={() => setPaymentMethod(method)}
                  className={`min-h-[34px] rounded-lg text-[11px] font-semibold transition-colors ${
                    paymentMethod === method
                      ? 'bg-white text-[#18221B] shadow-xs'
                      : 'text-[#5B685E] hover:text-[#18221B]'
                  }`}
                >
                  {method}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-1 text-[11px] font-semibold text-[#5B685E]">Payment Terms</p>
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#EAEEDE] p-1">
              <button
                type="button"
                onClick={() => setPaymentMode('full')}
                className={`min-h-[34px] rounded-lg px-2 text-[11px] font-semibold whitespace-nowrap transition-colors ${
                  paymentMode === 'full'
                    ? 'bg-white text-[#18221B] shadow-xs'
                    : 'text-[#5B685E] hover:text-[#18221B]'
                }`}
              >
                Full Pay
              </button>
              <button
                type="button"
                onClick={() => {
                  setPaymentMode('balance');
                  setPartialPaidStr('0');
                }}
                className={`min-h-[34px] rounded-lg px-2 text-[11px] font-semibold whitespace-nowrap transition-colors ${
                  paymentMode === 'balance'
                    ? 'bg-white text-amber-800 shadow-xs'
                    : 'text-[#5B685E] hover:text-[#18221B]'
                }`}
              >
                With Balance
              </button>
            </div>
          </div>
        </div>

        {/* Full Payment Cash Tendered & Change */}
        {paymentMode === 'full' && paymentMethod === 'Cash' && cart.length > 0 && (
          <div className="space-y-2 rounded-xl border border-[#E2E6DC] bg-white p-3">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-semibold text-[#5B685E]">Cash Tendered</label>
              <div className="relative w-32">
                <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 font-mono text-xs text-[#5B685E]">
                  ₱
                </span>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={cashTenderedStr}
                  onChange={(e) => setCashTenderedStr(e.target.value)}
                  placeholder={totalWithBalance.toFixed(0)}
                  className="w-full rounded-lg border border-[#DCE2D7] bg-[#F8F9F6] py-1.5 pr-2.5 pl-6 text-right font-mono text-base font-semibold text-[#18221B] tabular-nums focus:border-[#1F5E3B] focus:bg-white focus:outline-none sm:text-xs"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setCashTenderedStr('')}
                className="rounded-md border border-[#DCE2D7] bg-[#F8F9F6] px-2 py-1 text-[11px] font-semibold text-[#18221B] hover:bg-[#EFF2EC]"
              >
                Exact
              </button>
              {[100, 200, 500, 1000].map((bill) => (
                <button
                  key={bill}
                  type="button"
                  onClick={() => setCashTenderedStr(String(bill))}
                  className="rounded-md border border-[#DCE2D7] bg-[#F8F9F6] px-2 py-1 font-mono text-[11px] font-semibold text-[#18221B] tabular-nums hover:bg-[#EFF2EC]"
                >
                  ₱{bill}
                </button>
              ))}
            </div>

            <div className="flex items-center justify-between border-t border-[#E2E6DC] pt-2 text-xs">
              <span className="font-medium text-[#5B685E]">Change</span>
              {isInsufficientCash ? (
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-red-700">Insufficient cash</span>
                  <button
                    type="button"
                    onClick={() => {
                      setPaymentMode('balance');
                      setPartialPaidStr(cashTenderedStr || '0');
                    }}
                    className="font-semibold text-amber-800 underline"
                  >
                    Mark as balance
                  </button>
                </div>
              ) : (
                <span className="font-mono text-sm font-bold text-[#1F5E3B] tabular-nums">
                  {formatPeso(changeAmount)}
                </span>
              )}
            </div>
          </div>
        )}

        {/* Partial Payment / Customer Balance Box */}
        {paymentMode === 'balance' && cart.length > 0 && (
          <div className="space-y-2 rounded-xl border border-amber-200 bg-white p-3">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-semibold text-[#5B685E]">Amount Paid Now</label>
              <div className="relative w-32">
                <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 font-mono text-xs text-[#5B685E]">
                  ₱
                </span>
                <input
                  type="number"
                  min="0"
                  max={totalWithBalance}
                  step="any"
                  value={partialPaidStr}
                  onFocus={(e) => e.target.select()}
                  onChange={(e) => setPartialPaidStr(e.target.value)}
                  placeholder="0"
                  className="w-full rounded-lg border border-[#DCE2D7] bg-[#F8F9F6] py-1.5 pr-2.5 pl-6 text-right font-mono text-base font-semibold text-[#18221B] tabular-nums focus:border-[#1F5E3B] focus:bg-white focus:outline-none sm:text-xs"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setPartialPaidStr('0')}
                className="rounded-md border border-amber-200 bg-amber-50 px-2 py-1 text-[11px] font-semibold text-amber-900 hover:bg-amber-100"
              >
                ₱0 (Pay Later)
              </button>
              <button
                type="button"
                onClick={() => setPartialPaidStr(String(Math.round((totalWithBalance / 2) * 100) / 100))}
                className="rounded-md border border-[#DCE2D7] bg-[#F8F9F6] px-2 py-1 text-[11px] font-semibold text-[#18221B] hover:bg-[#EFF2EC]"
              >
                50%
              </button>
              {[100, 200].map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setPartialPaidStr(String(Math.min(totalWithBalance, amt)))}
                  className="rounded-md border border-[#DCE2D7] bg-[#F8F9F6] px-2 py-1 font-mono text-[11px] font-semibold text-[#18221B] tabular-nums hover:bg-[#EFF2EC]"
                >
                  ₱{amt}
                </button>
              ))}
            </div>

            <div className="flex items-center justify-between border-t border-[#E2E6DC] pt-2 text-xs">
              <span className="font-semibold text-amber-900">Remaining Balance</span>
              <span className="font-mono text-sm font-bold text-amber-800 tabular-nums">
                {formatPeso(remainingBalanceDue)}
              </span>
            </div>
          </div>
        )}
        </div>
      </div>

      {/* Pinned Checkout Summary & Primary CTA Footer */}
      <div className="shrink-0 space-y-3 border-t border-[#E2E6DC] bg-[#F8F9F6] px-4 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:px-5">
        {/* Totals */}
        <div className="space-y-1 text-sm">
          {discountAmount > 0 && (
            <div className="flex items-center justify-between text-xs text-[#1F5E3B]">
              <span>Discount</span>
              <span className="font-mono font-semibold tabular-nums">-{formatPeso(discountAmount)}</span>
            </div>
          )}
          {effectivePreviousBalance > 0 && (
            <div className="flex items-center justify-between text-xs text-amber-800">
              <span>Previous Balance</span>
              <span className="font-mono font-semibold tabular-nums">
                +{formatPeso(effectivePreviousBalance)}
              </span>
            </div>
          )}
          <div className="flex items-center justify-between">
            <span className="font-display text-base font-bold text-[#18221B]">
              {effectivePreviousBalance > 0 ? 'Total Due' : 'Total Amount'}
            </span>
            <span className="font-mono text-xl font-bold text-[#1F5E3B] tabular-nums">
              {formatPeso(totalWithBalance)}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setConfirmCheckoutOpen(true)}
          disabled={cart.length === 0 || isInsufficientCash}
          className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#1F5E3B] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#17472C] disabled:cursor-not-allowed disabled:bg-[#B8C4BA]"
        >
          <ReceiptText className="h-4 w-4" />
          <span>Complete &amp; Generate Receipt</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8F9F6] text-[#18221B]">
      {/* 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-[#E2E6DC] bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-3.5 py-2.5 sm:gap-8 sm:px-6 sm:py-3.5 lg:px-8">
          {/* Zone 1: Single-element brand wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('kiosk')}
            className="min-w-0 max-w-[205px] truncate font-display text-lg font-bold tracking-tight whitespace-nowrap text-[#18221B] sm:max-w-none sm:shrink-0 sm:text-xl"
          >
            {storeSettings.storeName}
          </button>

          {/* Zone 2: Clean single-line text navigation links */}
          <nav className="hidden items-center gap-6 md:flex">
            {[
              {id: 'kiosk', label: 'Kiosk'},
              {id: 'resibo', label: 'Receipts'},
              {id: 'pamamahala', label: 'Manage'},
            ].map((nav) => {
              const active = activeTab === nav.id;
              return (
                <button
                  key={nav.id}
                  type="button"
                  onClick={() => setActiveTab(nav.id as AppTab)}
                  className={`border-b-2 py-1 text-sm font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'border-[#1F5E3B] text-[#18221B]'
                      : 'border-transparent text-[#5B685E] hover:text-[#18221B]'
                  }`}
                >
                  {nav.label}
                </button>
              );
            })}
          </nav>

          {/* Mobile Basket Trigger */}
          <div className="flex items-center shrink-0 lg:hidden">
            <button
              type="button"
              onClick={() => {
                if (activeTab !== 'kiosk') {
                  setActiveTab('kiosk');
                } else {
                  setMobileCartOpen(true);
                }
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#1F5E3B] px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 text-white transition-colors hover:bg-[#17472C] sm:gap-2 sm:px-4"
            >
              <ShoppingBasket className="h-4 w-4" />
              <span>Basket ({cart.length})</span>
            </button>
          </div>
        </div>

        {/* Mobile Nav Strip */}
        <div className="no-scrollbar flex items-center gap-6 overflow-x-auto border-t border-[#E2E6DC] px-4 md:hidden">
          {[
            {id: 'kiosk', label: 'Kiosk'},
            {id: 'resibo', label: 'Receipts'},
            {id: 'pamamahala', label: 'Manage'},
          ].map((nav) => {
            const active = activeTab === nav.id;
            return (
              <button
                key={nav.id}
                type="button"
                onClick={() => setActiveTab(nav.id as AppTab)}
                className={`min-h-[40px] border-b-2 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'border-[#1F5E3B] text-[#1F5E3B]'
                    : 'border-transparent text-[#5B685E]'
                }`}
              >
                {nav.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Content */}
      {activeTab === 'kiosk' && !hasSelectedTier && (
        <CustomerTypeSelectorView
          storeAddress={storeSettings.storeAddress}
          retailItemCount={retailItemCount}
          wholesaleItemCount={wholesaleItemCount}
          onSelect={handleSelectInitialTier}
        />
      )}

      {activeTab === 'kiosk' && hasSelectedTier && (
        <main className="mx-auto grid max-w-[1440px] grid-cols-1 lg:grid-cols-[1fr_390px] xl:grid-cols-[1fr_410px]">
          {/* Left: Produce Catalog */}
          <div className="px-3 py-5 sm:px-6 sm:py-6 lg:px-8 lg:py-8">
            {/* Compact Kiosk Intro & Filter Toolbar */}
            <div className="mb-4 flex flex-col gap-4 border-b border-[#E2E6DC] pb-4 sm:mb-6 sm:pb-6">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                <div>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-medium text-[#5B685E]">
                    <span>{storeSettings.storeAddress}</span>
                    <span aria-hidden="true">·</span>
                    <button
                      type="button"
                      onClick={() => setActiveTab('pamamahala')}
                      className={`inline-flex items-center gap-1 font-semibold transition-colors hover:underline ${
                        syncState === 'synced'
                          ? 'text-[#1F5E3B]'
                          : syncState === 'pending_offline'
                            ? 'text-amber-800'
                            : 'text-[#5B685E]'
                      }`}
                    >
                      {syncState === 'pending_offline' ? (
                        <CloudOff className="h-3.5 w-3.5" />
                      ) : (
                        <Cloud className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {syncState === 'synced'
                          ? 'Cloud Synced'
                          : syncState === 'pending_offline'
                            ? 'Offline Queue'
                            : syncState === 'connecting'
                              ? 'Syncing...'
                              : 'Cloud Sync'}
                      </span>
                    </button>
                  </div>
                  <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-balance text-[#18221B] sm:text-3xl">
                    Fresh Produce &amp; Groceries
                  </h1>
                </div>

                {/* Search Input & Install CTA */}
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <PWAInstallButton variant="toolbar" />
                  <div className="relative w-full sm:w-72">
                    <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#5B685E]" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search (e.g. Kamatis, White Egg, Palm Oil)..."
                      className="min-h-[42px] w-full rounded-xl border border-[#DCE2D7] bg-white py-2 pr-9 pl-10 text-base text-[#18221B] placeholder:text-[#5B685E]/70 focus:border-[#1F5E3B] focus:outline-none sm:text-sm"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        aria-label="Clear search"
                        className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-[#5B685E] hover:text-[#18221B]"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Category Filter Tabs & Customer Price Tier */}
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div className="no-scrollbar flex w-full flex-nowrap items-center gap-1.5 overflow-x-auto rounded-xl bg-[#EAEEDE] p-1 sm:w-auto sm:flex-wrap sm:overflow-visible">
                  {CATEGORIES.map((category) => {
                    const isActive = selectedCategory === category;
                    return (
                      <button
                        key={category}
                        type="button"
                        onClick={() => setSelectedCategory(category)}
                        className={`min-h-[38px] rounded-lg px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                          isActive
                            ? 'bg-white text-[#18221B] shadow-xs'
                            : 'text-[#5B685E] hover:text-[#18221B]'
                        }`}
                      >
                        {getCategoryLabel(category)}
                      </button>
                    );
                  })}
                </div>

                {/* Retail vs Wholesale Toggle */}
                <div className="flex w-full flex-wrap items-center justify-between gap-2 sm:w-auto sm:justify-start">
                  <div className="flex items-center gap-2">
                    <span className="hidden text-xs font-semibold text-[#5B685E] whitespace-nowrap sm:inline">
                      Customer Type
                    </span>
                    <div className="flex items-center gap-1 rounded-xl bg-[#EAEEDE] p-1">
                      {(['retail', 'wholesale'] as CustomerType[]).map((tier) => {
                        const active = customerType === tier;
                        return (
                          <button
                            key={tier}
                            type="button"
                            onClick={() => handleSwitchCustomerType(tier)}
                            className={`min-h-[38px] rounded-lg px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors sm:min-h-[36px] ${
                              active
                                ? tier === 'wholesale'
                                  ? 'bg-[#1F5E3B] text-white shadow-xs'
                                  : 'bg-white text-[#18221B] shadow-xs'
                                : 'text-[#5B685E] hover:text-[#18221B]'
                            }`}
                          >
                            {getCustomerTypeLabel(tier)}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setHasSelectedTier(false)}
                    className="min-h-[38px] text-xs font-semibold text-[#1F5E3B] hover:underline whitespace-nowrap"
                  >
                    Switch screen
                  </button>
                </div>
              </div>
            </div>

            {/* Product Grid */}
            {filteredProduce.length === 0 ? (
              <div className="rounded-2xl border border-[#E2E6DC] bg-white px-6 py-16 text-center">
                <p className="font-display text-lg font-semibold text-[#18221B]">
                  No items found
                </p>
                <p className="mt-1 text-sm text-[#5B685E]">
                  Try searching for another name or select &ldquo;All&rdquo;.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-3">
                {filteredProduce.map((item) => {
                  const availableUnits = getAvailableUnits(item, customerType);
                  const activeUnit = getActiveUnitForItem(item);
                  const activePrice = getPriceForUnit(item, activeUnit, customerType) ?? 0;
                  const retailReferencePrice = getRetailPriceForUnit(item, activeUnit);
                  const showRetailStrikethrough =
                    customerType === 'wholesale' &&
                    retailReferencePrice !== null &&
                    activePrice < retailReferencePrice;
                  const quickQty = 1;
                  const matchingCartItems = cart.filter((c) => c.produceId === item.id);
                  const cartSummary = matchingCartItems
                    .map((c) => formatQuantityLabel(c.quantity, c.unit))
                    .join(' + ');

                  return (
                    <article
                      key={item.id}
                      className={`group flex flex-col overflow-hidden rounded-2xl border border-[#E2E6DC] bg-white transition-all duration-200 ${
                        item.inStock
                          ? 'hover:-translate-y-0.5 hover:border-[#C5D0C1] hover:shadow-md'
                          : 'opacity-70'
                      }`}
                    >
                      {/* Top 4:3 Imagery */}
                      <button
                        type="button"
                        disabled={!item.inStock}
                        onClick={() => setWeightModalState({item, initialUnit: activeUnit})}
                        className="relative aspect-[4/3] w-full overflow-hidden text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E3B]"
                      >
                        <ProduceArtwork
                          name={item.name}
                          imageUrl={item.imageUrl}
                          artworkId={item.artworkId}
                          className="h-full w-full"
                        />
                        {cartSummary && item.inStock && (
                          <span className="absolute top-2 right-2 max-w-[85%] truncate rounded-md bg-[#1F5E3B] px-1.5 py-0.5 font-mono text-[10px] font-bold text-white shadow-xs tabular-nums sm:hidden">
                            {cartSummary}
                          </span>
                        )}
                        {!item.inStock && (
                          <div className="absolute inset-0 flex items-center justify-center bg-[#18221B]/55">
                            <span className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-[#18221B] sm:px-3 sm:py-1.5 sm:text-xs">
                              Out of Stock
                            </span>
                          </div>
                        )}
                      </button>

                      {/* Card Body */}
                      <div className="flex flex-1 flex-col justify-between p-2.5 sm:p-4">
                        <button
                          type="button"
                          disabled={!item.inStock}
                          onClick={() => setWeightModalState({item, initialUnit: activeUnit})}
                          className="w-full text-left focus-visible:outline-none disabled:cursor-default"
                        >
                          <p className="hidden text-xs text-[#5B685E] sm:block">
                            {getCategoryLabel(item.category)} · {item.origin}
                            {customerType === 'wholesale' ? ' · Wholesale' : ''}
                          </p>
                          <div className="flex items-baseline justify-between gap-2 sm:mt-1">
                            <h2 className="line-clamp-2 font-display text-sm leading-tight font-bold text-[#18221B] sm:text-lg sm:leading-snug">
                              {item.name}
                            </h2>
                            {cartSummary && (
                              <span className="hidden font-mono text-xs font-semibold text-[#1F5E3B] tabular-nums sm:inline">
                                {cartSummary} in basket
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 truncate text-[11px] text-[#5B685E] sm:mt-0 sm:text-xs">
                            {item.englishName}
                          </p>
                        </button>

                        <div className="mt-2.5 space-y-2 border-t border-[#E2E6DC] pt-2 sm:mt-4 sm:space-y-3 sm:pt-3">
                          {/* Unit Switcher: shown inline on tablet/desktop; on phone tap card to pick unit/weight */}
                          {availableUnits.length > 1 && (
                            <div className="hidden flex-wrap gap-1 rounded-lg bg-[#EAEEDE] p-1 sm:flex">
                              {availableUnits.map((unit) => {
                                const unitPrice = getPriceForUnit(item, unit, customerType) ?? 0;
                                const isActive = activeUnit === unit;
                                return (
                                  <button
                                    key={unit}
                                    type="button"
                                    disabled={!item.inStock}
                                    onClick={() =>
                                      setSelectedUnits((prev) => ({...prev, [item.id]: unit}))
                                    }
                                    className={`min-h-[30px] flex-1 rounded-md px-2 py-1 text-[11px] font-semibold whitespace-nowrap transition-colors ${
                                      isActive
                                        ? 'bg-white text-[#18221B] shadow-xs'
                                        : 'text-[#5B685E] hover:text-[#18221B]'
                                    }`}
                                  >
                                    {getUnitLabel(unit)} ·{' '}
                                    <span className="font-mono tabular-nums">{formatPeso(unitPrice)}</span>
                                  </button>
                                );
                              })}
                            </div>
                          )}

                          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
                            <div className="min-w-0">
                              <p
                                className={`truncate font-mono text-xs font-bold leading-tight tabular-nums sm:text-sm ${
                                  customerType === 'wholesale' ? 'text-[#1F5E3B]' : 'text-[#18221B]'
                                }`}
                              >
                                {formatUnitPrice(activePrice, activeUnit)}
                              </p>
                              {showRetailStrikethrough && (
                                <p className="font-mono text-[10px] text-[#5B685E] line-through tabular-nums sm:text-[11px]">
                                  Retail {formatPeso(retailReferencePrice)}
                                </p>
                              )}
                            </div>

                            {/* Phone actions: compact Scale icon + flex-1 quick add */}
                            <div className="flex items-center gap-1.5 sm:hidden">
                              <button
                                type="button"
                                disabled={!item.inStock}
                                onClick={() => setWeightModalState({item, initialUnit: activeUnit})}
                                aria-label={`Select exact weight or unit for ${item.name}`}
                                className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-xl border border-[#DCE2D7] bg-[#F8F9F6] text-[#5B685E] transition-colors hover:bg-[#EFF2EC] disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                <Scale className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                disabled={!item.inStock}
                                onClick={() => addToCart(item, activeUnit, quickQty)}
                                aria-label={`Add ${getQuickAddLabel(activeUnit)} of ${item.name}`}
                                className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1 rounded-xl bg-[#1F5E3B] px-2 py-1.5 text-xs font-semibold whitespace-nowrap text-white transition-colors hover:bg-[#17472C] disabled:cursor-not-allowed disabled:bg-[#B8C4BA]"
                              >
                                <Plus className="h-3.5 w-3.5 shrink-0" />
                                <span className="truncate">{getQuickAddLabel(activeUnit)}</span>
                              </button>
                            </div>

                            {/* Tablet / Desktop actions */}
                            <div className="hidden shrink-0 items-center gap-1.5 sm:flex">
                              <button
                                type="button"
                                disabled={!item.inStock}
                                onClick={() => setWeightModalState({item, initialUnit: activeUnit})}
                                title="Select exact weight or quantity"
                                className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-[#DCE2D7] bg-[#F8F9F6] px-2.5 py-2 text-xs font-semibold text-[#18221B] transition-colors hover:bg-[#EFF2EC] disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                <Scale className="h-3.5 w-3.5 text-[#5B685E]" />
                                <span>{activeUnit === 'kg' ? 'Weight' : 'Qty'}</span>
                              </button>

                              <button
                                type="button"
                                disabled={!item.inStock}
                                onClick={() => addToCart(item, activeUnit, quickQty)}
                                className="inline-flex min-h-[40px] items-center gap-1 rounded-xl bg-[#1F5E3B] px-3 py-2 text-xs font-semibold whitespace-nowrap text-white transition-colors hover:bg-[#17472C] disabled:cursor-not-allowed disabled:bg-[#B8C4BA]"
                              >
                                <Plus className="h-3.5 w-3.5" />
                                <span>{getQuickAddLabel(activeUnit)}</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right: Desktop Sticky Checkout Panel */}
          <aside className="hidden border-l border-[#E2E6DC] bg-white lg:sticky lg:top-[69px] lg:flex lg:h-[calc(100dvh-69px)] lg:flex-col lg:overflow-hidden">
            {renderCartContent()}
          </aside>
        </main>
      )}

      {activeTab === 'resibo' && (
        <ReceiptHistoryView
          receipts={receiptHistory}
          onOpenReceipt={(receipt) => {
            setIsCompletedCheckout(false);
            setActiveReceipt(receipt);
          }}
          onPayBalance={handlePayBalance}
          onAttachRecentBalance={handleAttachRecentBalance}
          onClearHistory={() => {
            const current = receiptHistory;
            setReceiptHistory([]);
            if (cloudUid && linkedUid === cloudUid && current.length > 0) {
              runCloudTask(syncClearReceipts(cloudUid, current));
            }
          }}
        />
      )}

      {activeTab === 'pamamahala' && (
        <InventoryManagerView
          catalog={catalog}
          receipts={receiptHistory}
          storeSettings={storeSettings}
          cloudSync={{
            user: cloudUser,
            authReady,
            syncState,
            lastSyncedAt,
            errorMessage: cloudError,
            onSignIn: handleGoogleSignIn,
            onSignOut: handleGoogleSignOut,
            onSyncNow: handleSyncNow,
            isSigningIn,
            isCatalogAdmin,
          }}
          onUpdateItem={(id, patch) => {
            if (!isCatalogAdmin) return;
            const targetItem = catalog.find((item) => item.id === id);
            const updatedItem = targetItem ? {...targetItem, ...patch} : null;
            setCatalog((prev) =>
              prev.map((item) => (item.id === id ? {...item, ...patch} : item))
            );
            setCart((prev) =>
              prev.flatMap((c) => {
                if (c.produceId !== id) return [c];
                const nextPrice = updatedItem
                  ? getPriceForUnit(updatedItem, c.unit, customerType)
                  : null;
                if (typeof nextPrice === 'number' && nextPrice > 0) {
                  return [
                    {
                      ...c,
                      name: patch.name ?? c.name,
                      unitPrice: nextPrice,
                    },
                  ];
                }
                return [];
              })
            );
            if (cloudUid && linkedUid === cloudUid && updatedItem) {
              runCloudTask(syncUpdateSharedCatalogItem(cloudUid, updatedItem));
            }
          }}
          onAddItem={(item) => {
            if (!isCatalogAdmin) return;
            setCatalog((prev) => [item, ...prev]);
            if (cloudUid && linkedUid === cloudUid) {
              runCloudTask(syncCreateSharedCatalogItem(cloudUid, item));
            }
          }}
          onDeleteItem={(id) => {
            if (!isCatalogAdmin) return;
            setCatalog((prev) => prev.filter((item) => item.id !== id));
            setCart((prev) => prev.filter((c) => c.produceId !== id));
            if (cloudUid && linkedUid === cloudUid) {
              runCloudTask(syncDeleteSharedCatalogItem(id));
            }
          }}
          onUpdateStore={(patch) => {
            const nextSettings = {...storeSettings, ...patch};
            setStoreSettings(nextSettings);
            if (cloudUid && linkedUid === cloudUid) {
              runCloudTask(syncSaveStoreSettings(cloudUid, nextSettings));
            }
          }}
          onResetCatalog={() => {
            if (!isCatalogAdmin) return;
            const prevCatalog = catalog;
            setCatalog(INITIAL_PRODUCE_CATALOG);
            if (cloudUid && linkedUid === cloudUid) {
              runCloudTask(
                syncPublishSharedCatalog(cloudUid, INITIAL_PRODUCE_CATALOG, prevCatalog)
              );
            }
          }}
          onRestoreBackup={(payload: BackupDataPayload) => {
            try {
              localStorage.setItem(STORAGE_KEYS.seededCategoriesV2, 'true');
            } catch {
              // Ignore storage access errors
            }
            const prevCatalog = catalog;
            const prevReceipts = receiptHistory;
            const restoredCatalog = isCatalogAdmin
              ? normalizeCatalogItems(payload.data.catalog, false)
              : prevCatalog;
            const restoredReceipts = normalizeReceiptsList(payload.data.receipts);
            const maxReceiptSeq = restoredReceipts.reduce((max, r) => {
              const match = r.receiptNumber.match(/(\d+)$/);
              const num = match ? Number.parseInt(match[1], 10) : 0;
              return Number.isFinite(num) && num > max ? num : max;
            }, 0);
            const restoredSettings: StoreSettings = {
              ...payload.data.storeSettings,
              nextReceiptSeq: Math.max(
                payload.data.storeSettings.nextReceiptSeq,
                maxReceiptSeq + 1
              ),
            };
            if (isCatalogAdmin) {
              setCatalog(restoredCatalog);
            }
            setReceiptHistory(restoredReceipts);
            setStoreSettings(restoredSettings);
            setCart([]);
            setSelectedUnits({});
            setActiveReceipt(null);
            setIsCompletedCheckout(false);

            if (cloudUid && linkedUid === cloudUid) {
              runCloudTask(
                syncReplaceWorkspaceFromBackup(
                  cloudUid,
                  isCatalogAdmin,
                  prevCatalog,
                  prevReceipts,
                  restoredCatalog,
                  restoredReceipts,
                  restoredSettings
                )
              );
            }
          }}
        />
      )}

      {/* Mobile Slide-Over Cart Drawer */}
      {mobileCartOpen && (
        <div
          className="fixed inset-0 z-40 flex justify-end bg-[#18221B]/50 backdrop-blur-[2px] lg:hidden"
          role="dialog"
          aria-modal="true"
        >
          <div className="relative flex h-[100dvh] max-h-[100dvh] min-h-0 w-full max-w-full flex-col overflow-hidden bg-white shadow-2xl sm:max-w-md">
            {renderCartContent(() => setMobileCartOpen(false))}
          </div>
        </div>
      )}

      {/* Weight / Quantity Modal */}
      <WeightQuantityModal
        item={weightModalState?.item ?? null}
        customerType={customerType}
        initialUnit={weightModalState?.initialUnit}
        initialQuantity={weightModalState?.initialQuantity}
        editingCartItemId={weightModalState?.editingCartItemId}
        onClose={() => setWeightModalState(null)}
        onConfirmAdd={addToCart}
      />

      {/* Picture Receipt Modal */}
      <ReceiptPictureModal
        receipt={activeReceipt}
        recentUnpaidReceipts={
          activeReceipt ? getRecentUnpaidForLatestReceipt(activeReceipt, receiptHistory) : []
        }
        onClose={handleCloseReceiptModal}
        onNewOrder={isCompletedCheckout ? handleFinishNewOrder : undefined}
        onAttachRecentBalance={handleAttachRecentBalance}
        onUpdateCustomerName={(receiptNumber, nextName) => {
          const cleanName = nextName || 'Walk-in Customer';
          setActiveReceipt((prev) =>
            prev && prev.receiptNumber === receiptNumber
              ? {...prev, customerName: cleanName}
              : prev
          );
          setReceiptHistory((prev) =>
            prev.map((r) =>
              r.receiptNumber === receiptNumber ? {...r, customerName: cleanName} : r
            )
          );
        }}
      />

      {/* Confirm Clear Cart / New Order */}
      <ConfirmDialog
        open={confirmClearCartOpen}
        title="Clear Basket?"
        description="This will remove all items currently in the customer's basket."
        confirmLabel="Yes, Clear"
        cancelLabel="No"
        tone="danger"
        details={[
          {label: 'Items', value: String(cart.length)},
          {label: 'Total Amount', value: formatPeso(totalWithBalance)},
        ]}
        onCancel={() => setConfirmClearCartOpen(false)}
        onConfirm={() => {
          clearCurrentOrder();
          setActiveTab('kiosk');
          setSelectedCategory('Lahat');
          setConfirmClearCartOpen(false);
        }}
      />

      {/* Confirm Checkout Before Generating Receipt */}
      <ConfirmDialog
        open={confirmCheckoutOpen}
        title="Confirm Order?"
        description="Please verify that the items, quantities, and payment details are correct before generating the picture receipt."
        confirmLabel="Yes, Generate Receipt"
        cancelLabel="Back"
        tone="primary"
        details={[
          {label: 'Customer', value: customerName.trim() || 'Walk-in Customer'},
          {label: 'Price Tier', value: getCustomerTypeLabel(customerType)},
          {label: 'Items', value: String(cart.length)},
          {label: 'Paid Via', value: paymentMethod},
          ...(effectivePreviousBalance > 0
            ? [{label: 'Previous Balance', value: formatPeso(effectivePreviousBalance)}]
            : []),
          {
            label: effectivePreviousBalance > 0 ? 'Total Due' : 'Total Amount',
            value: formatPeso(totalWithBalance),
          },
          ...(remainingBalanceDue > 0
            ? [
                {label: 'Amount Paid Now', value: formatPeso(actualAmountPaid)},
                {label: 'Remaining Balance', value: formatPeso(remainingBalanceDue)},
              ]
            : paymentMethod === 'Cash'
              ? [
                  {label: 'Cash Tendered', value: formatPeso(cashTendered)},
                  {label: 'Change', value: formatPeso(changeAmount)},
                ]
              : []),
        ]}
        onCancel={() => setConfirmCheckoutOpen(false)}
        onConfirm={() => {
          setConfirmCheckoutOpen(false);
          handleCheckout();
        }}
      />

      <OfflineIndicator />
    </div>
  );
}
