import {ReceiptData} from '../types/kiosk';
import {
  formatPeso,
  formatQuantityLabel,
  formatReceiptDateTime,
  formatUnitPrice,
  getCustomerTypeLabel,
} from './formatters';

function drawSawtoothEdge(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  toothWidth: number,
  toothHeight: number,
  direction: 'top' | 'bottom'
) {
  const count = Math.floor(width / toothWidth);
  const actualTooth = width / count;
  ctx.beginPath();
  if (direction === 'top') {
    ctx.moveTo(x, y + toothHeight);
    for (let i = 0; i < count; i++) {
      const startX = x + i * actualTooth;
      ctx.lineTo(startX + actualTooth / 2, y);
      ctx.lineTo(startX + actualTooth, y + toothHeight);
    }
  } else {
    ctx.moveTo(x, y);
    for (let i = 0; i < count; i++) {
      const startX = x + i * actualTooth;
      ctx.lineTo(startX + actualTooth / 2, y + toothHeight);
      ctx.lineTo(startX + actualTooth, y);
    }
  }
  ctx.closePath();
}

function drawDashedLine(ctx: CanvasRenderingContext2D, x1: number, x2: number, y: number, color = '#D4DBD2') {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ctx.moveTo(x1, y);
  ctx.lineTo(x2, y);
  ctx.stroke();
  ctx.restore();
}

function drawBarcode(ctx: CanvasRenderingContext2D, code: string, centerX: number, topY: number, height: number) {
  let hash = 2166136261;
  for (let i = 0; i < code.length; i++) {
    hash ^= code.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  const bars: number[] = [];
  for (let i = 0; i < 42; i++) {
    hash ^= (i + 17) * 2654435761;
    hash = Math.imul(hash, 16777619);
    const width = (Math.abs(hash) % 3) + 1;
    bars.push(width);
  }

  const totalWidth = bars.reduce((sum, w) => sum + w * 2 + 2, 0);
  let cursorX = centerX - totalWidth / 2;

  ctx.save();
  ctx.fillStyle = '#18221B';
  bars.forEach((barW, idx) => {
    const w = barW * 1.6;
    if (idx % 2 === 0 || idx % 5 === 0) {
      ctx.fillRect(cursorX, topY, w, height);
    }
    cursorX += w + 2.4;
  });
  ctx.restore();
}

export async function renderReceiptToCanvas(receipt: ReceiptData): Promise<HTMLCanvasElement> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Continue with fallback fonts if font loading check fails
    }
  }

  const scale = 2;
  const canvasW = 540;
  const outerPadX = 32;
  const outerPadY = 32;
  const paperX = outerPadX;
  const paperW = canvasW - outerPadX * 2;
  const innerPadX = 30;
  const contentLeft = paperX + innerPadX;
  const contentRight = paperX + paperW - innerPadX;
  const toothH = 9;

  // Calculate dynamic height based on item count and optional discount/balance/cash rows
  const previousBalance = receipt.previousBalance ?? 0;
  const balanceDue = receipt.balanceDue ?? 0;
  const amountPaid = receipt.amountPaid ?? receipt.total;
  const hasDiscount = receipt.discountAmount > 0;
  const hasPreviousBalance = previousBalance > 0;
  const hasBalanceDue = balanceDue > 0;
  const hasCashDetails = receipt.paymentMethod === 'Cash' && !hasBalanceDue;
  const hasSettledNote = !hasBalanceDue && (receipt.balancePayments?.length ?? 0) > 0;

  const headerAndMetaHeight = 321;
  const itemsHeight = receipt.items.length * 46;
  const summaryHeight =
    24 + // dashed line -> subtotal
    24 + // subtotal row
    (hasDiscount ? 24 : 0) +
    (hasPreviousBalance ? 24 : 0) +
    38 + // TOTAL AMOUNT box
    (hasBalanceDue
      ? 22 + 42 // Amount Paid + REMAINING BALANCE box
      : hasCashDetails
        ? 20 + 24 + (hasSettledNote ? 22 : 0)
        : 24 + (hasSettledNote ? 22 : 0));
  const footerHeight = 22 + 50 + 17 + 30;
  const paperBodyHeight = headerAndMetaHeight + itemsHeight + summaryHeight + footerHeight;
  const canvasH = outerPadY * 2 + paperBodyHeight + toothH * 2;

  const canvas = document.createElement('canvas');
  canvas.width = canvasW * scale;
  canvas.height = canvasH * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Unable to initialize canvas context.');
  }

  ctx.scale(scale, scale);

  // Outer warm mineral frame
  ctx.fillStyle = '#E8ECE5';
  ctx.fillRect(0, 0, canvasW, canvasH);

  // Soft drop shadow behind receipt paper
  ctx.save();
  ctx.shadowColor = 'rgba(24, 34, 27, 0.10)';
  ctx.shadowBlur = 22;
  ctx.shadowOffsetY = 8;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(paperX, outerPadY + toothH, paperW, paperBodyHeight);
  ctx.restore();

  // Solid paper fill + sawtooth top/bottom
  const paperTop = outerPadY;
  const bodyTop = paperTop + toothH;
  const bodyBottom = bodyTop + paperBodyHeight;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(paperX, bodyTop, paperW, paperBodyHeight);

  drawSawtoothEdge(ctx, paperX, paperTop, paperW, 14, toothH, 'top');
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();

  drawSawtoothEdge(ctx, paperX, bodyBottom, paperW, 14, toothH, 'bottom');
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();

  let y = bodyTop + 34;

  // Store Leaf Emblem
  ctx.save();
  ctx.fillStyle = '#1F5E3B';
  ctx.beginPath();
  ctx.arc(canvasW / 2, y, 18, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(canvasW / 2 - 5, y + 6);
  ctx.quadraticCurveTo(canvasW / 2 - 4, y - 6, canvasW / 2 + 6, y - 7);
  ctx.quadraticCurveTo(canvasW / 2 + 6, y + 4, canvasW / 2 - 5, y + 6);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(canvasW / 2 - 5, y + 6);
  ctx.lineTo(canvasW / 2 + 2, y - 2);
  ctx.stroke();
  ctx.restore();

  y += 42;

  // Store Name
  ctx.fillStyle = '#18221B';
  ctx.textAlign = 'center';
  ctx.font = '700 22px "Bricolage Grotesque", "Plus Jakarta Sans", sans-serif';
  ctx.fillText(receipt.storeName, canvasW / 2, y);

  y += 20;
  ctx.fillStyle = '#5B685E';
  ctx.font = '500 11.5px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(receipt.storeAddress, canvasW / 2, y);

  y += 17;
  ctx.fillText(`Tel: ${receipt.storeContact}`, canvasW / 2, y);

  y += 22;
  drawDashedLine(ctx, contentLeft, contentRight, y);
  y += 24;

  // Receipt Meta
  const {date, time} = formatReceiptDateTime(receipt.createdAtIso);

  const drawMetaRow = (label: string, value: string, boldValue = false) => {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#5B685E';
    ctx.font = '500 12px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(label, contentLeft, y);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#18221B';
    ctx.font = boldValue
      ? '600 12px "JetBrains Mono", monospace'
      : '500 12px "JetBrains Mono", monospace';
    ctx.fillText(value, contentRight, y);
    y += 20;
  };

  drawMetaRow('Receipt No.', receipt.receiptNumber, true);
  drawMetaRow('Date & Time', `${date} · ${time}`);
  drawMetaRow('Price Tier', getCustomerTypeLabel(receipt.customerType ?? 'retail'), true);
  drawMetaRow(
    'Payment Status',
    hasBalanceDue ? (amountPaid > 0 ? 'PARTIAL' : 'BALANCE DUE') : 'PAID',
    true
  );

  y += 2;
  ctx.fillStyle = '#F3F6F1';
  ctx.fillRect(contentLeft - 8, y - 4, contentRight - contentLeft + 16, 32);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#5B685E';
  ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('CUSTOMER', contentLeft, y + 16);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#18221B';
  ctx.font = '700 13.5px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(receipt.customerName || 'Walk-in Customer', contentRight, y + 16);
  y += 38;

  drawDashedLine(ctx, contentLeft, contentRight, y);
  y += 22;

  // Table Headers
  ctx.textAlign = 'left';
  ctx.fillStyle = '#5B685E';
  ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('ITEM / QTY', contentLeft, y);
  ctx.textAlign = 'right';
  ctx.fillText('AMOUNT', contentRight, y);
  y += 20;

  // Items
  receipt.items.forEach((item) => {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#18221B';
    ctx.font = '600 13.5px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(item.name, contentLeft, y);

    ctx.textAlign = 'right';
    ctx.font = '600 13.5px "JetBrains Mono", monospace';
    ctx.fillText(formatPeso(item.lineTotal), contentRight, y);

    y += 17;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#5B685E';
    ctx.font = '400 11.5px "JetBrains Mono", monospace';
    const qtyLabel = formatQuantityLabel(item.quantity, item.unit);
    ctx.fillText(`${qtyLabel}  x  ${formatUnitPrice(item.unitPrice, item.unit)}`, contentLeft, y);
    y += 29;
  });

  drawDashedLine(ctx, contentLeft, contentRight, y);
  y += 24;

  // Subtotal
  ctx.textAlign = 'left';
  ctx.fillStyle = '#5B685E';
  ctx.font = '500 12.5px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Subtotal', contentLeft, y);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#18221B';
  ctx.font = '500 13px "JetBrains Mono", monospace';
  ctx.fillText(formatPeso(receipt.subtotal), contentRight, y);
  y += 24;

  if (hasDiscount) {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#1F5E3B';
    ctx.font = '500 12.5px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Discount', contentLeft, y);
    ctx.textAlign = 'right';
    ctx.font = '600 13px "JetBrains Mono", monospace';
    ctx.fillText(`-${formatPeso(receipt.discountAmount)}`, contentRight, y);
    y += 24;
  }

  if (hasPreviousBalance) {
    const carriedFrom = receipt.carriedFromReceipts ?? [];
    const prevBalLabel =
      carriedFrom.length === 1
        ? `Prev. Balance (${carriedFrom[0]})`
        : carriedFrom.length > 1
          ? `Prev. Balance (${carriedFrom.length} receipts)`
          : 'Previous Balance';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#92400E';
    ctx.font = '500 12.5px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(prevBalLabel, contentLeft, y);
    ctx.textAlign = 'right';
    ctx.font = '600 13px "JetBrains Mono", monospace';
    ctx.fillText(`+${formatPeso(previousBalance)}`, contentRight, y);
    y += 24;
  }

  // Highlighted Total Row
  ctx.fillStyle = '#F3F6F1';
  ctx.fillRect(contentLeft - 8, y - 20, contentRight - contentLeft + 16, 36);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#18221B';
  ctx.font = '700 15px "Bricolage Grotesque", "Plus Jakarta Sans", sans-serif';
  ctx.fillText(hasPreviousBalance ? 'TOTAL DUE' : 'TOTAL AMOUNT', contentLeft, y + 3);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#1F5E3B';
  ctx.font = '700 17px "JetBrains Mono", monospace';
  ctx.fillText(formatPeso(receipt.total), contentRight, y + 3);
  y += 38;

  if (hasBalanceDue) {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#5B685E';
    ctx.font = '500 12px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`Amount Paid (${receipt.paymentMethod})`, contentLeft, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#18221B';
    ctx.font = '600 12.5px "JetBrains Mono", monospace';
    ctx.fillText(formatPeso(amountPaid), contentRight, y);
    y += 22;

    // Remaining Balance Box
    ctx.fillStyle = '#FEF3C7';
    ctx.fillRect(contentLeft - 8, y - 16, contentRight - contentLeft + 16, 34);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#92400E';
    ctx.font = '700 13px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('REMAINING BALANCE', contentLeft, y + 5);
    ctx.textAlign = 'right';
    ctx.font = '700 15px "JetBrains Mono", monospace';
    ctx.fillText(formatPeso(balanceDue), contentRight, y + 5);
    y += 42;
  } else if (hasCashDetails) {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#5B685E';
    ctx.font = '500 12px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Cash Tendered', contentLeft, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#18221B';
    ctx.font = '500 12.5px "JetBrains Mono", monospace';
    ctx.fillText(formatPeso(receipt.cashTendered), contentRight, y);
    y += 20;

    ctx.textAlign = 'left';
    ctx.fillStyle = '#5B685E';
    ctx.font = '600 12.5px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Change', contentLeft, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#18221B';
    ctx.font = '700 13px "JetBrains Mono", monospace';
    ctx.fillText(formatPeso(receipt.changeAmount), contentRight, y);
    y += 24;
  } else {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#5B685E';
    ctx.font = '500 12px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`Paid (${receipt.paymentMethod})`, contentLeft, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#1F5E3B';
    ctx.font = '600 12.5px "JetBrains Mono", monospace';
    ctx.fillText('PAID', contentRight, y);
    y += 24;
  }

  if (hasSettledNote) {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#1F5E3B';
    ctx.font = '600 11.5px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Remaining Balance', contentLeft, y);
    ctx.textAlign = 'right';
    ctx.font = '700 12px "JetBrains Mono", monospace';
    ctx.fillText('₱0.00 (SETTLED)', contentRight, y);
    y += 22;
  }

  drawDashedLine(ctx, contentLeft, contentRight, y);
  y += 22;

  // Barcode & Footer
  drawBarcode(ctx, receipt.receiptNumber, canvasW / 2, y, 34);
  y += 50;

  ctx.textAlign = 'center';
  ctx.fillStyle = '#18221B';
  ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Thank you for your purchase!', canvasW / 2, y);

  y += 17;
  ctx.fillStyle = '#5B685E';
  ctx.font = '400 11px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Freshly harvested produce every day.', canvasW / 2, y);

  return canvas;
}

export async function generateReceiptImageUrl(
  receipt: ReceiptData,
  mimeType: 'image/png' | 'image/jpeg' = 'image/png'
): Promise<string> {
  const canvas = await renderReceiptToCanvas(receipt);
  return canvas.toDataURL(mimeType, mimeType === 'image/jpeg' ? 0.95 : undefined);
}

export async function generateReceiptBlob(
  receipt: ReceiptData,
  mimeType: 'image/png' | 'image/jpeg' = 'image/png'
): Promise<Blob> {
  const canvas = await renderReceiptToCanvas(receipt);
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error('Could not generate receipt image.'));
        }
      },
      mimeType,
      mimeType === 'image/jpeg' ? 0.95 : undefined
    );
  });
}
