export type ProduceCategory =
  | 'Lahat'
  | 'Vegetable'
  | 'Fruit'
  | 'Egg'
  | 'Oil'
  | 'Groceries'
  | 'Rice';

export type PricingUnit =
  | 'kg'
  | 'bandil'
  | 'tali'
  | 'piece'
  | 'box'
  | 'tray'
  | 'half_tray'
  | 'bottle'
  | 'gallon'
  | 'half_gallon'
  | 'container'
  | 'pack'
  | 'bal'
  | 'sack'
  | 'five_kilo_sack';

export type CustomerType = 'retail' | 'wholesale';

export type ArtworkId =
  | 'kangkong'
  | 'ampalaya'
  | 'sayote'
  | 'patatas'
  | 'karot'
  | 'repolyo'
  | 'luya'
  | 'sili'
  | 'sinigang_mix'
  | 'pinakbet_mix'
  | 'banana'
  | 'calamansi'
  | 'papaya'
  | 'sugar'
  | 'soy_sauce'
  | 'vinegar'
  | 'generic';

export interface ProduceItem {
  id: string;
  name: string;
  englishName: string;
  category: Exclude<ProduceCategory, 'Lahat'>;
  /** Retail price per kilogram (null or 0 if not sold by kilo) */
  pricePerKg: number | null;
  /** Retail price per bandil (null or 0 if not sold by bandil) */
  pricePerBandil: number | null;
  /** Retail price per tali (null or 0 if not sold by tali) */
  pricePerTali: number | null;
  /** Retail price per piece (null or 0 if not sold by piece) */
  pricePerPiece: number | null;
  /** Retail price per box (null or 0 if not sold by box) */
  pricePerBox: number | null;
  /** Retail price per tray (null or 0 if not sold by tray) */
  pricePerTray?: number | null;
  /** Retail price per 1/2 tray (null or 0 if not sold by 1/2 tray) */
  pricePerHalfTray?: number | null;
  /** Retail price per bottle (null or 0 if not sold by bottle) */
  pricePerBottle?: number | null;
  /** Retail price per gallon (null or 0 if not sold by gallon) */
  pricePerGallon?: number | null;
  /** Retail price per 1/2 gallon (null or 0 if not sold by 1/2 gallon) */
  pricePerHalfGallon?: number | null;
  /** Retail price per container (null or 0 if not sold by container) */
  pricePerContainer?: number | null;
  /** Retail price per pack (null or 0 if not sold by pack) */
  pricePerPack?: number | null;
  /** Retail price per bal (null or 0 if not sold by bal) */
  pricePerBal?: number | null;
  /** Retail price per sack (null or 0 if not sold by sack) */
  pricePerSack?: number | null;
  /** Retail price per 5 kilo sack (null or 0 if not sold by 5 kilo sack) */
  pricePerFiveKiloSack?: number | null;
  /** Optional wholesale price per kilogram */
  wholesalePricePerKg?: number | null;
  /** Optional wholesale price per bandil */
  wholesalePricePerBandil?: number | null;
  /** Optional wholesale price per tali */
  wholesalePricePerTali?: number | null;
  /** Optional wholesale price per piece */
  wholesalePricePerPiece?: number | null;
  /** Optional wholesale price per box */
  wholesalePricePerBox?: number | null;
  /** Optional wholesale price per tray */
  wholesalePricePerTray?: number | null;
  /** Optional wholesale price per 1/2 tray */
  wholesalePricePerHalfTray?: number | null;
  /** Optional wholesale price per bottle */
  wholesalePricePerBottle?: number | null;
  /** Optional wholesale price per gallon */
  wholesalePricePerGallon?: number | null;
  /** Optional wholesale price per 1/2 gallon */
  wholesalePricePerHalfGallon?: number | null;
  /** Optional wholesale price per container */
  wholesalePricePerContainer?: number | null;
  /** Optional wholesale price per pack */
  wholesalePricePerPack?: number | null;
  /** Optional wholesale price per bal */
  wholesalePricePerBal?: number | null;
  /** Optional wholesale price per sack */
  wholesalePricePerSack?: number | null;
  /** Optional wholesale price per 5 kilo sack */
  wholesalePricePerFiveKiloSack?: number | null;
  defaultUnit: PricingUnit;
  imageUrl?: string;
  artworkId?: ArtworkId;
  inStock: boolean;
  origin: string;
  popular?: boolean;
}

export interface CartItem {
  cartItemId: string;
  produceId: string;
  name: string;
  unit: PricingUnit;
  unitPrice: number;
  /** For 'kg', quantity is in kilograms (e.g., 0.25, 0.5, 1, 1.5). For countable units, item count. */
  quantity: number;
}

export type PaymentMethod = 'Cash' | 'GCash' | 'Maya';

export type PaymentStatus = 'Paid' | 'Partial' | 'Unpaid';

export interface BalancePaymentRecord {
  dateIso: string;
  amount: number;
  method: PaymentMethod;
}

export interface ReceiptItem {
  name: string;
  unit: PricingUnit;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface ReceiptData {
  receiptNumber: string;
  createdAtIso: string;
  customerName: string;
  customerType?: CustomerType;
  paymentMethod: PaymentMethod;
  items: ReceiptItem[];
  subtotal: number;
  discountAmount: number;
  previousBalance?: number;
  total: number;
  cashTendered: number;
  changeAmount: number;
  amountPaid?: number;
  balanceDue?: number;
  paymentStatus?: PaymentStatus;
  carriedOverToReceipt?: string;
  carriedFromReceipts?: string[];
  balancePayments?: BalancePaymentRecord[];
  storeName: string;
  storeAddress: string;
  storeContact: string;
}

export interface StoreSettings {
  storeName: string;
  storeAddress: string;
  storeContact: string;
  nextReceiptSeq: number;
}
