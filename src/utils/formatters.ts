import {
  CustomerType,
  PricingUnit,
  ProduceCategory,
  ProduceItem,
  ReceiptData,
} from '../types/kiosk';

const CATEGORY_LABELS: Record<ProduceCategory, string> = {
  Lahat: 'All',
  Vegetable: 'Vegetables',
  Fruit: 'Fruits',
  Egg: 'Egg',
  Oil: 'Oil',
  Groceries: 'Groceries',
  Rice: 'Rice',
};

export const ALL_PRICING_UNITS: PricingUnit[] = [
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
];

export const CATEGORY_UNIT_CONFIG: Record<
  Exclude<ProduceCategory, 'Lahat'>,
  {
    retailUnits: PricingUnit[];
    wholesaleUnits: PricingUnit[];
    defaultUnit: PricingUnit;
  }
> = {
  Vegetable: {
    retailUnits: ['kg', 'piece', 'tali'],
    wholesaleUnits: ['kg', 'piece', 'tali', 'bandil', 'box', 'sack'],
    defaultUnit: 'kg',
  },
  Fruit: {
    retailUnits: ['kg', 'piece'],
    wholesaleUnits: ['kg', 'piece', 'box'],
    defaultUnit: 'kg',
  },
  Egg: {
    retailUnits: ['piece'],
    wholesaleUnits: ['piece', 'half_tray', 'tray'],
    defaultUnit: 'piece',
  },
  Oil: {
    retailUnits: ['bottle'],
    wholesaleUnits: ['half_gallon', 'gallon', 'container'],
    defaultUnit: 'bottle',
  },
  Groceries: {
    retailUnits: ['piece', 'pack', 'bottle', 'kg'],
    wholesaleUnits: ['pack', 'bal', 'kg'],
    defaultUnit: 'piece',
  },
  Rice: {
    retailUnits: ['kg', 'sack', 'five_kilo_sack'],
    wholesaleUnits: ['kg', 'sack', 'five_kilo_sack'],
    defaultUnit: 'five_kilo_sack',
  },
};

export function getCategoryAllUnits(category: Exclude<ProduceCategory, 'Lahat'>): PricingUnit[] {
  const cfg = CATEGORY_UNIT_CONFIG[category];
  const seen = new Set<PricingUnit>();
  const combined: PricingUnit[] = [];
  for (const u of [...cfg.retailUnits, ...cfg.wholesaleUnits]) {
    if (!seen.has(u)) {
      seen.add(u);
      combined.push(u);
    }
  }
  return combined;
}

export function getCategoryLabel(category: ProduceCategory): string {
  return CATEGORY_LABELS[category] ?? category;
}

export function getCustomerTypeLabel(customerType: CustomerType = 'retail'): string {
  return customerType === 'wholesale' ? 'Wholesale' : 'Retail';
}

export function getUnitLabel(unit: PricingUnit | string): string {
  switch (unit) {
    case 'kg':
      return 'Kilo';
    case 'bandil':
      return 'Bandil';
    case 'tali':
      return 'Tali';
    case 'piece':
      return 'Piece';
    case 'box':
      return 'Box';
    case 'tray':
      return 'Tray';
    case 'half_tray':
      return '½ Tray';
    case 'bottle':
      return 'Bottle';
    case 'gallon':
      return 'Gallon';
    case 'half_gallon':
      return '½ Gallon';
    case 'container':
      return 'Container';
    case 'pack':
      return 'Pack';
    case 'bal':
      return 'Bal';
    case 'sack':
      return 'Sack';
    case 'five_kilo_sack':
      return '5 kg Sack';
    default:
      return unit;
  }
}

export function getUnitNoun(unit: PricingUnit | string): string {
  switch (unit) {
    case 'kg':
      return 'kilo';
    case 'bandil':
      return 'bandil';
    case 'tali':
      return 'tali';
    case 'piece':
      return 'piece';
    case 'box':
      return 'box';
    case 'tray':
      return 'tray';
    case 'half_tray':
      return '½ tray';
    case 'bottle':
      return 'bottle';
    case 'gallon':
      return 'gallon';
    case 'half_gallon':
      return '½ gallon';
    case 'container':
      return 'container';
    case 'pack':
      return 'pack';
    case 'bal':
      return 'bal';
    case 'sack':
      return 'sack';
    case 'five_kilo_sack':
      return '5 kg sack';
    default:
      return unit;
  }
}

export function getQuickAddLabel(unit: PricingUnit | string): string {
  switch (unit) {
    case 'kg':
      return '1 kg';
    case 'bandil':
      return '1 bandil';
    case 'tali':
      return '1 tali';
    case 'piece':
      return '1 pc';
    case 'box':
      return '1 box';
    case 'tray':
      return '1 tray';
    case 'half_tray':
      return '½ tray';
    case 'bottle':
      return '1 btl';
    case 'gallon':
      return '1 gal';
    case 'half_gallon':
      return '½ gal';
    case 'container':
      return '1 cont';
    case 'pack':
      return '1 pack';
    case 'bal':
      return '1 bal';
    case 'sack':
      return '1 sack';
    case 'five_kilo_sack':
      return '1 (5 kg)';
    default:
      return `1 ${unit}`;
  }
}

export function getRetailPriceForUnit(item: ProduceItem, unit: PricingUnit): number | null {
  switch (unit) {
    case 'kg':
      return item.pricePerKg && item.pricePerKg > 0 ? item.pricePerKg : null;
    case 'bandil':
      return item.pricePerBandil && item.pricePerBandil > 0 ? item.pricePerBandil : null;
    case 'tali':
      return item.pricePerTali && item.pricePerTali > 0 ? item.pricePerTali : null;
    case 'piece':
      return item.pricePerPiece && item.pricePerPiece > 0 ? item.pricePerPiece : null;
    case 'box':
      return item.pricePerBox && item.pricePerBox > 0 ? item.pricePerBox : null;
    case 'tray':
      return item.pricePerTray && item.pricePerTray > 0 ? item.pricePerTray : null;
    case 'half_tray':
      return item.pricePerHalfTray && item.pricePerHalfTray > 0 ? item.pricePerHalfTray : null;
    case 'bottle':
      return item.pricePerBottle && item.pricePerBottle > 0 ? item.pricePerBottle : null;
    case 'gallon':
      return item.pricePerGallon && item.pricePerGallon > 0 ? item.pricePerGallon : null;
    case 'half_gallon':
      return item.pricePerHalfGallon && item.pricePerHalfGallon > 0
        ? item.pricePerHalfGallon
        : null;
    case 'container':
      return item.pricePerContainer && item.pricePerContainer > 0 ? item.pricePerContainer : null;
    case 'pack':
      return item.pricePerPack && item.pricePerPack > 0 ? item.pricePerPack : null;
    case 'bal':
      return item.pricePerBal && item.pricePerBal > 0 ? item.pricePerBal : null;
    case 'sack':
      return item.pricePerSack && item.pricePerSack > 0 ? item.pricePerSack : null;
    case 'five_kilo_sack':
      return item.pricePerFiveKiloSack && item.pricePerFiveKiloSack > 0
        ? item.pricePerFiveKiloSack
        : null;
  }
}

export function getExplicitWholesalePriceForUnit(
  item: ProduceItem,
  unit: PricingUnit
): number | null {
  switch (unit) {
    case 'kg':
      return item.wholesalePricePerKg && item.wholesalePricePerKg > 0
        ? item.wholesalePricePerKg
        : null;
    case 'bandil':
      return item.wholesalePricePerBandil && item.wholesalePricePerBandil > 0
        ? item.wholesalePricePerBandil
        : null;
    case 'tali':
      return item.wholesalePricePerTali && item.wholesalePricePerTali > 0
        ? item.wholesalePricePerTali
        : null;
    case 'piece':
      return item.wholesalePricePerPiece && item.wholesalePricePerPiece > 0
        ? item.wholesalePricePerPiece
        : null;
    case 'box':
      return item.wholesalePricePerBox && item.wholesalePricePerBox > 0
        ? item.wholesalePricePerBox
        : null;
    case 'tray':
      return item.wholesalePricePerTray && item.wholesalePricePerTray > 0
        ? item.wholesalePricePerTray
        : null;
    case 'half_tray':
      return item.wholesalePricePerHalfTray && item.wholesalePricePerHalfTray > 0
        ? item.wholesalePricePerHalfTray
        : null;
    case 'bottle':
      return item.wholesalePricePerBottle && item.wholesalePricePerBottle > 0
        ? item.wholesalePricePerBottle
        : null;
    case 'gallon':
      return item.wholesalePricePerGallon && item.wholesalePricePerGallon > 0
        ? item.wholesalePricePerGallon
        : null;
    case 'half_gallon':
      return item.wholesalePricePerHalfGallon && item.wholesalePricePerHalfGallon > 0
        ? item.wholesalePricePerHalfGallon
        : null;
    case 'container':
      return item.wholesalePricePerContainer && item.wholesalePricePerContainer > 0
        ? item.wholesalePricePerContainer
        : null;
    case 'pack':
      return item.wholesalePricePerPack && item.wholesalePricePerPack > 0
        ? item.wholesalePricePerPack
        : null;
    case 'bal':
      return item.wholesalePricePerBal && item.wholesalePricePerBal > 0
        ? item.wholesalePricePerBal
        : null;
    case 'sack':
      return item.wholesalePricePerSack && item.wholesalePricePerSack > 0
        ? item.wholesalePricePerSack
        : null;
    case 'five_kilo_sack':
      return item.wholesalePricePerFiveKiloSack && item.wholesalePricePerFiveKiloSack > 0
        ? item.wholesalePricePerFiveKiloSack
        : null;
  }
}

export function getPriceForUnit(
  item: ProduceItem,
  unit: PricingUnit,
  customerType: CustomerType = 'retail'
): number | null {
  if (customerType === 'wholesale') {
    return getExplicitWholesalePriceForUnit(item, unit);
  }
  return getRetailPriceForUnit(item, unit);
}

export function getAvailableUnits(
  item: ProduceItem,
  customerType: CustomerType = 'retail'
): PricingUnit[] {
  return ALL_PRICING_UNITS.filter((unit) => getPriceForUnit(item, unit, customerType) !== null);
}

export function formatPeso(amount: number): string {
  return `₱${amount.toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function roundKg(kg: number): number {
  return Math.round(kg * 100000) / 100000;
}

function formatCleanNumber(val: number): string {
  return Number.isInteger(val) ? val.toString() : val.toFixed(2).replace(/\.?0+$/, '');
}

export function formatQuantityLabel(quantity: number, unit: PricingUnit | string): string {
  if (unit === 'kg') {
    const totalGrams = Math.round(quantity * 100000) / 100;
    if (totalGrams < 1000) {
      return `${formatCleanNumber(totalGrams)}g`;
    }
    const wholeKg = Math.floor(totalGrams / 1000);
    const remGrams = Math.round((totalGrams - wholeKg * 1000) * 100) / 100;
    if (remGrams <= 0) {
      return `${wholeKg} kg`;
    }
    return `${wholeKg} kg ${formatCleanNumber(remGrams)}g`;
  }
  const clean = formatCleanNumber(quantity);
  if (unit === 'piece') {
    return `${clean} ${quantity === 1 ? 'pc' : 'pcs'}`;
  }
  if (unit === 'box') {
    return `${clean} ${quantity === 1 ? 'box' : 'boxes'}`;
  }
  if (unit === 'tali') {
    return `${clean} tali`;
  }
  if (unit === 'tray') {
    return `${clean} ${quantity === 1 ? 'tray' : 'trays'}`;
  }
  if (unit === 'half_tray') {
    return quantity === 1 ? '½ tray' : `${clean} × ½ tray`;
  }
  if (unit === 'bottle') {
    return `${clean} ${quantity === 1 ? 'bottle' : 'bottles'}`;
  }
  if (unit === 'gallon') {
    return `${clean} ${quantity === 1 ? 'gallon' : 'gallons'}`;
  }
  if (unit === 'half_gallon') {
    return quantity === 1 ? '½ gallon' : `${clean} × ½ gallon`;
  }
  if (unit === 'container') {
    return `${clean} ${quantity === 1 ? 'container' : 'containers'}`;
  }
  if (unit === 'pack') {
    return `${clean} ${quantity === 1 ? 'pack' : 'packs'}`;
  }
  if (unit === 'bal') {
    return `${clean} bal`;
  }
  if (unit === 'sack') {
    return `${clean} ${quantity === 1 ? 'sack' : 'sacks'}`;
  }
  if (unit === 'five_kilo_sack') {
    return `${clean} ${quantity === 1 ? '5 kg sack' : '5 kg sacks'}`;
  }
  return `${clean} bandil`;
}

export function formatUnitPrice(price: number, unit: PricingUnit | string): string {
  return `${formatPeso(price)} / ${getUnitNoun(unit)}`;
}

export function formatReceiptDateTime(isoString: string): {date: string; time: string} {
  const dateObj = new Date(isoString);
  const date = dateObj.toLocaleDateString('en-PH', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  });
  const time = dateObj.toLocaleTimeString('en-PH', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
  return {date, time};
}

export function getRecentUnpaidForLatestReceipt(
  targetReceipt: ReceiptData,
  allReceipts: ReceiptData[]
): ReceiptData[] {
  const cleanName = targetReceipt.customerName.trim().toLowerCase();
  if (!cleanName || cleanName === 'walk-in customer' || targetReceipt.carriedOverToReceipt) {
    return [];
  }

  const activeForCustomer = allReceipts
    .filter(
      (r) => !r.carriedOverToReceipt && r.customerName.trim().toLowerCase() === cleanName
    )
    .sort((a, b) => new Date(b.createdAtIso).getTime() - new Date(a.createdAtIso).getTime());

  if (activeForCustomer[0]?.receiptNumber !== targetReceipt.receiptNumber) {
    return [];
  }

  return allReceipts.filter(
    (r) =>
      r.receiptNumber !== targetReceipt.receiptNumber &&
      !r.carriedOverToReceipt &&
      r.customerName.trim().toLowerCase() === cleanName &&
      (r.balanceDue ?? 0) > 0
  );
}
