import {useMemo, useState} from 'react';
import {
  CheckCircle2,
  Image as ImageIcon,
  PlusCircle,
  ReceiptText,
  Search,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import {PaymentMethod, ReceiptData} from '../types/kiosk';
import {
  formatPeso,
  formatReceiptDateTime,
  getCustomerTypeLabel,
  getRecentUnpaidForLatestReceipt,
} from '../utils/formatters';
import {ConfirmDialog} from './ConfirmDialog';

interface ReceiptHistoryViewProps {
  receipts: ReceiptData[];
  onOpenReceipt: (receipt: ReceiptData) => void;
  onPayBalance: (receiptNumber: string, amount: number, method: PaymentMethod) => void;
  onAttachRecentBalance: (receiptNumber: string) => void;
  onClearHistory: () => void;
}

type BalanceFilter = 'all' | 'balance' | 'paid';

export function ReceiptHistoryView({
  receipts,
  onOpenReceipt,
  onPayBalance,
  onAttachRecentBalance,
  onClearHistory,
}: ReceiptHistoryViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<BalanceFilter>('all');
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [attachTarget, setAttachTarget] = useState<{
    receipt: ReceiptData;
    olderUnpaid: ReceiptData[];
    addedTotal: number;
  } | null>(null);

  // Pay Balance Modal State
  const [payTarget, setPayTarget] = useState<ReceiptData | null>(null);
  const [payAmountStr, setPayAmountStr] = useState('');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('Cash');
  const [confirmPayOpen, setConfirmPayOpen] = useState(false);
  const [notice, setNotice] = useState('');

  const receiptsWithBalanceCount = useMemo(
    () => receipts.filter((r) => (r.balanceDue ?? 0) > 0).length,
    [receipts]
  );

  const filteredReceipts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return receipts.filter((r) => {
      const bal = r.balanceDue ?? 0;
      const matchesStatus =
        statusFilter === 'all' ||
        (statusFilter === 'balance' && bal > 0) ||
        (statusFilter === 'paid' && bal <= 0);
      if (!matchesStatus) return false;
      if (!q) return true;
      const tierLabel = getCustomerTypeLabel(r.customerType ?? 'retail').toLowerCase();
      return (
        r.receiptNumber.toLowerCase().includes(q) ||
        r.customerName.toLowerCase().includes(q) ||
        r.paymentMethod.toLowerCase().includes(q) ||
        tierLabel.includes(q) ||
        r.items.some((item) => item.name.toLowerCase().includes(q))
      );
    });
  }, [receipts, searchQuery, statusFilter]);

  const totalCollected = useMemo(
    () => receipts.reduce((sum, r) => sum + (r.amountPaid ?? r.total), 0),
    [receipts]
  );

  const totalOutstandingBalance = useMemo(
    () => receipts.reduce((sum, r) => sum + (r.balanceDue ?? 0), 0),
    [receipts]
  );

  const avgOrder = receipts.length > 0 ? totalCollected / receipts.length : 0;

  const openPayModal = (receipt: ReceiptData) => {
    setPayTarget(receipt);
    setPayAmountStr(String(receipt.balanceDue ?? 0));
    setPayMethod('Cash');
    setConfirmPayOpen(false);
  };

  const targetMaxBalance = payTarget?.balanceDue ?? 0;
  const parsedPayAmount = parseFloat(payAmountStr);
  const clampedPayAmount =
    Number.isNaN(parsedPayAmount) || parsedPayAmount <= 0
      ? 0
      : Math.min(targetMaxBalance, Math.round(parsedPayAmount * 100) / 100);
  const remainingAfterPay = Math.max(0, Math.round((targetMaxBalance - clampedPayAmount) * 100) / 100);

  return (
    <section className="mx-auto max-w-6xl space-y-5 px-4 py-6 sm:space-y-6 sm:px-6 sm:py-8 lg:px-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#18221B] sm:text-3xl">
            Receipt History &amp; Balances
          </h1>
          <p className="mt-1 text-sm text-[#5B685E]">
            Reopen any receipt as a picture or record payments for customers with remaining balances.
          </p>
        </div>

        {receipts.length > 0 && (
          <button
            type="button"
            onClick={() => setConfirmClearOpen(true)}
            className="inline-flex items-center gap-2 self-start rounded-xl border border-[#DCE2D7] bg-white px-4 py-2.5 text-xs font-semibold text-[#5B685E] transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700 sm:self-auto"
          >
            <Trash2 className="h-4 w-4" />
            <span>Clear History</span>
          </button>
        )}
      </div>

      {notice && (
        <div className="flex items-center gap-2 rounded-xl border border-[#C6DFCD] bg-[#EEF6F0] px-4 py-3 text-sm font-medium text-[#1F5E3B]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Summary Strip */}
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-[#E2E6DC] bg-[#E2E6DC] lg:grid-cols-4">
        <div className="bg-white p-4 sm:p-5">
          <p className="text-xs font-medium text-[#5B685E]">Collected Sales</p>
          <p className="mt-1.5 font-mono text-xl font-bold text-[#1F5E3B] tabular-nums sm:text-2xl">
            {formatPeso(totalCollected)}
          </p>
        </div>
        <div className="bg-white p-4 sm:p-5">
          <p className="text-xs font-medium text-[#5B685E]">
            Unpaid ({receiptsWithBalanceCount})
          </p>
          <p
            className={`mt-1.5 font-mono text-xl font-bold tabular-nums sm:text-2xl ${
              totalOutstandingBalance > 0 ? 'text-amber-800' : 'text-[#18221B]'
            }`}
          >
            {formatPeso(totalOutstandingBalance)}
          </p>
        </div>
        <div className="bg-white p-4 sm:p-5">
          <p className="text-xs font-medium text-[#5B685E]">Total Receipts</p>
          <p className="mt-1.5 font-mono text-xl font-bold text-[#18221B] tabular-nums sm:text-2xl">
            {receipts.length}
          </p>
        </div>
        <div className="bg-white p-4 sm:p-5">
          <p className="text-xs font-medium text-[#5B685E]">Average Order</p>
          <p className="mt-1.5 font-mono text-xl font-bold text-[#18221B] tabular-nums sm:text-2xl">
            {formatPeso(avgOrder)}
          </p>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="no-scrollbar flex w-full flex-nowrap items-center gap-1 overflow-x-auto rounded-xl bg-[#EAEEDE] p-1 sm:w-auto sm:overflow-visible">
          {[
            {id: 'all', label: `All (${receipts.length})`},
            {id: 'balance', label: `With Balance (${receiptsWithBalanceCount})`},
            {id: 'paid', label: `Paid (${receipts.length - receiptsWithBalanceCount})`},
          ].map((tab) => {
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id as BalanceFilter)}
                className={`min-h-[38px] flex-1 rounded-lg px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors sm:flex-none ${
                  active
                    ? 'bg-white text-[#18221B] shadow-xs'
                    : 'text-[#5B685E] hover:text-[#18221B]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#5B685E]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search receipt #, customer, or item..."
            className="min-h-[42px] w-full rounded-xl border border-[#DCE2D7] bg-white py-2.5 pr-4 pl-10 text-base text-[#18221B] placeholder:text-[#5B685E]/70 focus:border-[#1F5E3B] focus:outline-none sm:text-sm"
          />
        </div>
      </div>

      {/* Receipts List */}
      {filteredReceipts.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-[#E2E6DC] bg-white px-6 py-16 text-center">
          <ReceiptText className="mb-3 h-10 w-10 text-[#5B685E]/50" />
          <p className="font-display text-lg font-semibold text-[#18221B]">
            {receipts.length === 0 ? 'No receipts recorded yet' : 'No matching receipts found'}
          </p>
          <p className="mt-1 max-w-sm text-sm text-[#5B685E]">
            {receipts.length === 0
              ? 'Once an order is completed in the kiosk, a copy will appear here so you can save it as a picture anytime.'
              : 'Try a different filter, receipt number, or customer name.'}
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-[#E2E6DC] bg-white">
          <div className="divide-y divide-[#E2E6DC]">
            {filteredReceipts.map((receipt) => {
              const {date, time} = formatReceiptDateTime(receipt.createdAtIso);
              const itemSummary = receipt.items.map((i) => i.name).join(', ');
              const bal = receipt.balanceDue ?? 0;
              const paidAmt = receipt.amountPaid ?? receipt.total;
              const olderUnpaid = getRecentUnpaidForLatestReceipt(receipt, receipts);
              const olderUnpaidTotal =
                Math.round(
                  olderUnpaid.reduce((sum, r) => sum + (r.balanceDue ?? 0), 0) * 100
                ) / 100;

              return (
                <div
                  key={receipt.receiptNumber}
                  className="flex flex-col justify-between gap-3.5 p-4 transition-colors hover:bg-[#F8F9F6] sm:flex-row sm:items-center sm:gap-4 sm:p-5"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#5B685E]">
                      <span className="font-mono font-semibold text-[#18221B] tabular-nums">
                        {receipt.receiptNumber}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{date} {time}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          receipt.customerType === 'wholesale'
                            ? 'font-semibold text-[#1F5E3B]'
                            : undefined
                        }
                      >
                        {getCustomerTypeLabel(receipt.customerType ?? 'retail')}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{receipt.paymentMethod}</span>
                      <span aria-hidden="true">·</span>
                      {bal > 0 ? (
                        <span className="font-semibold text-amber-800">
                          Balance: {formatPeso(bal)}
                        </span>
                      ) : receipt.carriedOverToReceipt ? (
                        <span className="font-medium text-[#5B685E]">
                          Carried to {receipt.carriedOverToReceipt}
                        </span>
                      ) : (
                        <span className="font-semibold text-[#1F5E3B]">Paid</span>
                      )}
                      {receipt.carriedFromReceipts && receipt.carriedFromReceipts.length > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-medium text-amber-800">
                            Includes {receipt.carriedFromReceipts.join(', ')}
                          </span>
                        </>
                      )}
                    </div>
                    <p className="text-sm font-semibold text-[#18221B]">
                      {receipt.customerName || 'Walk-in Customer'}
                    </p>
                    <p className="truncate text-xs text-[#5B685E]">
                      {receipt.items.length} {receipt.items.length === 1 ? 'item' : 'items'}: {itemSummary}
                    </p>
                  </div>

                  <div className="flex flex-col items-stretch justify-between gap-2.5 sm:flex-row sm:items-center sm:justify-end sm:gap-3">
                    <div className="flex items-baseline justify-between gap-2 sm:block sm:text-right">
                      <p className="font-mono text-base font-bold text-[#1F5E3B] tabular-nums">
                        {formatPeso(receipt.total)}
                      </p>
                      {bal > 0 && (
                        <p className="font-mono text-[11px] font-medium text-[#5B685E] tabular-nums">
                          Paid {formatPeso(paidAmt)}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {olderUnpaidTotal > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            setAttachTarget({
                              receipt,
                              olderUnpaid,
                              addedTotal: olderUnpaidTotal,
                            })
                          }
                          className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900 transition-colors hover:bg-amber-100 sm:flex-none sm:px-3.5"
                        >
                          <PlusCircle className="h-3.5 w-3.5 shrink-0" />
                          <span>Add Balance ({formatPeso(olderUnpaidTotal)})</span>
                        </button>
                      )}

                      {bal > 0 && (
                        <button
                          type="button"
                          onClick={() => openPayModal(receipt)}
                          className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-amber-700 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-amber-800 sm:flex-none sm:px-3.5"
                        >
                          <Wallet className="h-3.5 w-3.5 shrink-0" />
                          <span>Pay Balance</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => onOpenReceipt(receipt)}
                        className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-[#DCE2D7] bg-white px-4 py-2 text-xs font-semibold text-[#18221B] transition-colors hover:border-[#1F5E3B] hover:bg-[#1F5E3B] hover:text-white sm:flex-none"
                      >
                        <ImageIcon className="h-4 w-4 shrink-0" />
                        <span>View Picture</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Pay Balance Modal */}
      {payTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#18221B]/55 p-3 backdrop-blur-[2px] sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pay-balance-title"
        >
          <div className="flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-[#DCE2D7] bg-white shadow-2xl">
            <div className="flex shrink-0 items-center justify-between border-b border-[#E2E6DC] px-4 py-3.5 sm:px-6 sm:py-4">
              <div className="min-w-0 pr-2">
                <h2 id="pay-balance-title" className="font-display text-lg font-bold text-[#18221B]">
                  Record Balance Payment
                </h2>
                <p className="truncate text-xs text-[#5B685E]">
                  {payTarget.receiptNumber} · {payTarget.customerName || 'Walk-in Customer'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPayTarget(null)}
                aria-label="Close"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E2E6DC] bg-white text-[#5B685E] hover:bg-[#F8F9F6] hover:text-[#18221B]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
              <div className="flex items-center justify-between rounded-xl border border-[#E2E6DC] bg-[#F8F9F6] px-4 py-3 text-sm">
                <span className="font-medium text-[#5B685E]">Current Remaining Balance</span>
                <span className="font-mono text-base font-bold text-amber-800 tabular-nums">
                  {formatPeso(targetMaxBalance)}
                </span>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label htmlFor="balance-pay-amount" className="text-xs font-semibold text-[#5B685E]">
                    Payment Amount (₱)
                  </label>
                  <button
                    type="button"
                    onClick={() => setPayAmountStr(String(targetMaxBalance))}
                    className="text-xs font-semibold text-[#1F5E3B] hover:underline"
                  >
                    Pay Full ({formatPeso(targetMaxBalance)})
                  </button>
                </div>
                <input
                  id="balance-pay-amount"
                  type="number"
                  min="0"
                  max={targetMaxBalance}
                  step="any"
                  value={payAmountStr}
                  onFocus={(e) => e.target.select()}
                  onChange={(e) => setPayAmountStr(e.target.value)}
                  className="w-full rounded-xl border border-[#DCE2D7] bg-[#F8F9F6] px-3.5 py-2.5 font-mono text-base font-bold text-[#18221B] tabular-nums focus:border-[#1F5E3B] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <p className="mb-1.5 text-xs font-semibold text-[#5B685E]">Payment Method</p>
                <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-[#EAEEDE] p-1">
                  {(['Cash', 'GCash', 'Maya'] as PaymentMethod[]).map((method) => (
                    <button
                      key={method}
                      type="button"
                      onClick={() => setPayMethod(method)}
                      className={`min-h-[38px] rounded-lg text-xs font-semibold transition-colors ${
                        payMethod === method
                          ? 'bg-white text-[#18221B] shadow-xs'
                          : 'text-[#5B685E] hover:text-[#18221B]'
                      }`}
                    >
                      {method}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-[#E2E6DC] pt-3 text-xs">
                <span className="font-medium text-[#5B685E]">Remaining Balance After Payment</span>
                <span
                  className={`font-mono text-sm font-bold tabular-nums ${
                    remainingAfterPay > 0 ? 'text-amber-800' : 'text-[#1F5E3B]'
                  }`}
                >
                  {formatPeso(remainingAfterPay)}
                </span>
              </div>
            </div>

            <div className="flex shrink-0 flex-col-reverse items-stretch justify-end gap-2 border-t border-[#E2E6DC] bg-[#F8F9F6] px-4 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:flex-row sm:items-center sm:gap-2.5 sm:px-6 sm:py-4">
              <button
                type="button"
                onClick={() => setPayTarget(null)}
                className="min-h-[42px] w-full rounded-xl border border-[#DCE2D7] bg-white px-4 py-2 text-xs font-semibold text-[#5B685E] hover:bg-[#EFF2EC] hover:text-[#18221B] sm:w-auto"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={clampedPayAmount <= 0}
                onClick={() => setConfirmPayOpen(true)}
                className="min-h-[42px] w-full rounded-xl bg-[#1F5E3B] px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#17472C] disabled:cursor-not-allowed disabled:bg-[#B8C4BA] sm:w-auto"
              >
                Record Payment
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Balance Payment */}
      <ConfirmDialog
        open={confirmPayOpen && Boolean(payTarget)}
        title="Confirm Balance Payment?"
        description={`Record a ${payMethod} payment of ${formatPeso(clampedPayAmount)} for ${payTarget?.customerName || 'Walk-in Customer'}?`}
        confirmLabel="Yes, Record Payment"
        cancelLabel="Back"
        tone="primary"
        details={
          payTarget
            ? [
                {label: 'Receipt No.', value: payTarget.receiptNumber},
                {label: 'Amount Paid Now', value: formatPeso(clampedPayAmount)},
                {label: 'Payment Method', value: payMethod},
                {label: 'Remaining Balance', value: formatPeso(remainingAfterPay)},
              ]
            : undefined
        }
        onCancel={() => setConfirmPayOpen(false)}
        onConfirm={() => {
          if (!payTarget || clampedPayAmount <= 0) return;
          const rNum = payTarget.receiptNumber;
          onPayBalance(rNum, clampedPayAmount, payMethod);
          setConfirmPayOpen(false);
          setPayTarget(null);
          setNotice(
            remainingAfterPay === 0
              ? `Balance for ${rNum} is now fully paid!`
              : `Recorded ${formatPeso(clampedPayAmount)} payment for ${rNum}. Remaining balance: ${formatPeso(remainingAfterPay)}.`
          );
          setTimeout(() => setNotice(''), 4000);
        }}
      />

      <ConfirmDialog
        open={Boolean(attachTarget)}
        title="Add Recent Balance to Latest Receipt?"
        description={
          attachTarget
            ? `Carry ${formatPeso(attachTarget.addedTotal)} of unpaid balance into ${attachTarget.receipt.receiptNumber}? The older unpaid receipt(s) will be marked as carried over.`
            : ''
        }
        confirmLabel="Yes, Add to Latest Receipt"
        cancelLabel="Cancel"
        tone="primary"
        details={
          attachTarget
            ? [
                {label: 'Latest Receipt', value: attachTarget.receipt.receiptNumber},
                {label: 'Customer', value: attachTarget.receipt.customerName},
                {
                  label: 'Recent Unpaid Receipt(s)',
                  value: attachTarget.olderUnpaid
                    .map((r) => `${r.receiptNumber} (${formatPeso(r.balanceDue ?? 0)})`)
                    .join(', '),
                },
                {label: 'Balance Added', value: `+${formatPeso(attachTarget.addedTotal)}`},
                {
                  label: 'New Total Due',
                  value: formatPeso(attachTarget.receipt.total + attachTarget.addedTotal),
                },
                {
                  label: 'New Remaining Balance',
                  value: formatPeso(
                    (attachTarget.receipt.balanceDue ?? 0) + attachTarget.addedTotal
                  ),
                },
              ]
            : undefined
        }
        onCancel={() => setAttachTarget(null)}
        onConfirm={() => {
          if (!attachTarget) return;
          const rNum = attachTarget.receipt.receiptNumber;
          const added = attachTarget.addedTotal;
          onAttachRecentBalance(rNum);
          setAttachTarget(null);
          setNotice(`Added ${formatPeso(added)} recent balance to latest receipt ${rNum}.`);
          setTimeout(() => setNotice(''), 4000);
        }}
      />

      <ConfirmDialog
        open={confirmClearOpen}
        title="Clear Receipt History?"
        description="This will permanently delete all saved receipts and balances from this browser."
        confirmLabel="Yes, Clear All"
        cancelLabel="Cancel"
        tone="danger"
        details={[
          {label: 'Total Receipts', value: String(receipts.length)},
          {label: 'Collected Sales', value: formatPeso(totalCollected)},
          {label: 'Unpaid Balances', value: formatPeso(totalOutstandingBalance)},
        ]}
        onCancel={() => setConfirmClearOpen(false)}
        onConfirm={() => {
          onClearHistory();
          setConfirmClearOpen(false);
        }}
      />
    </section>
  );
}
