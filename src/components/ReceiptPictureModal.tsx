import {useEffect, useState} from 'react';
import {createPortal} from 'react-dom';
import {Check, Copy, Download, Image as ImageIcon, PlusCircle, Printer, X} from 'lucide-react';
import {ReceiptData} from '../types/kiosk';
import {generateReceiptBlob, generateReceiptImageUrl} from '../utils/receiptCanvas';
import {
  formatPeso,
  formatQuantityLabel,
  formatReceiptDateTime,
  formatUnitPrice,
  getCustomerTypeLabel,
} from '../utils/formatters';
import {ConfirmDialog} from './ConfirmDialog';

interface ReceiptPictureModalProps {
  receipt: ReceiptData | null;
  recentUnpaidReceipts?: ReceiptData[];
  onClose: () => void;
  onNewOrder?: () => void;
  onUpdateCustomerName?: (receiptNumber: string, customerName: string) => void;
  onAttachRecentBalance?: (receiptNumber: string) => void;
}

export function ReceiptPictureModal({
  receipt,
  recentUnpaidReceipts = [],
  onClose,
  onNewOrder,
  onUpdateCustomerName,
  onAttachRecentBalance,
}: ReceiptPictureModalProps) {
  const [previewMode, setPreviewMode] = useState<'paper' | 'picture'>('picture');
  const [imageUrl, setImageUrl] = useState<string>('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [confirmAttachOpen, setConfirmAttachOpen] = useState(false);

  useEffect(() => {
    if (!receipt) {
      setImageUrl('');
      return;
    }

    let cancelled = false;
    setIsGenerating(true);
    setStatusMessage('');

    generateReceiptImageUrl(receipt, 'image/png')
      .then((url) => {
        if (!cancelled) {
          setImageUrl(url);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setStatusMessage('An error occurred while generating the image.');
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsGenerating(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [receipt]);

  if (!receipt) return null;

  const {date, time} = formatReceiptDateTime(receipt.createdAtIso);
  const carriedFrom = receipt.carriedFromReceipts ?? [];
  const prevBalanceLabel =
    carriedFrom.length === 1
      ? `Prev. Balance (${carriedFrom[0]})`
      : carriedFrom.length > 1
        ? `Prev. Balance (${carriedFrom.length} receipts)`
        : 'Previous Balance';
  const recentUnpaidTotal =
    Math.round(recentUnpaidReceipts.reduce((sum, r) => sum + (r.balanceDue ?? 0), 0) * 100) /
    100;

  const handleDownload = async (format: 'png' | 'jpg') => {
    try {
      const mimeType = format === 'png' ? 'image/png' : 'image/jpeg';
      const dataUrl =
        format === 'png' && imageUrl
          ? imageUrl
          : await generateReceiptImageUrl(receipt, mimeType);
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `receipt-${receipt.receiptNumber}.${format}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setStatusMessage(`Downloaded ${format.toUpperCase()} receipt picture.`);
    } catch {
      setStatusMessage('Could not download the picture. Please try again.');
    }
  };

  const handleCopyImage = async () => {
    try {
      if (!navigator.clipboard || typeof ClipboardItem === 'undefined') {
        setStatusMessage('Your browser does not support copying images. Please use Download.');
        return;
      }
      const blob = await generateReceiptBlob(receipt, 'image/png');
      await navigator.clipboard.write([new ClipboardItem({'image/png': blob})]);
      setStatusMessage('Receipt picture copied! You can paste it in Messenger or Viber.');
    } catch {
      setStatusMessage('Could not copy to clipboard. You can download as PNG or JPG.');
    }
  };

  const handlePrint = () => {
    try {
      window.print();
    } catch {
      setStatusMessage('Printing is not supported in this browser. Please download as PNG or JPG instead.');
    }
  };

  const receiptPaperContent = (
    <>
      <div className="border-b border-dashed border-[#D4DBD2] pb-4 text-center">
        <p className="font-display text-xl font-bold">{receipt.storeName}</p>
        <p className="mt-1 text-xs text-[#5B685E]">{receipt.storeAddress}</p>
        <p className="text-xs text-[#5B685E]">Tel: {receipt.storeContact}</p>
      </div>

      <div className="space-y-1.5 border-b border-dashed border-[#D4DBD2] py-4 text-xs">
        <div className="flex flex-wrap justify-between gap-x-2">
          <span className="text-[#5B685E]">Receipt No.</span>
          <span className="font-mono font-semibold tabular-nums">{receipt.receiptNumber}</span>
        </div>
        <div className="flex flex-wrap justify-between gap-x-2">
          <span className="text-[#5B685E]">Date &amp; Time</span>
          <span className="font-mono tabular-nums">{date} · {time}</span>
        </div>
        <div className="flex flex-wrap justify-between gap-x-2">
          <span className="text-[#5B685E]">Paid Via</span>
          <span className="font-semibold">{receipt.paymentMethod}</span>
        </div>
        <div className="flex flex-wrap justify-between gap-x-2">
          <span className="text-[#5B685E]">Price Tier</span>
          <span className="font-semibold">
            {getCustomerTypeLabel(receipt.customerType ?? 'retail')}
          </span>
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-x-2 rounded-lg bg-[#F3F6F1] px-2.5 py-2">
          <span className="text-[11px] font-semibold text-[#5B685E]">CUSTOMER</span>
          <span className="break-words text-sm font-bold text-[#18221B]">
            {receipt.customerName || 'Walk-in Customer'}
          </span>
        </div>
      </div>

      <div className="space-y-3 border-b border-dashed border-[#D4DBD2] py-4">
        {receipt.items.map((item, idx) => (
          <div key={`${item.name}-${idx}`} className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="break-words text-sm font-semibold">{item.name}</p>
              <p className="font-mono text-xs text-[#5B685E] tabular-nums">
                {formatQuantityLabel(item.quantity, item.unit)} x {formatUnitPrice(item.unitPrice, item.unit)}
              </p>
            </div>
            <p className="shrink-0 font-mono text-sm font-semibold tabular-nums">
              {formatPeso(item.lineTotal)}
            </p>
          </div>
        ))}
      </div>

      <div className="space-y-2 pt-4 text-sm">
        <div className="flex justify-between text-[#5B685E]">
          <span>Subtotal</span>
          <span className="font-mono tabular-nums">{formatPeso(receipt.subtotal)}</span>
        </div>
        {receipt.discountAmount > 0 && (
          <div className="flex justify-between text-[#1F5E3B]">
            <span>Discount</span>
            <span className="font-mono tabular-nums">-{formatPeso(receipt.discountAmount)}</span>
          </div>
        )}
        {(receipt.previousBalance ?? 0) > 0 && (
          <div className="flex justify-between text-amber-800">
            <span>{prevBalanceLabel}</span>
            <span className="font-mono tabular-nums">
              +{formatPeso(receipt.previousBalance ?? 0)}
            </span>
          </div>
        )}
        <div className="flex justify-between rounded-lg bg-[#F1F3EE] px-3 py-2.5 font-bold">
          <span>{(receipt.previousBalance ?? 0) > 0 ? 'TOTAL DUE' : 'TOTAL AMOUNT'}</span>
          <span className="font-mono text-base text-[#1F5E3B] tabular-nums">
            {formatPeso(receipt.total)}
          </span>
        </div>
        {(receipt.balanceDue ?? 0) > 0 ? (
          <div className="space-y-1.5 pt-1 text-xs">
            <div className="flex justify-between text-[#5B685E]">
              <span>Amount Paid ({receipt.paymentMethod})</span>
              <span className="font-mono font-semibold text-[#18221B] tabular-nums">
                {formatPeso(receipt.amountPaid ?? 0)}
              </span>
            </div>
            <div className="flex justify-between rounded-lg bg-amber-50 px-2.5 py-2 font-bold text-amber-900">
              <span>REMAINING BALANCE</span>
              <span className="font-mono tabular-nums">
                {formatPeso(receipt.balanceDue ?? 0)}
              </span>
            </div>
          </div>
        ) : (
          <>
            {receipt.paymentMethod === 'Cash' && (
              <div className="space-y-1 pt-1 text-xs">
                <div className="flex justify-between text-[#5B685E]">
                  <span>Cash Tendered</span>
                  <span className="font-mono tabular-nums">{formatPeso(receipt.cashTendered)}</span>
                </div>
                <div className="flex justify-between font-semibold">
                  <span>Change</span>
                  <span className="font-mono tabular-nums">{formatPeso(receipt.changeAmount)}</span>
                </div>
              </div>
            )}
            {(receipt.balancePayments?.length ?? 0) > 0 && (
              <div className="flex justify-between pt-1 text-xs font-semibold text-[#1F5E3B]">
                <span>Remaining Balance</span>
                <span className="font-mono tabular-nums">₱0.00 (SETTLED)</span>
              </div>
            )}
          </>
        )}
      </div>

      <div className="mt-5 border-t border-dashed border-[#D4DBD2] pt-4 text-center text-xs text-[#5B685E]">
        <p className="font-semibold text-[#18221B]">Thank you for your purchase!</p>
        <p className="mt-0.5">Freshly harvested produce every day.</p>
      </div>
    </>
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#18221B]/55 p-2 backdrop-blur-[2px] sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="receipt-modal-title"
    >
      <div className="flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#DCE2D7] bg-[#F8F9F6] shadow-2xl">
        {/* Top Modal Bar */}
        <div className="flex shrink-0 flex-col gap-3 border-b border-[#E2E6DC] bg-white px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-4">
          <div className="flex items-start justify-between gap-3 sm:block">
            <div className="min-w-0">
              <h2 id="receipt-modal-title" className="font-display text-lg font-bold text-[#18221B] sm:text-xl">
                Receipt No. {receipt.receiptNumber}
              </h2>
              <p className="text-xs text-[#5B685E]">
                {date} · {time} · {getCustomerTypeLabel(receipt.customerType ?? 'retail')} · {receipt.paymentMethod}
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close receipt"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E2E6DC] bg-white text-[#5B685E] transition-colors hover:bg-[#F1F3EE] hover:text-[#18221B] sm:hidden"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="flex items-center gap-3">
            <div className="grid w-full grid-cols-2 items-center rounded-lg bg-[#EFF2EC] p-1 sm:flex sm:w-auto">
              <button
                type="button"
                onClick={() => setPreviewMode('picture')}
                className={`min-h-[36px] whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  previewMode === 'picture'
                    ? 'bg-white text-[#18221B] shadow-xs'
                    : 'text-[#5B685E] hover:text-[#18221B]'
                }`}
              >
                Picture Preview
              </button>
              <button
                type="button"
                onClick={() => setPreviewMode('paper')}
                className={`min-h-[36px] whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  previewMode === 'paper'
                    ? 'bg-white text-[#18221B] shadow-xs'
                    : 'text-[#5B685E] hover:text-[#18221B]'
                }`}
              >
                Detailed Text
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close receipt"
              className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#E2E6DC] bg-white text-[#5B685E] transition-colors hover:bg-[#F1F3EE] hover:text-[#18221B] sm:flex"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Content Split: Left Preview, Right Picture Export Actions */}
        <div className="grid min-h-0 flex-1 grid-cols-1 overflow-y-auto overscroll-contain lg:grid-cols-[1fr_340px]">
          {/* Preview Canvas */}
          <div className="flex items-start justify-center bg-[#E8ECE5] p-3 sm:p-6 lg:overflow-y-auto">
            {previewMode === 'picture' ? (
              <div className="flex w-full max-w-[440px] flex-col items-center">
                {isGenerating ? (
                  <div className="flex h-80 w-full flex-col items-center justify-center rounded-xl border border-[#D4DBD2] bg-white p-6 text-center sm:h-96 sm:p-8">
                    <ImageIcon className="mb-3 h-8 w-8 animate-pulse text-[#1F5E3B]" />
                    <p className="text-sm font-medium text-[#18221B]">Preparing receipt picture...</p>
                  </div>
                ) : imageUrl ? (
                  <img
                    src={imageUrl}
                    alt={`Receipt picture ${receipt.receiptNumber}`}
                    className="w-full rounded-xl border border-[#D4DBD2] shadow-md"
                  />
                ) : null}
              </div>
            ) : (
              <div
                id="printable-receipt-area"
                className="w-full max-w-[380px] rounded-xl border border-[#D4DBD2] bg-white p-4 text-[#18221B] shadow-md sm:p-6"
              >
                {receiptPaperContent}
              </div>
            )}
          </div>

          {/* Right Action Panel */}
          <div className="flex flex-col justify-between border-t border-[#E2E6DC] bg-white p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-6 lg:border-t-0 lg:border-l">
            <div className="space-y-5">
              <div>
                <h3 className="font-display text-lg font-bold text-[#18221B]">
                  Save Receipt as Picture
                </h3>
                <p className="mt-1 text-sm leading-relaxed text-[#5B685E]">
                  This receipt is rendered as a crisp, high-resolution image. Download it to your gallery or send it via Messenger, Viber, or SMS.
                </p>
              </div>

              {onUpdateCustomerName && (
                <div>
                  <label
                    htmlFor="receipt-customer-name"
                    className="mb-1.5 block text-xs font-semibold text-[#5B685E]"
                  >
                    Customer Name on Receipt
                  </label>
                  <input
                    id="receipt-customer-name"
                    type="text"
                    value={receipt.customerName === 'Walk-in Customer' ? '' : receipt.customerName}
                    onChange={(e) => onUpdateCustomerName(receipt.receiptNumber, e.target.value)}
                    placeholder="e.g. Maria Santos"
                    className="w-full rounded-xl border border-[#DCE2D7] bg-[#F8F9F6] px-3.5 py-2.5 text-base text-[#18221B] placeholder:text-[#5B685E]/60 focus:border-[#1F5E3B] focus:bg-white focus:outline-none sm:text-sm"
                  />
                </div>
              )}

              {recentUnpaidTotal > 0 && onAttachRecentBalance && (
                <div className="space-y-2 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-amber-900">Recent Unpaid Balance</span>
                    <span className="font-mono font-bold text-amber-900 tabular-nums">
                      {formatPeso(recentUnpaidTotal)}
                    </span>
                  </div>
                  <p className="text-[11px] leading-relaxed text-amber-800">
                    From {recentUnpaidReceipts.map((r) => r.receiptNumber).join(', ')}. Carry this balance into this latest receipt?
                  </p>
                  <button
                    type="button"
                    onClick={() => setConfirmAttachOpen(true)}
                    className="flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-lg bg-amber-800 px-3 py-2 text-center text-xs font-semibold text-white transition-colors hover:bg-amber-900"
                  >
                    <PlusCircle className="h-3.5 w-3.5 shrink-0" />
                    <span>Add {formatPeso(recentUnpaidTotal)} to This Receipt</span>
                  </button>
                </div>
              )}

              <div className="space-y-2.5 sm:space-y-3">
                <button
                  type="button"
                  onClick={() => handleDownload('png')}
                  disabled={isGenerating}
                  className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#1F5E3B] px-4 py-3 text-center text-sm font-semibold text-white transition-colors hover:bg-[#17472C] disabled:opacity-50"
                >
                  <Download className="h-4 w-4 shrink-0" />
                  <span>Download as PNG Picture</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleDownload('jpg')}
                  disabled={isGenerating}
                  className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-[#D4DBD2] bg-[#F8F9F6] px-4 py-3 text-center text-sm font-semibold text-[#18221B] transition-colors hover:bg-[#EFF2EC] disabled:opacity-50"
                >
                  <ImageIcon className="h-4 w-4 shrink-0 text-[#1F5E3B]" />
                  <span>Download JPG (Smaller)</span>
                </button>

                <button
                  type="button"
                  onClick={handleCopyImage}
                  disabled={isGenerating}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#D4DBD2] bg-white px-4 py-3 text-center text-sm font-semibold text-[#18221B] transition-colors hover:bg-[#F8F9F6] disabled:opacity-50"
                >
                  <Copy className="h-4 w-4 shrink-0 text-[#5B685E]" />
                  <span>Copy Picture</span>
                </button>

                <button
                  type="button"
                  onClick={handlePrint}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#E2E6DC] bg-white px-4 py-3 text-center text-sm font-medium text-[#5B685E] transition-colors hover:bg-[#F8F9F6] hover:text-[#18221B]"
                >
                  <Printer className="h-4 w-4 shrink-0" />
                  <span>Print Receipt</span>
                </button>
              </div>

              {statusMessage && (
                <div className="flex items-start gap-2 rounded-xl border border-[#C6DFCD] bg-[#EEF6F0] p-3 text-xs font-medium text-[#1F5E3B]">
                  <Check className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{statusMessage}</span>
                </div>
              )}
            </div>

            <div className="mt-6 border-t border-[#E2E6DC] pt-4">
              {onNewOrder ? (
                <button
                  type="button"
                  onClick={onNewOrder}
                  className="w-full rounded-xl bg-[#18221B] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#29382E]"
                >
                  New Customer / Next Order
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full rounded-xl bg-[#EFF2EC] px-4 py-3 text-sm font-semibold text-[#18221B] transition-colors hover:bg-[#E2E6DC]"
                >
                  Close
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmAttachOpen}
        title="Add Recent Balance to This Receipt?"
        description={`Carry ${formatPeso(recentUnpaidTotal)} from earlier unpaid receipt(s) into ${receipt.receiptNumber}? Older receipt(s) will be marked as carried over.`}
        confirmLabel="Yes, Add to Receipt"
        cancelLabel="Cancel"
        tone="primary"
        details={[
          {label: 'Latest Receipt', value: receipt.receiptNumber},
          {label: 'Customer', value: receipt.customerName || 'Walk-in Customer'},
          {
            label: 'From Receipt(s)',
            value: recentUnpaidReceipts
              .map((r) => `${r.receiptNumber} (${formatPeso(r.balanceDue ?? 0)})`)
              .join(', '),
          },
          {label: 'New Total Due', value: formatPeso(receipt.total + recentUnpaidTotal)},
          {
            label: 'New Remaining Balance',
            value: formatPeso((receipt.balanceDue ?? 0) + recentUnpaidTotal),
          },
        ]}
        onCancel={() => setConfirmAttachOpen(false)}
        onConfirm={() => {
          if (!onAttachRecentBalance) return;
          onAttachRecentBalance(receipt.receiptNumber);
          setConfirmAttachOpen(false);
          setStatusMessage(
            `Added ${formatPeso(recentUnpaidTotal)} recent balance and updated the receipt picture.`
          );
        }}
      />

      {typeof document !== 'undefined' &&
        createPortal(
          <div id="receipt-print-portal" aria-hidden="true">
            {previewMode === 'picture' && imageUrl ? (
              <img
                src={imageUrl}
                alt={`Receipt ${receipt.receiptNumber}`}
                className="receipt-print-image"
              />
            ) : (
              <div className="receipt-print-paper">{receiptPaperContent}</div>
            )}
          </div>,
          document.body
        )}
    </div>
  );
}
