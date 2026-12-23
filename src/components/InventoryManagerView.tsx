import {useEffect, useMemo, useRef, useState} from 'react';
import {
  AlertCircle,
  Check,
  Download,
  Lock,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {PricingUnit, ProduceCategory, ProduceItem, ReceiptData, StoreSettings} from '../types/kiosk';
import {
  ALL_PRICING_UNITS,
  CATEGORY_UNIT_CONFIG,
  formatPeso,
  formatUnitPrice,
  getCategoryAllUnits,
  getCategoryLabel,
  getExplicitWholesalePriceForUnit,
  getRetailPriceForUnit,
  getUnitLabel,
} from '../utils/formatters';
import {
  BackupDataPayload,
  ParsedBackupResult,
  createBackupPayload,
  downloadBackupFile,
  formatBackupTimestamp,
  loadLastBackupAt,
  parseAndValidateBackup,
  saveLastBackupAt,
} from '../utils/backup';
import {ConfirmDialog} from './ConfirmDialog';
import {PWAInstallButton} from './PWAInstallButton';
import {CloudSyncCard, CloudSyncState} from './CloudSyncCard';
import {User} from 'firebase/auth';

export interface CloudSyncUIProps {
  user: User | null;
  authReady: boolean;
  syncState: CloudSyncState;
  lastSyncedAt: string | null;
  errorMessage: string;
  onSignIn: () => void;
  onSignOut: () => void;
  onSyncNow: () => void;
  isSigningIn: boolean;
  isCatalogAdmin: boolean;
}

interface InventoryManagerViewProps {
  catalog: ProduceItem[];
  receipts: ReceiptData[];
  storeSettings: StoreSettings;
  cloudSync: CloudSyncUIProps;
  onUpdateItem: (id: string, patch: Partial<ProduceItem>) => void;
  onAddItem: (item: ProduceItem) => void;
  onDeleteItem: (id: string) => void;
  onUpdateStore: (patch: Partial<StoreSettings>) => void;
  onResetCatalog: () => void;
  onRestoreBackup: (payload: BackupDataPayload) => void;
}

const CATEGORIES: Exclude<ProduceCategory, 'Lahat'>[] = [
  'Vegetable',
  'Fruit',
  'Egg',
  'Oil',
  'Groceries',
  'Rice',
];

const CATEGORY_PLACEHOLDERS: Record<
  Exclude<ProduceCategory, 'Lahat'>,
  {name: string; description: string}
> = {
  Vegetable: {name: 'e.g. Kamatis, Pechay', description: 'e.g. Fresh Benguet'},
  Fruit: {name: 'e.g. Saging na Saba, Mangga', description: 'e.g. Sweet Ripe'},
  Egg: {name: 'e.g. White Egg, Red Egg', description: 'e.g. Farm Fresh'},
  Oil: {name: 'e.g. Palm Oil, Coconut Oil', description: 'e.g. Cooking Oil'},
  Groceries: {name: 'e.g. Toyo, Suka, Noodles', description: 'e.g. Pantry Staple'},
  Rice: {name: 'e.g. Dinorado, Sinandomeng', description: 'e.g. Premium White Rice'},
};

const UNIT_FIELD_CONFIG: {
  unit: PricingUnit;
  label: string;
  retailKey:
    | 'pricePerKg'
    | 'pricePerBandil'
    | 'pricePerTali'
    | 'pricePerPiece'
    | 'pricePerBox'
    | 'pricePerTray'
    | 'pricePerHalfTray'
    | 'pricePerBottle'
    | 'pricePerGallon'
    | 'pricePerHalfGallon'
    | 'pricePerContainer'
    | 'pricePerPack'
    | 'pricePerBal'
    | 'pricePerSack'
    | 'pricePerFiveKiloSack';
  wsKey:
    | 'wholesalePricePerKg'
    | 'wholesalePricePerBandil'
    | 'wholesalePricePerTali'
    | 'wholesalePricePerPiece'
    | 'wholesalePricePerBox'
    | 'wholesalePricePerTray'
    | 'wholesalePricePerHalfTray'
    | 'wholesalePricePerBottle'
    | 'wholesalePricePerGallon'
    | 'wholesalePricePerHalfGallon'
    | 'wholesalePricePerContainer'
    | 'wholesalePricePerPack'
    | 'wholesalePricePerBal'
    | 'wholesalePricePerSack'
    | 'wholesalePricePerFiveKiloSack';
}[] = [
  {unit: 'kg', label: 'Per Kilo', retailKey: 'pricePerKg', wsKey: 'wholesalePricePerKg'},
  {unit: 'bandil', label: 'Per Bandil', retailKey: 'pricePerBandil', wsKey: 'wholesalePricePerBandil'},
  {unit: 'tali', label: 'Per Tali', retailKey: 'pricePerTali', wsKey: 'wholesalePricePerTali'},
  {unit: 'piece', label: 'Per Piece', retailKey: 'pricePerPiece', wsKey: 'wholesalePricePerPiece'},
  {unit: 'box', label: 'Per Box', retailKey: 'pricePerBox', wsKey: 'wholesalePricePerBox'},
  {unit: 'tray', label: 'Per Tray', retailKey: 'pricePerTray', wsKey: 'wholesalePricePerTray'},
  {unit: 'half_tray', label: '½ Tray', retailKey: 'pricePerHalfTray', wsKey: 'wholesalePricePerHalfTray'},
  {unit: 'bottle', label: 'Per Bottle', retailKey: 'pricePerBottle', wsKey: 'wholesalePricePerBottle'},
  {
    unit: 'half_gallon',
    label: '½ Gallon',
    retailKey: 'pricePerHalfGallon',
    wsKey: 'wholesalePricePerHalfGallon',
  },
  {unit: 'gallon', label: 'Per Gallon', retailKey: 'pricePerGallon', wsKey: 'wholesalePricePerGallon'},
  {
    unit: 'container',
    label: 'Per Container',
    retailKey: 'pricePerContainer',
    wsKey: 'wholesalePricePerContainer',
  },
  {unit: 'pack', label: 'Per Pack', retailKey: 'pricePerPack', wsKey: 'wholesalePricePerPack'},
  {unit: 'bal', label: 'Per Bal', retailKey: 'pricePerBal', wsKey: 'wholesalePricePerBal'},
  {unit: 'sack', label: 'Per Sack', retailKey: 'pricePerSack', wsKey: 'wholesalePricePerSack'},
  {
    unit: 'five_kilo_sack',
    label: '5 kg Sack',
    retailKey: 'pricePerFiveKiloSack',
    wsKey: 'wholesalePricePerFiveKiloSack',
  },
];

type UnitPriceRecord = Record<PricingUnit, number | null>;
type UnitInputRecord = Record<PricingUnit, string>;

function createEmptyUnitInputs(): UnitInputRecord {
  return {
    kg: '',
    bandil: '',
    tali: '',
    piece: '',
    box: '',
    tray: '',
    half_tray: '',
    bottle: '',
    gallon: '',
    half_gallon: '',
    container: '',
    pack: '',
    bal: '',
    sack: '',
    five_kilo_sack: '',
  };
}

function createEmptyUnitPrices(): UnitPriceRecord {
  return {
    kg: null,
    bandil: null,
    tali: null,
    piece: null,
    box: null,
    tray: null,
    half_tray: null,
    bottle: null,
    gallon: null,
    half_gallon: null,
    container: null,
    pack: null,
    bal: null,
    sack: null,
    five_kilo_sack: null,
  };
}

function filterUnitPrices(
  prices: UnitPriceRecord,
  allowedUnits: PricingUnit[]
): UnitPriceRecord {
  const allowed = new Set(allowedUnits);
  const filtered = createEmptyUnitPrices();
  ALL_PRICING_UNITS.forEach((unit) => {
    if (allowed.has(unit)) {
      filtered[unit] = prices[unit];
    }
  });
  return filtered;
}

interface EditDraft {
  id: string;
  name: string;
  englishName: string;
  category: Exclude<ProduceCategory, 'Lahat'>;
  origin: string;
  retailPrices: UnitInputRecord;
  wholesalePrices: UnitInputRecord;
  defaultUnit: PricingUnit;
  inStock: boolean;
}

function parseOptionalPrice(raw: string): number | null {
  const num = parseFloat(raw);
  return !Number.isNaN(num) && num > 0 ? Math.round(num * 100) / 100 : null;
}

function parseUnitInputRecord(record: UnitInputRecord): UnitPriceRecord {
  return {
    kg: parseOptionalPrice(record.kg),
    bandil: parseOptionalPrice(record.bandil),
    tali: parseOptionalPrice(record.tali),
    piece: parseOptionalPrice(record.piece),
    box: parseOptionalPrice(record.box),
    tray: parseOptionalPrice(record.tray),
    half_tray: parseOptionalPrice(record.half_tray),
    bottle: parseOptionalPrice(record.bottle),
    gallon: parseOptionalPrice(record.gallon),
    half_gallon: parseOptionalPrice(record.half_gallon),
    container: parseOptionalPrice(record.container),
    pack: parseOptionalPrice(record.pack),
    bal: parseOptionalPrice(record.bal),
    sack: parseOptionalPrice(record.sack),
    five_kilo_sack: parseOptionalPrice(record.five_kilo_sack),
  };
}

function resolveDefaultUnit(
  preferred: PricingUnit,
  retailPrices: UnitPriceRecord,
  wholesalePrices: UnitPriceRecord
): PricingUnit {
  if (retailPrices[preferred] !== null || wholesalePrices[preferred] !== null) {
    return preferred;
  }
  const firstAvailable = ALL_PRICING_UNITS.find(
    (u) => retailPrices[u] !== null || wholesalePrices[u] !== null
  );
  return firstAvailable ?? 'kg';
}

function buildPricePatch(
  retail: UnitPriceRecord,
  wholesale: UnitPriceRecord
): Pick<
  ProduceItem,
  | 'pricePerKg'
  | 'pricePerBandil'
  | 'pricePerTali'
  | 'pricePerPiece'
  | 'pricePerBox'
  | 'pricePerTray'
  | 'pricePerHalfTray'
  | 'pricePerBottle'
  | 'pricePerGallon'
  | 'pricePerHalfGallon'
  | 'pricePerContainer'
  | 'pricePerPack'
  | 'pricePerBal'
  | 'pricePerSack'
  | 'pricePerFiveKiloSack'
  | 'wholesalePricePerKg'
  | 'wholesalePricePerBandil'
  | 'wholesalePricePerTali'
  | 'wholesalePricePerPiece'
  | 'wholesalePricePerBox'
  | 'wholesalePricePerTray'
  | 'wholesalePricePerHalfTray'
  | 'wholesalePricePerBottle'
  | 'wholesalePricePerGallon'
  | 'wholesalePricePerHalfGallon'
  | 'wholesalePricePerContainer'
  | 'wholesalePricePerPack'
  | 'wholesalePricePerBal'
  | 'wholesalePricePerSack'
  | 'wholesalePricePerFiveKiloSack'
> {
  return {
    pricePerKg: retail.kg,
    pricePerBandil: retail.bandil,
    pricePerTali: retail.tali,
    pricePerPiece: retail.piece,
    pricePerBox: retail.box,
    pricePerTray: retail.tray,
    pricePerHalfTray: retail.half_tray,
    pricePerBottle: retail.bottle,
    pricePerGallon: retail.gallon,
    pricePerHalfGallon: retail.half_gallon,
    pricePerContainer: retail.container,
    pricePerPack: retail.pack,
    pricePerBal: retail.bal,
    pricePerSack: retail.sack,
    pricePerFiveKiloSack: retail.five_kilo_sack,
    wholesalePricePerKg: wholesale.kg,
    wholesalePricePerBandil: wholesale.bandil,
    wholesalePricePerTali: wholesale.tali,
    wholesalePricePerPiece: wholesale.piece,
    wholesalePricePerBox: wholesale.box,
    wholesalePricePerTray: wholesale.tray,
    wholesalePricePerHalfTray: wholesale.half_tray,
    wholesalePricePerBottle: wholesale.bottle,
    wholesalePricePerGallon: wholesale.gallon,
    wholesalePricePerHalfGallon: wholesale.half_gallon,
    wholesalePricePerContainer: wholesale.container,
    wholesalePricePerPack: wholesale.pack,
    wholesalePricePerBal: wholesale.bal,
    wholesalePricePerSack: wholesale.sack,
    wholesalePricePerFiveKiloSack: wholesale.five_kilo_sack,
  };
}

export function InventoryManagerView({
  catalog,
  receipts,
  storeSettings,
  cloudSync,
  onUpdateItem,
  onAddItem,
  onDeleteItem,
  onUpdateStore,
  onResetCatalog,
  onRestoreBackup,
}: InventoryManagerViewProps) {
  const canEditCatalog = cloudSync.isCatalogAdmin;
  const [draftStore, setDraftStore] = useState<StoreSettings>(storeSettings);
  const [deleteTarget, setDeleteTarget] = useState<ProduceItem | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [confirmSaveStoreOpen, setConfirmSaveStoreOpen] = useState(false);
  const [tableCategoryFilter, setTableCategoryFilter] = useState<ProduceCategory>('Lahat');
  const [pendingRestore, setPendingRestore] = useState<ParsedBackupResult | null>(null);
  const [lastBackupAt, setLastBackupAt] = useState<string | null>(loadLastBackupAt);
  const restoreInputRef = useRef<HTMLInputElement | null>(null);

  // Edit Modal State
  const [editDraft, setEditDraft] = useState<EditDraft | null>(null);
  const [editError, setEditError] = useState('');
  const [confirmSaveEditOpen, setConfirmSaveEditOpen] = useState(false);

  // Add New Form State
  const [newName, setNewName] = useState('');
  const [newEnglish, setNewEnglish] = useState('');
  const [newCategory, setNewCategory] = useState<Exclude<ProduceCategory, 'Lahat'>>('Vegetable');
  const [newDefaultUnit, setNewDefaultUnit] = useState<PricingUnit>('kg');
  const [newRetailPrices, setNewRetailPrices] = useState<UnitInputRecord>(createEmptyUnitInputs);
  const [newWsPrices, setNewWsPrices] = useState<UnitInputRecord>(createEmptyUnitInputs);

  const [savedNotice, setSavedNotice] = useState('');
  const [errorNotice, setErrorNotice] = useState('');

  useEffect(() => {
    setDraftStore(storeSettings);
  }, [storeSettings]);

  const filteredCatalog = useMemo(() => {
    if (tableCategoryFilter === 'Lahat') return catalog;
    return catalog.filter((item) => item.category === tableCategoryFilter);
  }, [catalog, tableCategoryFilter]);

  const backupSummary = useMemo(() => {
    let unpaidTotal = 0;
    let unpaidCount = 0;
    for (const r of receipts) {
      const due = r.balanceDue ?? 0;
      if (due > 0) {
        unpaidCount += 1;
        unpaidTotal += due;
      }
    }
    return {
      itemsCount: catalog.length,
      receiptsCount: receipts.length,
      unpaidCount,
      unpaidTotal,
    };
  }, [catalog, receipts]);

  const showSuccess = (msg: string) => {
    setErrorNotice('');
    setSavedNotice(msg);
    setTimeout(() => setSavedNotice(''), 3200);
  };

  const showError = (msg: string) => {
    setSavedNotice('');
    setErrorNotice(msg);
  };

  const handleRequestSaveStore = () => {
    if (!draftStore.storeName.trim()) {
      showError('Please enter the store name before saving.');
      return;
    }
    setConfirmSaveStoreOpen(true);
  };

  const commitSaveStore = () => {
    onUpdateStore({
      storeName: draftStore.storeName.trim(),
      storeAddress: draftStore.storeAddress.trim(),
      storeContact: draftStore.storeContact.trim(),
    });
    setConfirmSaveStoreOpen(false);
    showSuccess('Store details saved.');
  };

  const handleExportBackup = () => {
    try {
      const payload = createBackupPayload(catalog, receipts, storeSettings);
      const filename = downloadBackupFile(payload);
      saveLastBackupAt(payload.exportedAt);
      setLastBackupAt(payload.exportedAt);
      showSuccess(`Backup saved as "${filename}".`);
    } catch {
      showError('Could not create the backup file. Please try again.');
    }
  };

  const handlePickRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Reset input value so picking the same file again still triggers onChange
    e.target.value = '';
    if (!file) return;

    try {
      const rawText = await file.text();
      const parsed = parseAndValidateBackup(rawText);
      setErrorNotice('');
      setPendingRestore(parsed);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to read the selected backup file.';
      showError(message);
    }
  };

  const commitRestoreBackup = () => {
    if (!pendingRestore) return;
    onRestoreBackup(pendingRestore.payload);
    setPendingRestore(null);
    showSuccess(
      canEditCatalog
        ? `Restored ${pendingRestore.itemsCount} items and ${pendingRestore.receiptsCount} receipts.`
        : `Restored ${pendingRestore.receiptsCount} receipts and store details. Shared prices stayed unchanged.`
    );
  };

  const openEditModal = (item: ProduceItem) => {
    if (!canEditCatalog) return;
    setEditError('');
    setConfirmSaveEditOpen(false);

    const retailInputs = createEmptyUnitInputs();
    const wsInputs = createEmptyUnitInputs();
    UNIT_FIELD_CONFIG.forEach(({unit}) => {
      const r = getRetailPriceForUnit(item, unit);
      const w = getExplicitWholesalePriceForUnit(item, unit);
      retailInputs[unit] = r !== null ? String(r) : '';
      wsInputs[unit] = w !== null ? String(w) : '';
    });

    setEditDraft({
      id: item.id,
      name: item.name,
      englishName: item.englishName,
      category: item.category,
      origin: item.origin,
      retailPrices: retailInputs,
      wholesalePrices: wsInputs,
      defaultUnit: item.defaultUnit,
      inStock: item.inStock,
    });
  };

  const handleRequestSaveEditModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editDraft) return;

    if (!editDraft.name.trim()) {
      setEditError('Please enter the item name.');
      return;
    }

    const retail = parseUnitInputRecord(editDraft.retailPrices);
    const wholesale = parseUnitInputRecord(editDraft.wholesalePrices);
    const hasAnyPrice = ALL_PRICING_UNITS.some(
      (u) => retail[u] !== null || wholesale[u] !== null
    );
    if (!hasAnyPrice) {
      setEditError(
        'Please enter at least one Retail or Wholesale unit price (greater than ₱0).'
      );
      return;
    }

    setEditError('');
    setConfirmSaveEditOpen(true);
  };

  const commitSaveEditModal = () => {
    if (!editDraft) return;

    const retail = parseUnitInputRecord(editDraft.retailPrices);
    const wholesale = parseUnitInputRecord(editDraft.wholesalePrices);
    const resolvedDefault = resolveDefaultUnit(editDraft.defaultUnit, retail, wholesale);

    onUpdateItem(editDraft.id, {
      name: editDraft.name.trim(),
      englishName: editDraft.englishName.trim() || 'Fresh Goods',
      category: editDraft.category,
      origin: editDraft.origin.trim() || 'Local Market',
      ...buildPricePatch(retail, wholesale),
      defaultUnit: resolvedDefault,
      inStock: editDraft.inStock,
    });

    const savedName = editDraft.name.trim();
    setConfirmSaveEditOpen(false);
    setEditDraft(null);
    setEditError('');
    showSuccess(`Saved changes to "${savedName}".`);
  };

  const handleAddProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditCatalog) return;
    const categoryCfg = CATEGORY_UNIT_CONFIG[newCategory];
    const retail = filterUnitPrices(parseUnitInputRecord(newRetailPrices), categoryCfg.retailUnits);
    const wholesale = filterUnitPrices(
      parseUnitInputRecord(newWsPrices),
      categoryCfg.wholesaleUnits
    );

    if (!newName.trim()) {
      showError('Please enter the item name first.');
      return;
    }

    const hasAnyPrice = ALL_PRICING_UNITS.some(
      (u) => retail[u] !== null || wholesale[u] !== null
    );
    if (!hasAnyPrice) {
      showError(
        categoryCfg.wholesaleUnits.length > 0
          ? 'Please enter at least one Retail or Wholesale price greater than ₱0.'
          : 'Please enter at least one Retail price greater than ₱0.'
      );
      return;
    }

    const resolvedDefault = resolveDefaultUnit(newDefaultUnit, retail, wholesale);

    const item: ProduceItem = {
      id: `custom-${Date.now()}`,
      name: newName.trim(),
      englishName: newEnglish.trim() || 'Fresh Goods',
      category: newCategory,
      ...buildPricePatch(retail, wholesale),
      defaultUnit: resolvedDefault,
      artworkId: 'generic',
      inStock: true,
      origin: 'Local Market',
    };

    onAddItem(item);
    setNewName('');
    setNewEnglish('');
    setNewRetailPrices(createEmptyUnitInputs());
    setNewWsPrices(createEmptyUnitInputs());
    setNewDefaultUnit(CATEGORY_UNIT_CONFIG[newCategory].defaultUnit);
    showSuccess(`Saved and added "${item.name}" to the kiosk.`);
  };

  const newCategoryConfig = CATEGORY_UNIT_CONFIG[newCategory];
  const newCategoryDefaultUnits = getCategoryAllUnits(newCategory);
  const editDraftRetail = editDraft ? parseUnitInputRecord(editDraft.retailPrices) : null;
  const editDraftWholesale = editDraft ? parseUnitInputRecord(editDraft.wholesalePrices) : null;
  const editCategoryConfig = editDraft ? CATEGORY_UNIT_CONFIG[editDraft.category] : null;
  const editRetailUnits =
    editDraft && editCategoryConfig
      ? Array.from(
          new Set<PricingUnit>([
            ...editCategoryConfig.retailUnits,
            ...ALL_PRICING_UNITS.filter((u) => parseOptionalPrice(editDraft.retailPrices[u]) !== null),
          ])
        )
      : [];
  const editWholesaleUnits =
    editDraft && editCategoryConfig
      ? Array.from(
          new Set<PricingUnit>([
            ...editCategoryConfig.wholesaleUnits,
            ...ALL_PRICING_UNITS.filter(
              (u) => parseOptionalPrice(editDraft.wholesalePrices[u]) !== null
            ),
          ])
        )
      : [];
  const editSelectableDefaultUnits = editDraft
    ? Array.from(
        new Set<PricingUnit>([
          ...getCategoryAllUnits(editDraft.category),
          ...editRetailUnits,
          ...editWholesaleUnits,
        ])
      )
    : [];

  return (
    <section className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:space-y-8 sm:px-6 sm:py-8 lg:px-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#18221B] sm:text-3xl">
            Inventory &amp; Store Management
          </h1>
          <p className="mt-1 text-sm text-[#5B685E]">
            Configure separate <span className="font-semibold text-[#18221B]">Retail</span> and{' '}
            <span className="font-semibold text-[#18221B]">Wholesale</span> prices per unit across
            Vegetable, Fruit, Egg, Oil, Groceries, and Rice.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <PWAInstallButton variant="settings" />
          {canEditCatalog && (
            <button
              type="button"
              onClick={() => setConfirmResetOpen(true)}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-[#DCE2D7] bg-white px-4 py-2 text-xs font-semibold text-[#5B685E] transition-colors hover:bg-[#EFF2EC] hover:text-[#18221B]"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Reset to Defaults</span>
            </button>
          )}
        </div>
      </div>

      {savedNotice && (
        <div className="flex items-center gap-2 rounded-xl border border-[#C6DFCD] bg-[#EEF6F0] px-4 py-3 text-sm font-medium text-[#1F5E3B]">
          <Check className="h-4 w-4 shrink-0" />
          <span>{savedNotice}</span>
        </div>
      )}

      {errorNotice && (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorNotice}</span>
        </div>
      )}

      {/* Automatic Cloud Sync Card */}
      <CloudSyncCard {...cloudSync} />

      {/* Store Settings Card */}
      <div className="rounded-2xl border border-[#E2E6DC] bg-white p-4 sm:p-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <h2 className="font-display text-lg font-bold text-[#18221B]">
            Store Details on Picture Receipt
          </h2>
          <button
            type="button"
            onClick={handleRequestSaveStore}
            className="inline-flex min-h-[40px] items-center gap-1.5 self-start rounded-xl bg-[#1F5E3B] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#17472C] sm:self-auto"
          >
            <Save className="h-3.5 w-3.5" />
            <span>Save Details</span>
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#5B685E]">
              Store Name
            </label>
            <input
              type="text"
              value={draftStore.storeName}
              onChange={(e) => setDraftStore((prev) => ({...prev, storeName: e.target.value}))}
              className="w-full rounded-xl border border-[#DCE2D7] bg-[#F8F9F6] px-3.5 py-2.5 text-base text-[#18221B] focus:border-[#1F5E3B] focus:bg-white focus:outline-none sm:text-sm"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#5B685E]">
              Location / Opening Hours
            </label>
            <input
              type="text"
              value={draftStore.storeAddress}
              onChange={(e) => setDraftStore((prev) => ({...prev, storeAddress: e.target.value}))}
              className="w-full rounded-xl border border-[#DCE2D7] bg-[#F8F9F6] px-3.5 py-2.5 text-base text-[#18221B] focus:border-[#1F5E3B] focus:bg-white focus:outline-none sm:text-sm"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#5B685E]">
              Phone / GCash Contact
            </label>
            <input
              type="text"
              value={draftStore.storeContact}
              onChange={(e) => setDraftStore((prev) => ({...prev, storeContact: e.target.value}))}
              className="w-full rounded-xl border border-[#DCE2D7] bg-[#F8F9F6] px-3.5 py-2.5 text-base text-[#18221B] focus:border-[#1F5E3B] focus:bg-white focus:outline-none sm:text-sm"
            />
          </div>
        </div>
      </div>

      {/* Offline Backup & Restore Card */}
      <div className="rounded-2xl border border-[#E2E6DC] bg-white p-4 sm:p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="space-y-1">
            <h2 className="font-display text-lg font-bold text-[#18221B]">Backup &amp; Restore</h2>
            <p className="text-xs text-[#5B685E]">
              Save all prices, receipts, customer balances, and store details into one offline file.
            </p>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 pt-1 text-xs text-[#5B685E] tabular-nums">
              <span>{backupSummary.itemsCount} items</span>
              <span aria-hidden="true">·</span>
              <span>{backupSummary.receiptsCount} receipts</span>
              <span aria-hidden="true">·</span>
              <span>
                {backupSummary.unpaidTotal > 0
                  ? `${formatPeso(backupSummary.unpaidTotal)} unpaid balance`
                  : 'No unpaid balances'}
              </span>
              {lastBackupAt && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Last backup: {formatBackupTimestamp(lastBackupAt)}</span>
                </>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <input
              ref={restoreInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handlePickRestoreFile}
              className="hidden"
              aria-label="Choose backup file to restore"
            />
            <button
              type="button"
              onClick={() => restoreInputRef.current?.click()}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#DCE2D7] bg-white px-4 py-2 text-xs font-semibold whitespace-nowrap text-[#18221B] transition-colors hover:bg-[#EFF2EC]"
            >
              <Upload className="h-3.5 w-3.5 shrink-0 text-[#1F5E3B]" />
              <span>Restore Backup</span>
            </button>
            <button
              type="button"
              onClick={handleExportBackup}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#1F5E3B] px-4 py-2 text-xs font-semibold whitespace-nowrap text-white transition-colors hover:bg-[#17472C]"
            >
              <Download className="h-3.5 w-3.5 shrink-0" />
              <span>Download Backup</span>
            </button>
          </div>
        </div>
      </div>

      {/* Shared catalog notice for non-admin users */}
      {!canEditCatalog && (
        <div className="flex items-start gap-3 rounded-2xl border border-[#DCE2D7] bg-[#EEF3EC] px-5 py-4 text-sm text-[#18221B]">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#1F5E3B]" />
          <div className="space-y-0.5">
            <p className="font-semibold text-[#18221B]">Shared store prices (View only)</p>
            <p className="text-xs text-[#5B685E]">
              Product prices are synced from the shared store database so everyone sees the same
              Retail and Wholesale rates. Sign in with the admin account to add, edit, or delete
              items. Your receipts, balances, and store details remain private to your account.
            </p>
          </div>
        </div>
      )}

      {/* Add New Item (Admin only) */}
      {canEditCatalog && (
        <form onSubmit={handleAddProduct} className="space-y-5 rounded-2xl border border-[#E2E6DC] bg-white p-4 sm:p-6">
          <div className="flex flex-col justify-between gap-1 sm:flex-row sm:items-center">
            <h2 className="font-display text-lg font-bold text-[#18221B]">Add New Item</h2>
            <p className="text-xs text-[#5B685E]">
              Choose a category first—only its Retail and Wholesale units will appear below.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder={`Name (${CATEGORY_PLACEHOLDERS[newCategory].name})`}
              className="rounded-xl border border-[#DCE2D7] bg-[#F8F9F6] px-3.5 py-2.5 text-base text-[#18221B] focus:border-[#1F5E3B] focus:bg-white focus:outline-none sm:text-sm"
            />
            <input
              type="text"
              value={newEnglish}
              onChange={(e) => setNewEnglish(e.target.value)}
              placeholder={`Description (${CATEGORY_PLACEHOLDERS[newCategory].description})`}
              className="rounded-xl border border-[#DCE2D7] bg-[#F8F9F6] px-3.5 py-2.5 text-base text-[#18221B] focus:border-[#1F5E3B] focus:bg-white focus:outline-none sm:text-sm"
            />
            <select
              value={newCategory}
              onChange={(e) => {
                const nextCat = e.target.value as Exclude<ProduceCategory, 'Lahat'>;
                setNewCategory(nextCat);
                setNewDefaultUnit(CATEGORY_UNIT_CONFIG[nextCat].defaultUnit);
              }}
              aria-label="Category"
              className="rounded-xl border border-[#DCE2D7] bg-[#F8F9F6] px-3.5 py-2.5 text-base font-medium text-[#18221B] focus:border-[#1F5E3B] focus:bg-white focus:outline-none sm:text-sm"
            >
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {getCategoryLabel(cat)}
                </option>
              ))}
            </select>
            <select
              value={
                newCategoryDefaultUnits.includes(newDefaultUnit)
                  ? newDefaultUnit
                  : newCategoryConfig.defaultUnit
              }
              onChange={(e) => setNewDefaultUnit(e.target.value as PricingUnit)}
              aria-label="Default unit"
              className="rounded-xl border border-[#DCE2D7] bg-[#F8F9F6] px-3.5 py-2.5 text-base font-medium text-[#18221B] focus:border-[#1F5E3B] focus:bg-white focus:outline-none sm:text-sm"
            >
              {newCategoryDefaultUnits.map((unit) => (
                <option key={unit} value={unit}>
                  Default: {getUnitLabel(unit)}
                </option>
              ))}
            </select>
          </div>

          <div
            className={`grid grid-cols-1 gap-6 border-t border-[#E2E6DC] pt-4 ${
              newCategoryConfig.wholesaleUnits.length > 0 ? 'md:grid-cols-2' : ''
            }`}
          >
            {/* Retail Price Section */}
            <div className="space-y-2.5">
              <div className="flex items-baseline justify-between border-b border-[#E2E6DC] pb-1.5">
                <h3 className="text-xs font-bold text-[#18221B]">Retail Price</h3>
                <span className="text-[11px] text-[#5B685E]">
                  {newCategoryConfig.retailUnits.map(getUnitLabel).join(', ')}
                </span>
              </div>
              <div
                className={`grid gap-2.5 ${
                  newCategoryConfig.wholesaleUnits.length === 0
                    ? 'grid-cols-1 sm:grid-cols-3'
                    : 'grid-cols-1 sm:grid-cols-2'
                }`}
              >
                {newCategoryConfig.retailUnits.map((unit) => (
                  <label key={unit} className="block space-y-1">
                    <span className="block text-[11px] font-semibold text-[#5B685E]">
                      Per {getUnitLabel(unit)}
                    </span>
                    <div className="relative">
                      <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 font-mono text-xs text-[#5B685E]">
                        ₱
                      </span>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={newRetailPrices[unit]}
                        onChange={(e) =>
                          setNewRetailPrices((prev) => ({...prev, [unit]: e.target.value}))
                        }
                        placeholder="0.00"
                        aria-label={`Retail price per ${getUnitLabel(unit)}`}
                        className="w-full rounded-lg border border-[#DCE2D7] bg-[#F8F9F6] py-2 pr-3 pl-7 text-right font-mono text-base font-semibold text-[#18221B] placeholder:font-normal placeholder:text-[#5B685E]/50 tabular-nums focus:border-[#1F5E3B] focus:bg-white focus:outline-none sm:text-sm"
                      />
                    </div>
                  </label>
                ))}
              </div>
            </div>

            {/* Wholesale Price Section */}
            {newCategoryConfig.wholesaleUnits.length > 0 && (
              <div className="space-y-2.5">
                <div className="flex items-baseline justify-between border-b border-[#E2E6DC] pb-1.5">
                  <h3 className="text-xs font-bold text-[#1F5E3B]">Wholesale Price</h3>
                  <span className="text-[11px] text-[#5B685E]">
                    {newCategoryConfig.wholesaleUnits.map(getUnitLabel).join(', ')}
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {newCategoryConfig.wholesaleUnits.map((unit) => (
                    <label key={unit} className="block space-y-1">
                      <span className="block text-[11px] font-semibold text-[#1F5E3B]">
                        Per {getUnitLabel(unit)}
                      </span>
                      <div className="relative">
                        <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 font-mono text-xs text-[#1F5E3B]">
                          ₱
                        </span>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={newWsPrices[unit]}
                          onChange={(e) =>
                            setNewWsPrices((prev) => ({...prev, [unit]: e.target.value}))
                          }
                          placeholder="0.00"
                          aria-label={`Wholesale price per ${getUnitLabel(unit)}`}
                          className="w-full rounded-lg border border-[#DCE2D7] bg-[#F8F9F6] py-2 pr-3 pl-7 text-right font-mono text-base font-semibold text-[#18221B] placeholder:font-normal placeholder:text-[#5B685E]/50 tabular-nums focus:border-[#1F5E3B] focus:bg-white focus:outline-none sm:text-sm"
                        />
                      </div>
                    </label>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-col justify-between gap-3 border-t border-[#E2E6DC] pt-4 sm:flex-row sm:items-center">
            <p className="text-xs text-[#5B685E]">
              {newCategoryConfig.wholesaleUnits.length > 0
                ? 'Leave unused units blank—only units with a price will appear on the kiosk.'
                : `Retail price only for ${getCategoryLabel(newCategory)}. Leave unused units blank.`}
            </p>
            <button
              type="submit"
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[#1F5E3B] px-5 py-2.5 text-sm font-semibold whitespace-nowrap text-white transition-colors hover:bg-[#17472C]"
            >
              <Plus className="h-4 w-4" />
              <span>Add Item</span>
            </button>
          </div>
        </form>
      )}

      {/* Read-Only / Admin Catalog Table */}
      <div className="overflow-hidden rounded-2xl border border-[#E2E6DC] bg-white">
        <div className="flex flex-col justify-between gap-3 border-b border-[#E2E6DC] bg-[#F8F9F6] px-5 py-3.5 sm:flex-row sm:items-center">
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-xs font-semibold text-[#5B685E]">
              Items Shown:{' '}
              <span className="font-mono text-[#18221B] tabular-nums">
                {filteredCatalog.length}
              </span>
              {tableCategoryFilter !== 'Lahat' && (
                <span className="font-normal"> of {catalog.length}</span>
              )}
            </p>
            <select
              value={tableCategoryFilter}
              onChange={(e) => setTableCategoryFilter(e.target.value as ProduceCategory)}
              aria-label="Filter catalog by category"
              className="rounded-lg border border-[#DCE2D7] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#18221B] focus:border-[#1F5E3B] focus:outline-none"
            >
              <option value="Lahat">All Categories</option>
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {getCategoryLabel(cat)}
                </option>
              ))}
            </select>
          </div>
          <p className="text-xs text-[#5B685E]">
            {canEditCatalog ? (
              <>
                Click <span className="font-semibold text-[#18221B]">Edit</span> to configure Retail
                &amp; Wholesale prices
              </>
            ) : (
              'Shared store prices (read-only)'
            )}
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#E2E6DC] bg-[#F8F9F6] text-xs font-semibold text-[#5B685E]">
                <th className="px-5 py-3.5">Item</th>
                <th className="px-4 py-3.5">Category</th>
                <th className="px-4 py-3.5">Retail &amp; Wholesale Unit Prices</th>
                <th className="px-4 py-3.5">Status</th>
                {canEditCatalog && <th className="px-5 py-3.5 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E6DC]">
              {filteredCatalog.length === 0 ? (
                <tr>
                  <td
                    colSpan={canEditCatalog ? 5 : 4}
                    className="px-5 py-12 text-center text-sm text-[#5B685E]"
                  >
                    {canEditCatalog
                      ? 'No items found in this category. Add an item above or click "Reset to Defaults".'
                      : 'No items found in this category.'}
                  </td>
                </tr>
              ) : (
                filteredCatalog.map((item) => {
                  const configuredUnits = ALL_PRICING_UNITS.filter(
                    (unit) =>
                      getRetailPriceForUnit(item, unit) !== null ||
                      getExplicitWholesalePriceForUnit(item, unit) !== null
                  );
                  return (
                    <tr key={item.id} className="hover:bg-[#F8F9F6]/70">
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-[#18221B]">{item.name}</p>
                        <p className="text-xs text-[#5B685E]">{item.englishName}</p>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#5B685E]">
                        {getCategoryLabel(item.category)}
                      </td>
                      <td className="px-4 py-3.5">
                        {configuredUnits.length === 0 ? (
                          <span className="text-xs text-[#5B685E]">No prices set</span>
                        ) : (
                          <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs">
                            {configuredUnits.map((unit) => {
                              const retail = getRetailPriceForUnit(item, unit);
                              const ws = getExplicitWholesalePriceForUnit(item, unit);
                              const isDef = item.defaultUnit === unit;
                              return (
                                <span key={unit} className="font-mono tabular-nums">
                                  <span
                                    className={
                                      isDef
                                        ? 'font-bold text-[#1F5E3B]'
                                        : 'font-semibold text-[#18221B]'
                                    }
                                  >
                                    {retail !== null
                                      ? formatUnitPrice(retail, unit)
                                      : `${getUnitLabel(unit)}: Wholesale only`}
                                  </span>
                                  {ws !== null && (
                                    <span className="ml-1 font-sans text-[11px] font-medium text-[#5B685E]">
                                      (WS <span className="font-mono">{formatPeso(ws)}</span>)
                                    </span>
                                  )}
                                </span>
                              );
                            })}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`text-xs font-semibold whitespace-nowrap ${
                            item.inStock ? 'text-[#1F5E3B]' : 'text-amber-800'
                          }`}
                        >
                          {item.inStock ? 'In Stock' : 'Out of Stock'}
                        </span>
                      </td>
                      {canEditCatalog && (
                        <td className="px-5 py-3.5 text-right">
                          <div className="inline-flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => openEditModal(item)}
                              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#DCE2D7] bg-white px-3 py-1.5 text-xs font-semibold whitespace-nowrap text-[#18221B] transition-colors hover:border-[#1F5E3B] hover:bg-[#EEF6F0] hover:text-[#1F5E3B]"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              <span>Edit</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => setDeleteTarget(item)}
                              aria-label={`Delete ${item.name}`}
                              title="Delete item"
                              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#DCE2D7] bg-white text-[#5B685E] transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit Item Modal (Admin only) */}
      {canEditCatalog && editDraft && editDraftRetail && editDraftWholesale && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#18221B]/50 p-2.5 backdrop-blur-[2px] sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-produce-modal-title"
        >
          <form
            onSubmit={handleRequestSaveEditModal}
            className="flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-[#DCE2D7] bg-white shadow-2xl"
          >
            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[#E2E6DC] px-4 py-3.5 sm:px-6 sm:py-4">
              <div className="min-w-0">
                <h2
                  id="edit-produce-modal-title"
                  className="font-display text-lg font-bold text-[#18221B]"
                >
                  Edit Item
                </h2>
                <p className="text-xs text-[#5B685E]">
                  Set Retail and Wholesale prices per unit; leave unused units blank.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditDraft(null)}
                aria-label="Close"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E2E6DC] bg-white text-[#5B685E] hover:bg-[#F8F9F6] hover:text-[#18221B]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-4 sm:p-6">
              {editError && (
                <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{editError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#5B685E]">
                    Item Name
                  </label>
                  <input
                    type="text"
                    value={editDraft.name}
                    onChange={(e) =>
                      setEditDraft((prev) => (prev ? {...prev, name: e.target.value} : prev))
                    }
                    className="w-full rounded-xl border border-[#DCE2D7] bg-[#F8F9F6] px-3.5 py-2.5 text-base font-semibold text-[#18221B] focus:border-[#1F5E3B] focus:bg-white focus:outline-none sm:text-sm"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#5B685E]">
                    Description
                  </label>
                  <input
                    type="text"
                    value={editDraft.englishName}
                    onChange={(e) =>
                      setEditDraft((prev) => (prev ? {...prev, englishName: e.target.value} : prev))
                    }
                    className="w-full rounded-xl border border-[#DCE2D7] bg-[#F8F9F6] px-3.5 py-2.5 text-base text-[#18221B] focus:border-[#1F5E3B] focus:bg-white focus:outline-none sm:text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#5B685E]">
                    Category
                  </label>
                  <select
                    value={editDraft.category}
                    onChange={(e) =>
                      setEditDraft((prev) =>
                        prev
                          ? {
                              ...prev,
                              category: e.target.value as Exclude<ProduceCategory, 'Lahat'>,
                            }
                          : prev
                      )
                    }
                    className="w-full rounded-xl border border-[#DCE2D7] bg-[#F8F9F6] px-3.5 py-2.5 text-base text-[#18221B] focus:border-[#1F5E3B] focus:bg-white focus:outline-none sm:text-sm"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {getCategoryLabel(cat)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#5B685E]">
                    Origin
                  </label>
                  <input
                    type="text"
                    value={editDraft.origin}
                    onChange={(e) =>
                      setEditDraft((prev) => (prev ? {...prev, origin: e.target.value} : prev))
                    }
                    className="w-full rounded-xl border border-[#DCE2D7] bg-[#F8F9F6] px-3.5 py-2.5 text-base text-[#18221B] focus:border-[#1F5E3B] focus:bg-white focus:outline-none sm:text-sm"
                  />
                </div>
              </div>

              {/* Retail & Wholesale Pricing by Category */}
              <div
                className={`grid grid-cols-1 gap-5 border-t border-b border-[#E2E6DC] py-4 ${
                  editWholesaleUnits.length > 0 ? 'sm:grid-cols-2' : ''
                }`}
              >
                <div className="space-y-2.5">
                  <p className="border-b border-[#E2E6DC] pb-1.5 text-xs font-bold text-[#18221B]">
                    Retail Price (₱)
                  </p>
                  <div className="space-y-2.5">
                    {editRetailUnits.map((unit) => (
                      <div key={unit} className="grid grid-cols-[80px_1fr] items-center gap-2 sm:grid-cols-[88px_1fr] sm:gap-2.5">
                        <span className="text-xs font-semibold text-[#5B685E]">
                          Per {getUnitLabel(unit)}
                        </span>
                        <div className="relative">
                          <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 font-mono text-xs text-[#5B685E]">
                            ₱
                          </span>
                          <input
                            type="number"
                            min="0"
                            step="any"
                            placeholder="Not sold"
                            aria-label={`${getUnitLabel(unit)} Retail price`}
                            value={editDraft.retailPrices[unit]}
                            onChange={(e) =>
                              setEditDraft((prev) =>
                                prev
                                  ? {
                                      ...prev,
                                      retailPrices: {
                                        ...prev.retailPrices,
                                        [unit]: e.target.value,
                                      },
                                    }
                                  : prev
                              )
                            }
                            className="w-full rounded-lg border border-[#DCE2D7] bg-[#F8F9F6] py-2 pr-2.5 pl-7 font-mono text-base font-bold text-[#18221B] placeholder:font-sans placeholder:text-xs placeholder:font-normal placeholder:text-[#5B685E]/60 tabular-nums focus:border-[#1F5E3B] focus:bg-white focus:outline-none sm:text-sm"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {editWholesaleUnits.length > 0 && (
                  <div className="space-y-2.5">
                    <p className="border-b border-[#E2E6DC] pb-1.5 text-xs font-bold text-[#1F5E3B]">
                      Wholesale Price (₱)
                    </p>
                    <div className="space-y-2.5">
                      {editWholesaleUnits.map((unit) => (
                        <div key={unit} className="grid grid-cols-[80px_1fr] items-center gap-2 sm:grid-cols-[88px_1fr] sm:gap-2.5">
                          <span className="text-xs font-semibold text-[#1F5E3B]">
                            Per {getUnitLabel(unit)}
                          </span>
                          <div className="relative">
                            <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 font-mono text-xs text-[#1F5E3B]">
                              ₱
                            </span>
                            <input
                              type="number"
                              min="0"
                              step="any"
                              placeholder="Not sold"
                              aria-label={`${getUnitLabel(unit)} Wholesale price`}
                              value={editDraft.wholesalePrices[unit]}
                              onChange={(e) =>
                                setEditDraft((prev) =>
                                  prev
                                    ? {
                                        ...prev,
                                        wholesalePrices: {
                                          ...prev.wholesalePrices,
                                          [unit]: e.target.value,
                                        },
                                      }
                                    : prev
                                )
                              }
                              className="w-full rounded-lg border border-[#DCE2D7] bg-[#F8F9F6] py-2 pr-2.5 pl-7 font-mono text-base font-bold text-[#1F5E3B] placeholder:font-sans placeholder:text-xs placeholder:font-normal placeholder:text-[#5B685E]/60 tabular-nums focus:border-[#1F5E3B] focus:bg-white focus:outline-none sm:text-sm"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-3">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#5B685E]">
                    Default Unit on Kiosk
                  </label>
                  <div className="flex flex-wrap gap-1 rounded-xl bg-[#EAEEDE] p-1">
                    {editSelectableDefaultUnits.map((unit) => {
                      const hasPrice =
                        editDraftRetail[unit] !== null || editDraftWholesale[unit] !== null;
                      const isActive =
                        resolveDefaultUnit(editDraft.defaultUnit, editDraftRetail, editDraftWholesale) ===
                          unit && hasPrice;
                      return (
                        <button
                          key={unit}
                          type="button"
                          disabled={!hasPrice}
                          onClick={() =>
                            setEditDraft((prev) => (prev ? {...prev, defaultUnit: unit} : prev))
                          }
                          className={`min-h-[34px] rounded-lg px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-35 ${
                            isActive
                              ? 'bg-white text-[#18221B] shadow-xs'
                              : 'text-[#5B685E] hover:text-[#18221B]'
                          }`}
                        >
                          {getUnitLabel(unit)}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#5B685E]">
                    Stock Status
                  </label>
                  <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#EAEEDE] p-1">
                    <button
                      type="button"
                      onClick={() =>
                        setEditDraft((prev) => (prev ? {...prev, inStock: true} : prev))
                      }
                      className={`min-h-[38px] rounded-lg text-xs font-semibold transition-colors ${
                        editDraft.inStock
                          ? 'bg-white text-[#1F5E3B] shadow-xs'
                          : 'text-[#5B685E] hover:text-[#18221B]'
                      }`}
                    >
                      In Stock
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setEditDraft((prev) => (prev ? {...prev, inStock: false} : prev))
                      }
                      className={`min-h-[38px] rounded-lg text-xs font-semibold transition-colors ${
                        !editDraft.inStock
                          ? 'bg-white text-amber-800 shadow-xs'
                          : 'text-[#5B685E] hover:text-[#18221B]'
                      }`}
                    >
                      Out of Stock
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex shrink-0 flex-col-reverse items-stretch justify-end gap-2 border-t border-[#E2E6DC] bg-[#F8F9F6] px-4 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:flex-row sm:items-center sm:gap-3 sm:px-6 sm:py-4">
              <button
                type="button"
                onClick={() => setEditDraft(null)}
                className="min-h-[42px] w-full rounded-xl border border-[#DCE2D7] bg-white px-4 py-2 text-xs font-semibold text-[#5B685E] transition-colors hover:bg-[#EFF2EC] hover:text-[#18221B] sm:w-auto"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-[#1F5E3B] px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#17472C] sm:w-auto"
              >
                <Save className="h-4 w-4" />
                <span>Save Changes</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Confirm Delete Item Dialog */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Item?"
        description={
          deleteTarget
            ? `Are you sure you want to delete "${deleteTarget.name}" from the catalog and current basket?`
            : ''
        }
        confirmLabel="Yes, Delete"
        cancelLabel="Cancel"
        tone="danger"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (!deleteTarget) return;
          const deletedName = deleteTarget.name;
          onDeleteItem(deleteTarget.id);
          setDeleteTarget(null);
          showSuccess(`Deleted "${deletedName}" from the catalog.`);
        }}
      />

      {/* Confirm Reset Catalog Dialog */}
      <ConfirmDialog
        open={confirmResetOpen}
        title="Reset Catalog to Defaults?"
        description="This will replace the current item list and prices with the original defaults."
        confirmLabel="Yes, Reset to Defaults"
        cancelLabel="Cancel"
        tone="danger"
        onCancel={() => setConfirmResetOpen(false)}
        onConfirm={() => {
          onResetCatalog();
          setConfirmResetOpen(false);
          showSuccess('Store catalog reset to defaults.');
        }}
      />

      {/* Confirm Save Edited Item Dialog */}
      <ConfirmDialog
        open={confirmSaveEditOpen && Boolean(editDraft && editDraftRetail && editDraftWholesale)}
        title="Save Changes?"
        description={
          editDraft
            ? `Confirm that the updated Retail and Wholesale prices for "${editDraft.name.trim()}" are correct.`
            : ''
        }
        confirmLabel="Yes, Save"
        cancelLabel="Back"
        tone="primary"
        details={
          editDraft && editDraftRetail && editDraftWholesale
            ? [
                {label: 'Item', value: editDraft.name.trim()},
                ...ALL_PRICING_UNITS.filter(
                  (u) => editDraftRetail[u] !== null || editDraftWholesale[u] !== null
                ).map((u) => {
                  const r = editDraftRetail[u];
                  const w = editDraftWholesale[u];
                  const parts: string[] = [];
                  if (r !== null) parts.push(`Retail ${formatPeso(r)}`);
                  if (w !== null) parts.push(`Wholesale ${formatPeso(w)}`);
                  return {
                    label: getUnitLabel(u),
                    value: parts.join(' / '),
                  };
                }),
                {
                  label: 'Default Unit',
                  value: getUnitLabel(
                    resolveDefaultUnit(editDraft.defaultUnit, editDraftRetail, editDraftWholesale)
                  ),
                },
                {label: 'Status', value: editDraft.inStock ? 'In Stock' : 'Out of Stock'},
              ]
            : undefined
        }
        onCancel={() => setConfirmSaveEditOpen(false)}
        onConfirm={commitSaveEditModal}
      />

      {/* Confirm Save Store Details Dialog */}
      <ConfirmDialog
        open={confirmSaveStoreOpen}
        title="Save Store Details?"
        description="These details will appear at the top of every generated picture receipt."
        confirmLabel="Yes, Save"
        cancelLabel="Cancel"
        tone="primary"
        details={[
          {label: 'Store Name', value: draftStore.storeName.trim()},
          {label: 'Contact', value: draftStore.storeContact.trim() || '—'},
        ]}
        onCancel={() => setConfirmSaveStoreOpen(false)}
        onConfirm={commitSaveStore}
      />

      {/* Confirm Restore Backup Dialog */}
      <ConfirmDialog
        open={Boolean(pendingRestore)}
        title="Restore Backup Data?"
        description={
          canEditCatalog
            ? 'This will replace the shared store catalog, plus your receipts, balances, and store details with the selected backup file.'
            : 'This will replace your receipts, balances, and store details with the selected backup file. Shared store product prices stay unchanged.'
        }
        confirmLabel="Yes, Restore"
        cancelLabel="Cancel"
        tone="primary"
        details={
          pendingRestore
            ? [
                {label: 'Backup Date', value: pendingRestore.exportedAtLabel},
                {label: 'Store Name', value: pendingRestore.storeName},
                {label: 'Catalog Items', value: String(pendingRestore.itemsCount)},
                {label: 'Receipts', value: String(pendingRestore.receiptsCount)},
                {
                  label: 'Unpaid Balance',
                  value:
                    pendingRestore.unpaidCount > 0
                      ? `${formatPeso(pendingRestore.unpaidTotal)} (${pendingRestore.unpaidCount})`
                      : '₱0',
                },
              ]
            : undefined
        }
        onCancel={() => setPendingRestore(null)}
        onConfirm={commitRestoreBackup}
      />
    </section>
  );
}
