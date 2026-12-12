import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';
import {
  buildUpiPayUri,
  DEFAULT_BUSINESS_NAME,
  formatDateShort,
  formatDateTime,
  formatINRPlain,
} from './ledgerMath';
import type { ClientCycleMetrics, ClientLedger, PaymentRecord } from '../types/ledger';

export interface GeneratePdfParams {
  client: ClientLedger;
  metrics: ClientCycleMetrics;
  payments: PaymentRecord[];
  businessName: string;
  upiId: string;
  customQrDataUrl?: string | null;
}

export async function generateDynamicUpiQrDataUrl(params: {
  upiId: string;
  businessName: string;
  amount: number;
  ledgerId: string;
}): Promise<string> {
  const uri = buildUpiPayUri(params);
  return QRCode.toDataURL(uri, {
    width: 360,
    margin: 1,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#0F172A',
      light: '#FFFFFF',
    },
  });
}

function getImageFormatFromDataUrl(dataUrl: string): 'PNG' | 'JPEG' | 'WEBP' {
  if (dataUrl.startsWith('data:image/png')) return 'PNG';
  if (dataUrl.startsWith('data:image/webp')) return 'WEBP';
  return 'JPEG';
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/**
 * Renders the exact "A" Apex Private Ledger emblem onto a high-DPI HTML5 canvas
 * so its dark slate background (#0F172A), crisp white triangle (#FFFFFF), and
 * Sky Blue accent (#0284C7) are preserved identically when exported or printed.
 */
function renderBrandLogoCanvasDataUrl(): string | null {
  if (typeof document === 'undefined') return null;
  const size = 256;
  const scale = size / 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.save();
  ctx.scale(scale, scale);

  // Dark slate rounded square background (#0F172A)
  drawRoundedRectPath(ctx, 0, 0, 512, 512, 112);
  ctx.fillStyle = '#0F172A';
  ctx.fill();

  // Subtle inner frame stroke (#1E293B)
  drawRoundedRectPath(ctx, 40, 40, 432, 432, 84);
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 6;
  ctx.stroke();

  // Crisp white geometric "A" triangle (#FFFFFF)
  ctx.beginPath();
  ctx.moveTo(256, 108);
  ctx.lineTo(382, 376);
  ctx.lineTo(326, 376);
  ctx.lineTo(256, 222);
  ctx.lineTo(186, 376);
  ctx.lineTo(130, 376);
  ctx.closePath();
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();

  // Sky Blue crossbar (#0284C7)
  ctx.beginPath();
  ctx.moveTo(204, 316);
  ctx.lineTo(308, 316);
  ctx.lineTo(286, 364);
  ctx.lineTo(226, 364);
  ctx.closePath();
  ctx.fillStyle = '#0284C7';
  ctx.fill();

  // Bottom ledger accent bar (#0284C7)
  drawRoundedRectPath(ctx, 148, 404, 216, 12, 6);
  ctx.fillStyle = '#0284C7';
  ctx.fill();

  ctx.restore();
  return canvas.toDataURL('image/png');
}

export async function downloadClientStatementPdf(params: GeneratePdfParams): Promise<void> {
  const { client, metrics, payments, upiId, customQrDataUrl } = params;
  const firmName = params.businessName.trim() || DEFAULT_BUSINESS_NAME;
  const generatedAt = formatDateTime(new Date().toISOString());

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = pdf.internal.pageSize.getWidth(); // 210mm
  const pageHeight = pdf.internal.pageSize.getHeight(); // 297mm
  const marginX = 16;
  const contentWidth = pageWidth - marginX * 2;

  // Top accent hairline bar
  pdf.setFillColor(2, 132, 199); // Sky Blue #0284C7
  pdf.rect(0, 0, pageWidth, 2.5, 'F');

  // Header band with canvas-rendered "A" brand icon (exact color preservation)
  let y = 16;
  const logoSizeMm = 11.5;
  const logoY = 10.6;
  const logoDataUrl = renderBrandLogoCanvasDataUrl();

  if (logoDataUrl) {
    pdf.addImage(logoDataUrl, 'PNG', marginX, logoY, logoSizeMm, logoSizeMm);
  } else {
    // Pure vector fallback with exact dark slate & white triangle colors
    pdf.setFillColor(15, 23, 42);
    pdf.roundedRect(marginX, logoY, logoSizeMm, logoSizeMm, 2.2, 2.2, 'F');
    pdf.setFillColor(255, 255, 255);
    pdf.triangle(
      marginX + logoSizeMm * 0.5,
      logoY + logoSizeMm * 0.21,
      marginX + logoSizeMm * 0.25,
      logoY + logoSizeMm * 0.74,
      marginX + logoSizeMm * 0.75,
      logoY + logoSizeMm * 0.74,
      'F'
    );
    pdf.setFillColor(2, 132, 199);
    pdf.rect(marginX + logoSizeMm * 0.36, logoY + logoSizeMm * 0.62, logoSizeMm * 0.28, logoSizeMm * 0.1, 'F');
  }

  const titleStartX = marginX + logoSizeMm + 3.5;
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(16.5);
  pdf.setTextColor(15, 23, 42); // #0F172A
  pdf.text(firmName, titleStartX, y);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9);
  pdf.setTextColor(100, 116, 139); // slate-500
  pdf.text('Private Credit & Repayment Statement', titleStartX, y + 5.2);

  // Right-aligned statement reference
  pdf.setFont('courier', 'bold');
  pdf.setFontSize(11);
  pdf.setTextColor(2, 132, 199);
  pdf.text(`LEDGER ID: ${client.ledgerId}`, pageWidth - marginX, y, { align: 'right' });

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.5);
  pdf.setTextColor(100, 116, 139);
  pdf.text(`Generated: ${generatedAt}`, pageWidth - marginX, y + 5.2, { align: 'right' });

  // Horizontal rule
  y += 11;
  pdf.setDrawColor(226, 232, 240);
  pdf.setLineWidth(0.4);
  pdf.line(marginX, y, pageWidth - marginX, y);

  // Client Details + Cycle Status row
  y += 8;
  pdf.setFillColor(248, 250, 252);
  pdf.setDrawColor(226, 232, 240);
  pdf.roundedRect(marginX, y, contentWidth, 30, 2, 2, 'FD');

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8.5);
  pdf.setTextColor(100, 116, 139);
  pdf.text('CLIENT ACCOUNT DETAILS', marginX + 5, y + 6.5);

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(12);
  pdf.setTextColor(15, 23, 42);
  pdf.text(client.fullName, marginX + 5, y + 13);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9);
  pdf.setTextColor(51, 65, 85);
  pdf.text(`Mobile: +91 ${client.mobile}`, marginX + 5, y + 19);
  if (client.email) {
    pdf.text(`Email: ${client.email}`, marginX + 5, y + 24.5);
  } else {
    pdf.text(`Repayment Mode: ${client.repaymentMode}`, marginX + 5, y + 24.5);
  }

  // Right side of client box
  const rightColX = marginX + contentWidth - 5;
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8.5);
  pdf.setTextColor(100, 116, 139);
  pdf.text('CYCLE TRACKER', rightColX, y + 6.5, { align: 'right' });

  const statusColor: [number, number, number] =
    metrics.stage === 'overdue'
      ? [220, 38, 38]
      : metrics.stage === 'due-today'
        ? [217, 119, 6]
        : metrics.stage === 'settled'
          ? [15, 23, 42]
          : [22, 163, 74];
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(10.5);
  pdf.setTextColor(statusColor[0], statusColor[1], statusColor[2]);
  pdf.text(metrics.stageLabel.replace('·', '-'), rightColX, y + 13, { align: 'right' });

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.5);
  pdf.setTextColor(71, 85, 105);
  pdf.text(`Disbursed: ${formatDateTime(client.disbursedAt)}`, rightColX, y + 19, { align: 'right' });
  pdf.text(
    `Scheduled Cycle: ${metrics.durationDays} ${metrics.durationDays === 1 ? 'Day' : 'Days'}  |  Due Date: ${formatDateShort(metrics.dueDateIso)}`,
    rightColX,
    y + 24.5,
    { align: 'right' }
  );

  // Financial Breakdown Section
  y += 38;
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(10);
  pdf.setTextColor(15, 23, 42);
  pdf.text('Financial Summary', marginX, y);

  y += 4;
  // Table header
  pdf.setFillColor(15, 23, 42);
  pdf.rect(marginX, y, contentWidth, 8, 'F');
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8.5);
  pdf.setTextColor(255, 255, 255);
  pdf.text('Description', marginX + 4, y + 5.3);
  pdf.text('Amount (INR)', pageWidth - marginX - 4, y + 5.3, { align: 'right' });

  y += 8;
  const summaryRows: Array<{ label: string; value: string; highlight?: boolean }> = [
    {
      label: 'Principal Disbursed',
      value: formatINRPlain(metrics.principal),
    },
    {
      label: `Accrued Return / Service Fee (${client.interestRate}%)`,
      value: formatINRPlain(metrics.accruedReturn),
    },
    {
      label: `Total Scheduled Payable (Scheduled Cycle: ${metrics.durationDays} ${metrics.durationDays === 1 ? 'Day' : 'Days'})`,
      value: formatINRPlain(metrics.totalPayable),
    },
    {
      label: 'Total Repaid / Credited to Date',
      value: `- ${formatINRPlain(metrics.totalPaid)}`,
    },
    {
      label: 'Net Outstanding Balance',
      value: formatINRPlain(metrics.outstandingBalance),
      highlight: true,
    },
  ];

  summaryRows.forEach((row) => {
    const rowHeight = row.highlight ? 10 : 8.5;
    if (row.highlight) {
      pdf.setFillColor(240, 249, 255); // sky-50
      pdf.rect(marginX, y, contentWidth, rowHeight, 'F');
    }
    pdf.setDrawColor(226, 232, 240);
    pdf.rect(marginX, y, contentWidth, rowHeight, 'S');

    pdf.setFont('helvetica', row.highlight ? 'bold' : 'normal');
    pdf.setFontSize(row.highlight ? 10 : 9);
    pdf.setTextColor(15, 23, 42);
    pdf.text(row.label, marginX + 4, y + rowHeight / 2 + 1.4);

    pdf.setFont('courier', 'bold');
    pdf.setFontSize(row.highlight ? 10.5 : 9.5);
    pdf.setTextColor(row.highlight ? 2 : 15, row.highlight ? 132 : 23, row.highlight ? 199 : 42);
    pdf.text(row.value, pageWidth - marginX - 4, y + rowHeight / 2 + 1.4, { align: 'right' });
    y += rowHeight;
  });

  // Payment History Section
  y += 10;
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(10);
  pdf.setTextColor(15, 23, 42);
  pdf.text('Repayment History', marginX, y);
  y += 4;

  if (payments.length === 0) {
    pdf.setDrawColor(226, 232, 240);
    pdf.setFillColor(248, 250, 252);
    pdf.roundedRect(marginX, y, contentWidth, 11, 1.5, 1.5, 'FD');
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8.5);
    pdf.setTextColor(100, 116, 139);
    pdf.text('No repayments have been recorded against this ledger yet.', marginX + 4, y + 6.8);
    y += 15;
  } else {
    pdf.setFillColor(241, 245, 249);
    pdf.setDrawColor(226, 232, 240);
    pdf.rect(marginX, y, contentWidth, 7.5, 'FD');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8);
    pdf.setTextColor(51, 65, 85);
    pdf.text('Date & Time', marginX + 3, y + 5);
    pdf.text('Receiving Bank / Mode', marginX + 52, y + 5);
    pdf.text('Reference / Note', marginX + 105, y + 5);
    pdf.text('Amount', pageWidth - marginX - 3, y + 5, { align: 'right' });
    y += 7.5;

    const visiblePayments = payments.slice(0, 8);
    visiblePayments.forEach((pay) => {
      pdf.setDrawColor(226, 232, 240);
      pdf.rect(marginX, y, contentWidth, 7.5, 'S');
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8);
      pdf.setTextColor(15, 23, 42);
      pdf.text(formatDateTime(pay.paymentDate), marginX + 3, y + 5);
      pdf.text(pay.bankName.slice(0, 24), marginX + 52, y + 5);
      pdf.text((pay.note || '—').slice(0, 28), marginX + 105, y + 5);
      pdf.setFont('courier', 'bold');
      pdf.text(formatINRPlain(pay.amount), pageWidth - marginX - 3, y + 5, { align: 'right' });
      y += 7.5;
    });

    if (payments.length > 8) {
      pdf.setFont('helvetica', 'italic');
      pdf.setFontSize(7.5);
      pdf.setTextColor(100, 116, 139);
      pdf.text(`+ ${payments.length - 8} earlier payment entries recorded in full ledger`, marginX, y + 4.5);
      y += 7;
    }
  }

  // Dynamic Passport-Sized Amount-Locked UPI QR Section
  y = Math.max(y + 8, 178);
  if (y > 218) {
    pdf.addPage();
    y = 20;
  }

  const cleanUpi = upiId.trim();
  const hasBalance = metrics.outstandingBalance > 0;
  const qrBoxHeight = 46;

  pdf.setDrawColor(226, 232, 240);
  pdf.setFillColor(255, 255, 255);
  pdf.roundedRect(marginX, y, contentWidth, qrBoxHeight, 2, 2, 'FD');

  if (!hasBalance) {
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(11);
    pdf.setTextColor(22, 163, 74);
    pdf.text('ACCOUNT SETTLED IN FULL', marginX + 6, y + 18);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(9);
    pdf.setTextColor(71, 85, 105);
    pdf.text(
      'Net outstanding balance is Rs. 0. Thank you for completing your repayment on time.',
      marginX + 6,
      y + 26
    );
  } else if (cleanUpi) {
    const qrDataUrl = await generateDynamicUpiQrDataUrl({
      upiId: cleanUpi,
      businessName: firmName,
      amount: metrics.outstandingBalance,
      ledgerId: client.ledgerId,
    });

    // Passport-sized crisp QR (36mm x 36mm) on the right
    const qrSize = 36;
    const qrX = pageWidth - marginX - qrSize - 5;
    const qrY = y + 5;
    pdf.addImage(qrDataUrl, 'PNG', qrX, qrY, qrSize, qrSize);

    // Left instructions
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(10);
    pdf.setTextColor(15, 23, 42);
    pdf.text('Instant UPI Settlement (Amount-Locked QR)', marginX + 6, y + 10);

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8.5);
    pdf.setTextColor(71, 85, 105);
    pdf.text(
      'Scan the QR code using any UPI app (GPay, PhonePe, Paytm, BHIM).',
      marginX + 6,
      y + 17
    );
    pdf.text(
      'The exact payable balance is locked automatically to prevent entry errors.',
      marginX + 6,
      y + 22
    );

    pdf.setFont('courier', 'bold');
    pdf.setFontSize(9.5);
    pdf.setTextColor(2, 132, 199);
    pdf.text(`UPI ID: ${cleanUpi}`, marginX + 6, y + 31);
    pdf.setTextColor(15, 23, 42);
    pdf.text(`Locked Amount: ${formatINRPlain(metrics.outstandingBalance)}`, marginX + 6, y + 37.5);
  } else if (customQrDataUrl) {
    const qrSize = 36;
    const qrX = pageWidth - marginX - qrSize - 5;
    const qrY = y + 5;
    try {
      pdf.addImage(
        customQrDataUrl,
        getImageFormatFromDataUrl(customQrDataUrl),
        qrX,
        qrY,
        qrSize,
        qrSize
      );
    } catch {
      // Skip broken custom QR gracefully
    }

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(10);
    pdf.setTextColor(15, 23, 42);
    pdf.text('Scan to Pay via UPI', marginX + 6, y + 11);

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8.5);
    pdf.setTextColor(71, 85, 105);
    pdf.text(
      'Scan the merchant QR code on the right and enter the net payable balance below.',
      marginX + 6,
      y + 18
    );

    pdf.setFont('courier', 'bold');
    pdf.setFontSize(10);
    pdf.setTextColor(15, 23, 42);
    pdf.text(`Payable Balance: ${formatINRPlain(metrics.outstandingBalance)}`, marginX + 6, y + 29);
  } else {
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(10);
    pdf.setTextColor(15, 23, 42);
    pdf.text('Payment Instructions', marginX + 6, y + 14);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8.5);
    pdf.setTextColor(71, 85, 105);
    pdf.text(
      `Preferred Repayment Mode: ${client.repaymentMode}. Configure your UPI ID in Settings & Banks to embed an automatic amount-locked QR code.`,
      marginX + 6,
      y + 22,
      { maxWidth: contentWidth - 12 }
    );
  }

  // Legal Disclaimer & Fixed Engineer Signature Footer
  const disclaimerY = pageHeight - 28;
  pdf.setDrawColor(226, 232, 240);
  pdf.line(marginX, disclaimerY - 4, pageWidth - marginX, disclaimerY - 4);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(7.5);
  pdf.setTextColor(100, 116, 139);
  const disclaimerText =
    'This is a computer-generated private ledger statement for personal accounting and mutual record-keeping purposes only. It does not represent a banking or NBFC financial instrument.';
  pdf.text(disclaimerText, marginX, disclaimerY, { maxWidth: contentWidth });

  // Fixed Engineer Signature Badge
  const footerY = pageHeight - 11;
  pdf.setFillColor(248, 250, 252);
  pdf.setDrawColor(226, 232, 240);
  pdf.rect(0, footerY - 5, pageWidth, 16, 'F');
  pdf.line(0, footerY - 5, pageWidth, footerY - 5);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8);
  pdf.setTextColor(100, 116, 139);
  pdf.text(`${firmName}  |  ${client.ledgerId}`, marginX, footerY + 2);

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8.5);
  pdf.setTextColor(15, 23, 42);
  pdf.text('Engineered & Powered by SkyTrack', pageWidth - marginX, footerY + 2, {
    align: 'right',
  });

  const safeName = client.fullName.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '');
  pdf.save(`${client.ledgerId}_${safeName || 'Statement'}.pdf`);
}
