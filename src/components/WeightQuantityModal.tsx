import {useEffect, useState} from 'react';
import {Minus, Plus, ShoppingBasket, X} from 'lucide-react';
import {CustomerType, PricingUnit, ProduceItem} from '../types/kiosk';
import {
  formatPeso,
  formatQuantityLabel,
  formatUnitPrice,
  getAvailableUnits,
  getCategoryLabel,
  getCustomerTypeLabel,
  getPriceForUnit,
  getUnitLabel,
  getUnitNoun,
  roundKg,
} from '../utils/formatters';
import {ProduceArtwork} from './ProduceArtwork';

interface WeightQuantityModalProps {
  item: ProduceItem | null;
  customerType: CustomerType;
  initialUnit?: PricingUnit;
  initialQuantity?: number;
  editingCartItemId?: string;
  onClose: () => void;
  onConfirmAdd: (
    item: ProduceItem,
    unit: PricingUnit,
    quantity: number,
    replaceCartItemId?: string
  ) => void;
}

const KG_PRESETS = [
  {label: '250g (¼ kg)', value: 0.25},
  {label: '500g (½ kg)', value: 0.5},
  {label: '750g (¾ kg)', value: 0.75},
  {label: '1 kg', value: 1},
  {label: '1 kg 500g', value: 1.5},
  {label: '2 kg', value: 2},
];

function getCountPresets(unit: PricingUnit): {label: string; value: number}[] {
  const counts = unit === 'piece' ? [1, 2, 5, 6, 10, 12] : [1, 2, 3, 5];
  return counts.map((value) => ({
    label: formatQuantityLabel(value, unit),
    value,
  }));
}

function splitKgToInputs(totalKg: number): {kgStr: string; gramStr: string} {
  const totalGrams = Math.round(totalKg * 100000) / 100;
  if (totalGrams < 1000) {
    const cleanG = Number.isInteger(totalGrams)
      ? totalGrams.toString()
      : totalGrams.toFixed(2).replace(/\.?0+$/, '');
    return {kgStr: '0', gramStr: cleanG};
  }
  const wholeKg = Math.floor(totalGrams / 1000);
  const remGrams = Math.round((totalGrams - wholeKg * 1000) * 100) / 100;
  const cleanRem =
    remGrams <= 0
      ? '0'
      : Number.isInteger(remGrams)
        ? remGrams.toString()
        : remGrams.toFixed(2).replace(/\.?0+$/, '');
  return {kgStr: String(wholeKg), gramStr: cleanRem};
}

export function WeightQuantityModal({
  item,
  customerType,
  initialUnit,
  initialQuantity,
  editingCartItemId,
  onClose,
  onConfirmAdd,
}: WeightQuantityModalProps) {
  const [selectedUnit, setSelectedUnit] = useState<PricingUnit>('kg');
  const [kgInput, setKgInput] = useState<string>('1');
  const [gramInput, setGramInput] = useState<string>('0');
  const [countInput, setCountInput] = useState<string>('1');

  useEffect(() => {
    if (!item) return;
    const availableUnits = getAvailableUnits(item, customerType);
    let nextUnit: PricingUnit = availableUnits[0] ?? 'kg';
    if (initialUnit && availableUnits.includes(initialUnit)) {
      nextUnit = initialUnit;
    } else if (availableUnits.includes(item.defaultUnit)) {
      nextUnit = item.defaultUnit;
    }

    setSelectedUnit(nextUnit);
    if (nextUnit === 'kg') {
      const startKg = initialQuantity && initialQuantity > 0 ? initialQuantity : 1;
      const {kgStr, gramStr} = splitKgToInputs(startKg);
      setKgInput(kgStr);
      setGramInput(gramStr);
    } else {
      const startCount = initialQuantity && initialQuantity > 0 ? initialQuantity : 1;
      setCountInput(String(startCount));
    }
  }, [item, customerType, initialUnit, initialQuantity]);

  if (!item) return null;

  const availableUnits = getAvailableUnits(item, customerType);
  const activeUnitPrice = getPriceForUnit(item, selectedUnit, customerType) ?? 0;
  const isKg = selectedUnit === 'kg';

  const parsedKgPart = parseFloat(kgInput);
  const parsedGramPart = parseFloat(gramInput);
  const parsedCount = parseFloat(countInput);

  const rawKgQuantity = roundKg(
    (Number.isNaN(parsedKgPart) || parsedKgPart < 0 ? 0 : parsedKgPart) +
      (Number.isNaN(parsedGramPart) || parsedGramPart < 0 ? 0 : parsedGramPart) / 1000
  );
  const rawCountQuantity =
    Number.isNaN(parsedCount) || parsedCount < 0 ? 0 : Math.round(parsedCount * 10) / 10;

  const activeQuantity = isKg ? rawKgQuantity : rawCountQuantity;
  const computedTotal = Math.round(activeUnitPrice * activeQuantity * 100) / 100;
  const isValidQuantity = activeQuantity > 0 && activeUnitPrice > 0;

  const handleSwitchUnit = (unit: PricingUnit) => {
    if (unit === selectedUnit) return;
    setSelectedUnit(unit);
    if (unit === 'kg') {
      setKgInput('1');
      setGramInput('0');
    } else {
      setCountInput('1');
    }
  };

  const applyKgPreset = (kgVal: number) => {
    const {kgStr, gramStr} = splitKgToInputs(kgVal);
    setKgInput(kgStr);
    setGramInput(gramStr);
  };

  const adjustQuantity = (delta: number) => {
    if (isKg) {
      const next = roundKg(Math.max(0.05, rawKgQuantity + delta));
      const {kgStr, gramStr} = splitKgToInputs(next);
      setKgInput(kgStr);
      setGramInput(gramStr);
    } else {
      const next = Math.max(1, Math.round(rawCountQuantity + delta));
      setCountInput(String(next));
    }
  };

  const countPresets = isKg ? KG_PRESETS : getCountPresets(selectedUnit);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#18221B]/50 p-2.5 backdrop-blur-[2px] sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="qty-modal-title"
    >
      <div className="max-h-[92dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-2xl border border-[#DCE2D7] bg-white shadow-xl">
        <div className="relative h-36 w-full sm:h-40">
          <ProduceArtwork
            name={item.name}
            imageUrl={item.imageUrl}
            artworkId={item.artworkId}
            className="h-full w-full"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute top-3 right-3 flex h-10 w-10 items-center justify-center rounded-full bg-white/95 text-[#18221B] shadow-sm transition-colors hover:bg-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-medium text-[#5B685E]">
                {getCategoryLabel(item.category)} · {item.origin}
              </p>
              <h2 id="qty-modal-title" className="mt-0.5 font-display text-xl font-bold text-[#18221B] sm:text-2xl">
                {item.name}
              </h2>
              <p className="text-sm text-[#5B685E]">{item.englishName}</p>
            </div>
            <div className="shrink-0 text-right">
              <p className="font-mono text-base font-bold text-[#1F5E3B] tabular-nums">
                {formatUnitPrice(activeUnitPrice, selectedUnit)}
              </p>
              <p className="text-[11px] font-medium text-[#5B685E]">
                {getCustomerTypeLabel(customerType)} price
              </p>
            </div>
          </div>

          {/* Unit Switcher: only configured units for this item */}
          {availableUnits.length > 1 && (
            <div>
              <p className="mb-1.5 text-xs font-semibold text-[#5B685E]">Buying Option</p>
              <div className="flex flex-wrap gap-1.5 rounded-xl bg-[#EAEEDE] p-1">
                {availableUnits.map((unit) => {
                  const unitPrice = getPriceForUnit(item, unit, customerType) ?? 0;
                  const isActive = selectedUnit === unit;
                  return (
                    <button
                      key={unit}
                      type="button"
                      onClick={() => handleSwitchUnit(unit)}
                      className={`min-h-[38px] flex-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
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
            </div>
          )}

          {/* Preset Quick Selectors */}
          <div>
            <p className="mb-2 text-xs font-semibold text-[#5B685E]">
              {isKg
                ? 'Quick Weight'
                : selectedUnit === 'half_tray' || selectedUnit === 'half_gallon'
                  ? `Select ${getUnitLabel(selectedUnit)} Quantity`
                  : `Select Number of ${getUnitLabel(selectedUnit)}`}
            </p>
            <div
              className={`grid gap-2 ${
                isKg
                  ? 'grid-cols-2 sm:grid-cols-3'
                  : countPresets.length === 6
                    ? 'grid-cols-3 sm:grid-cols-6'
                    : countPresets.length === 5
                      ? 'grid-cols-3 sm:grid-cols-5'
                      : 'grid-cols-2 sm:grid-cols-4'
              }`}
            >
              {countPresets.map((preset) => {
                const isActive = Math.abs(activeQuantity - preset.value) < 0.0001;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() =>
                      isKg ? applyKgPreset(preset.value) : setCountInput(String(preset.value))
                    }
                    className={`min-h-[42px] rounded-xl border px-2 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                      isActive
                        ? 'border-[#1F5E3B] bg-[#1F5E3B] text-white'
                        : 'border-[#DCE2D7] bg-[#F8F9F6] text-[#18221B] hover:border-[#1F5E3B]/40 hover:bg-[#EFF2EC]'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Editable Exact Weight / Quantity Inputs */}
          {isKg ? (
            <div className="space-y-3 rounded-xl border border-[#E2E6DC] bg-[#F8F9F6] p-3.5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-[#18221B]">
                  Enter Exact Weight
                </p>
                <span className="font-mono text-xs text-[#5B685E] tabular-nums">
                  {activeQuantity.toFixed(4).replace(/\.?0+$/, '')} kg
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label
                    htmlFor="exact-kg-input"
                    className="mb-1 block text-[11px] font-semibold text-[#5B685E]"
                  >
                    Kilo (kg)
                  </label>
                  <input
                    id="exact-kg-input"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="any"
                    value={kgInput}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => setKgInput(e.target.value)}
                    placeholder="0"
                    className="min-h-[42px] w-full rounded-lg border border-[#DCE2D7] bg-white px-3 py-2 font-mono text-base font-bold text-[#18221B] tabular-nums focus:border-[#1F5E3B] focus:outline-none sm:text-sm"
                  />
                </div>

                <div>
                  <label
                    htmlFor="exact-gram-input"
                    className="mb-1 block text-[11px] font-semibold text-[#5B685E]"
                  >
                    Grams (g)
                  </label>
                  <input
                    id="exact-gram-input"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="any"
                    value={gramInput}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => setGramInput(e.target.value)}
                    placeholder="e.g. 350.50"
                    className="min-h-[42px] w-full rounded-lg border border-[#DCE2D7] bg-white px-3 py-2 font-mono text-base font-bold text-[#18221B] tabular-nums focus:border-[#1F5E3B] focus:outline-none sm:text-sm"
                  />
                </div>
              </div>

              <p className="text-[11px] text-[#5B685E]">
                Example: <span className="font-mono font-medium text-[#18221B]">1</span> kg and{' '}
                <span className="font-mono font-medium text-[#18221B]">570</span> g, or{' '}
                <span className="font-mono font-medium text-[#18221B]">0</span> kg and{' '}
                <span className="font-mono font-medium text-[#18221B]">350.50</span> g.
              </p>

              {/* Stepper + Total Readout */}
              <div className="flex items-center justify-between border-t border-[#E2E6DC] pt-3">
                <button
                  type="button"
                  onClick={() => adjustQuantity(-0.25)}
                  aria-label="Decrease by 250g"
                  className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#DCE2D7] bg-white text-[#18221B] transition-colors hover:bg-[#EFF2EC]"
                >
                  <Minus className="h-4 w-4" />
                </button>

                <div className="text-center">
                  <p className="font-mono text-base font-bold text-[#18221B] tabular-nums">
                    {activeQuantity > 0 ? formatQuantityLabel(activeQuantity, 'kg') : '0g'}
                  </p>
                  <p className="text-xs text-[#5B685E]">
                    Amount:{' '}
                    <span className="font-mono font-semibold text-[#1F5E3B] tabular-nums">
                      {formatPeso(computedTotal)}
                    </span>
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => adjustQuantity(0.25)}
                  aria-label="Increase by 250g"
                  className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#DCE2D7] bg-white text-[#18221B] transition-colors hover:bg-[#EFF2EC]"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between rounded-xl border border-[#E2E6DC] bg-[#F8F9F6] p-3">
              <button
                type="button"
                onClick={() => adjustQuantity(-1)}
                aria-label="Decrease"
                className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#DCE2D7] bg-white text-[#18221B] transition-colors hover:bg-[#EFF2EC]"
              >
                <Minus className="h-5 w-5" />
              </button>

              <div className="flex flex-col items-center gap-1">
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    inputMode="numeric"
                    min="1"
                    step="1"
                    aria-label={`Number of ${getUnitNoun(selectedUnit)}`}
                    value={countInput}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => setCountInput(e.target.value)}
                    className="w-16 rounded-lg border border-[#DCE2D7] bg-white px-2 py-1 text-center font-mono text-base font-bold text-[#18221B] tabular-nums focus:border-[#1F5E3B] focus:outline-none"
                  />
                  <span className="text-sm font-semibold text-[#18221B]">
                    {getUnitNoun(selectedUnit)}
                  </span>
                </div>
                <p className="text-xs text-[#5B685E]">
                  {activeQuantity > 0
                    ? `${formatQuantityLabel(activeQuantity, selectedUnit)} · `
                    : 'Total: '}
                  <span className="font-mono font-semibold text-[#1F5E3B] tabular-nums">
                    {formatPeso(computedTotal)}
                  </span>
                </p>
              </div>

              <button
                type="button"
                onClick={() => adjustQuantity(1)}
                aria-label="Increase"
                className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#DCE2D7] bg-white text-[#18221B] transition-colors hover:bg-[#EFF2EC]"
              >
                <Plus className="h-5 w-5" />
              </button>
            </div>
          )}

          <button
            type="button"
            disabled={!isValidQuantity}
            onClick={() => {
              onConfirmAdd(item, selectedUnit, activeQuantity, editingCartItemId);
              onClose();
            }}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#1F5E3B] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#17472C] disabled:cursor-not-allowed disabled:bg-[#B8C4BA]"
          >
            <ShoppingBasket className="h-4 w-4" />
            <span>
              {editingCartItemId ? (isKg ? 'Update Weight' : 'Update Quantity') : 'Add to Basket'} ·{' '}
              {formatPeso(computedTotal)}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
