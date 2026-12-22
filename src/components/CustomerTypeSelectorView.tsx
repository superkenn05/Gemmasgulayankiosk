import {useState} from 'react';
import {ArrowRight, Boxes, ShoppingBag} from 'lucide-react';
import {CustomerType} from '../types/kiosk';

interface CustomerTypeSelectorViewProps {
  storeAddress: string;
  retailItemCount: number;
  wholesaleItemCount: number;
  onSelect: (tier: CustomerType) => void;
}

const RETAIL_IMAGE_SRC = '/src/assets/images/tier_retail_basket_1797933948646.jpg';
const WHOLESALE_IMAGE_SRC = '/src/assets/images/tier_wholesale_crates_1797933948066.jpg';

function TierPhoto({
  src,
  alt,
  variant,
}: {
  src: string;
  alt: string;
  variant: CustomerType;
}) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`flex h-full w-full items-center justify-center ${
          variant === 'wholesale'
            ? 'bg-gradient-to-br from-[#1F5E3B]/15 via-[#E8EFE9] to-[#DCE6DC]'
            : 'bg-gradient-to-br from-[#F3F4EF] via-[#ECEEE7] to-[#E2E6DC]'
        }`}
      >
        {variant === 'wholesale' ? (
          <Boxes className="h-14 w-14 stroke-[1.5] text-[#1F5E3B]/70" />
        ) : (
          <ShoppingBag className="h-14 w-14 stroke-[1.5] text-[#18221B]/55" />
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="h-full w-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.03] motion-reduce:transition-none"
    />
  );
}

export function CustomerTypeSelectorView({
  storeAddress,
  retailItemCount,
  wholesaleItemCount,
  onSelect,
}: CustomerTypeSelectorViewProps) {
  return (
    <main className="mx-auto flex min-h-[calc(100vh-76px)] max-w-5xl flex-col justify-center px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
      <div className="mx-auto max-w-2xl text-center">
        {storeAddress && (
          <p className="text-xs font-medium text-[#5B685E]">{storeAddress}</p>
        )}
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-balance text-[#18221B] sm:text-5xl">
          Retail or Wholesale?
        </h1>
        <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-[#5B685E] sm:text-base">
          Choose the order type first so the kiosk shows the exact available items, units, and prices.
        </p>
      </div>

      <div className="mt-9 grid grid-cols-1 items-stretch gap-6 md:grid-cols-2 lg:mt-11 lg:gap-8">
        {/* Retail Card */}
        <button
          type="button"
          onClick={() => onSelect('retail')}
          className="group flex flex-col overflow-hidden rounded-3xl border border-[#DCE2D7] bg-white text-left transition-all duration-200 hover:-translate-y-1 hover:border-[#1F5E3B]/60 hover:shadow-xl focus-visible:ring-2 focus-visible:ring-[#1F5E3B] focus-visible:ring-offset-2 focus-visible:outline-none motion-reduce:transition-none"
        >
          <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#EFF2EC]">
            <TierPhoto
              src={RETAIL_IMAGE_SRC}
              alt="Woven market basket filled with everyday household produce, eggs, and cooking oil"
              variant="retail"
            />
          </div>

          <div className="flex flex-1 flex-col justify-between p-6 sm:p-8">
            <div>
              <div className="flex items-center gap-2 text-xs font-medium text-[#5B685E] tabular-nums">
                <span>Walk-in &amp; Everyday</span>
                <span aria-hidden="true">·</span>
                <span>{retailItemCount} items available</span>
              </div>

              <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-[#18221B] sm:text-3xl">
                Retail
              </h2>

              <p className="mt-2 text-sm leading-relaxed text-[#5B685E]">
                Regular market prices for household shopping, daily cooking, and smaller quantities.
              </p>

              <div className="mt-5 border-t border-[#E2E6DC] pt-4 text-xs text-[#5B685E]">
                <span className="font-semibold text-[#18221B]">Units</span>
                <span aria-hidden="true" className="mx-2">·</span>
                <span>Kilo, Piece, Tali, Bottle, Pack, Sack</span>
              </div>
            </div>

            <div className="mt-7 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-[#DCE2D7] bg-[#F8F9F6] px-5 py-3 text-sm font-semibold text-[#18221B] transition-colors duration-200 group-hover:border-[#1F5E3B] group-hover:bg-[#1F5E3B] group-hover:text-white">
              <span>Start Retail Order</span>
              <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
            </div>
          </div>
        </button>

        {/* Wholesale Card */}
        <button
          type="button"
          onClick={() => onSelect('wholesale')}
          className="group flex flex-col overflow-hidden rounded-3xl border border-[#1F5E3B]/30 bg-white text-left transition-all duration-200 hover:-translate-y-1 hover:border-[#1F5E3B] hover:shadow-xl focus-visible:ring-2 focus-visible:ring-[#1F5E3B] focus-visible:ring-offset-2 focus-visible:outline-none motion-reduce:transition-none"
        >
          <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#E8EFE9]">
            <TierPhoto
              src={WHOLESALE_IMAGE_SRC}
              alt="Wooden market crates with bulk vegetables, stacked egg trays, rice sack, and oil gallons"
              variant="wholesale"
            />
          </div>

          <div className="flex flex-1 flex-col justify-between p-6 sm:p-8">
            <div>
              <div className="flex items-center gap-2 text-xs font-medium text-[#1F5E3B] tabular-nums">
                <span>Resellers &amp; Bulk</span>
                <span aria-hidden="true">·</span>
                <span>{wholesaleItemCount} items available</span>
              </div>

              <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-[#18221B] sm:text-3xl">
                Wholesale
              </h2>

              <p className="mt-2 text-sm leading-relaxed text-[#5B685E]">
                Bulk pricing for karinderya, sari-sari stores, resellers, and high-volume orders.
              </p>

              <div className="mt-5 border-t border-[#E2E6DC] pt-4 text-xs text-[#5B685E]">
                <span className="font-semibold text-[#18221B]">Units</span>
                <span aria-hidden="true" className="mx-2">·</span>
                <span>Kilo, Bandil, Box, Tray, Gallon, Container, Sack</span>
              </div>
            </div>

            <div className="mt-7 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[#1F5E3B] px-5 py-3 text-sm font-semibold text-white transition-colors duration-200 group-hover:bg-[#17472C]">
              <span>Start Wholesale Order</span>
              <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
            </div>
          </div>
        </button>
      </div>

      <p className="mt-8 text-center text-xs text-[#5B685E]">
        You can switch between Retail and Wholesale anytime inside the kiosk.
      </p>
    </main>
  );
}
