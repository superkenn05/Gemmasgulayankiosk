import {ArrowRight, Boxes, ShoppingBag} from 'lucide-react';
import {CustomerType} from '../types/kiosk';

interface CustomerTypeSelectorViewProps {
  storeAddress: string;
  retailItemCount: number;
  wholesaleItemCount: number;
  onSelect: (tier: CustomerType) => void;
}

export function CustomerTypeSelectorView({
  storeAddress,
  retailItemCount,
  wholesaleItemCount,
  onSelect,
}: CustomerTypeSelectorViewProps) {
  return (
    <main className="mx-auto flex min-h-[calc(100dvh-108px)] max-w-2xl flex-col justify-center px-4 py-8 sm:min-h-[calc(100dvh-76px)] sm:px-6 sm:py-12">
      <div className="text-center">
        {storeAddress && (
          <p className="text-xs font-medium text-[#5B685E]">{storeAddress}</p>
        )}
        <h1 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-balance text-[#18221B] sm:text-4xl">
          Retail or Wholesale?
        </h1>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 sm:mt-8 sm:gap-4">
        {/* Retail */}
        <button
          type="button"
          onClick={() => onSelect('retail')}
          className="group flex flex-col justify-between rounded-2xl border border-[#1F5E3B] bg-[#1F5E3B] p-4 text-left text-white transition-all duration-150 hover:-translate-y-0.5 hover:bg-[#17472C] focus-visible:ring-2 focus-visible:ring-[#1F5E3B] focus-visible:ring-offset-2 focus-visible:outline-none motion-reduce:transition-none sm:p-6"
        >
          <div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 text-white sm:h-11 sm:w-11">
              <ShoppingBag className="h-5 w-5 stroke-[1.9]" />
            </div>
            <h2 className="mt-4 font-display text-lg font-bold tracking-tight text-white sm:mt-5 sm:text-2xl">
              Retail
            </h2>
            <p className="mt-1 text-xs leading-snug text-white/80 tabular-nums sm:text-sm">
              Regular prices · {retailItemCount} items
            </p>
          </div>

          <div className="mt-5 flex items-center justify-between border-t border-white/20 pt-3 text-xs font-semibold text-white sm:mt-6 sm:pt-4 sm:text-sm">
            <span>Continue</span>
            <ArrowRight className="h-4 w-4 shrink-0 transition-transform duration-150 group-hover:translate-x-1" />
          </div>
        </button>

        {/* Wholesale */}
        <button
          type="button"
          onClick={() => onSelect('wholesale')}
          className="group flex flex-col justify-between rounded-2xl border border-[#DCE2D7] bg-white p-4 text-left transition-all duration-150 hover:-translate-y-0.5 hover:border-[#1F5E3B] focus-visible:ring-2 focus-visible:ring-[#1F5E3B] focus-visible:ring-offset-2 focus-visible:outline-none motion-reduce:transition-none sm:p-6"
        >
          <div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F1F3EE] text-[#18221B] transition-colors group-hover:bg-[#E7F0EA] group-hover:text-[#1F5E3B] sm:h-11 sm:w-11">
              <Boxes className="h-5 w-5 stroke-[1.9]" />
            </div>
            <h2 className="mt-4 font-display text-lg font-bold tracking-tight text-[#18221B] sm:mt-5 sm:text-2xl">
              Wholesale
            </h2>
            <p className="mt-1 text-xs leading-snug text-[#5B685E] tabular-nums sm:text-sm">
              Bulk prices · {wholesaleItemCount} items
            </p>
          </div>

          <div className="mt-5 flex items-center justify-between border-t border-[#E2E6DC] pt-3 text-xs font-semibold text-[#18221B] transition-colors group-hover:text-[#1F5E3B] sm:mt-6 sm:pt-4 sm:text-sm">
            <span>Continue</span>
            <ArrowRight className="h-4 w-4 shrink-0 transition-transform duration-150 group-hover:translate-x-1" />
          </div>
        </button>
      </div>
    </main>
  );
}
