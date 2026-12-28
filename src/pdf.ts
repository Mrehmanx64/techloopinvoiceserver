import { readFileSync } from 'node:fs';
import PDFDocument from 'pdfkit';

const taka = readFileSync(require.resolve('@fontsource/noto-sans-bengali/files/noto-sans-bengali-bengali-400-normal.woff'));
type Party = { name?: string; companyName?: string; email?: string; phone?: string; address?: string; website?: string; logo?: string };
export interface PdfInvoice {
  invoiceNumber: string; currency: string; issueDate: Date; dueDate: Date; business: Party; client: Party;
  items: { description: string; quantity: number; rate: number; amount: number }[];
  subtotal: number; total: number; discount: { amount: number };
  tax: { enabled: boolean; label: string; rate: number; amount: number };
  additionalCharge: { enabled: boolean; label: string; amount: number };
  notes?: string; paymentInstructions?: string; terms?: string;
}

export function renderPdf(inv: PdfInvoice, out: NodeJS.WritableStream) {
  const doc = new PDFDocument({ size: 'A4', margin: 40 });
  doc.pipe(out);
  doc.registerFont('taka', taka);
  const bottom = 790;
  const font = (bold = false, size = 10, color = '#1e293b') => doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(size).fillColor(color);
  const lines = (...v: (string | undefined)[]) => v.filter(Boolean).join('\n');
  const rule = (y: number, color = '#e2e8f0') => doc.moveTo(40, y).lineTo(555, y).strokeColor(color).stroke();
  const money = (n: number, right: number, y: number, bold = false, sign = '') => {
    const bdt = inv.currency === 'BDT';
    const text = n.toLocaleString(bdt ? 'en-IN' : 'en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const size = bold ? 13 : 10;
    const put = (s: string, end: number) => {
      const x = end - doc.widthOfString(s);
      doc.text(s, x, y + size * 0.75, { baseline: 'alphabetic', lineBreak: false });
      return x;
    };
    font(bold, size);
    let x = put(text, right);
    if (bdt) doc.font('taka');
    x = put(bdt ? '৳' : '$', x);
    font(bold, size);
    if (sign) put(sign, x);
  };

  const { business: b, client: c } = inv;
  let left = 40;
  if (b.logo?.startsWith('data:')) {
    try { doc.image(b.logo, 40, 40, { fit: [120, 48] }); left = 96; } catch { /* unreadable logo: skip */ }
  }
  font(true, 14, '#10213f').text(b.name ?? '', 40, left, { width: 260 });
  font().text(lines(b.address, b.email, b.phone, b.website), { width: 260 });
  left = doc.y;
  font(true, 28, '#10213f').text('INVOICE', 355, 40, { width: 200, align: 'right' });
  font().text(lines(inv.invoiceNumber, `Issued ${inv.issueDate.toISOString().slice(0, 10)}`, `Due ${inv.dueDate.toISOString().slice(0, 10)}`), 355, doc.y, { width: 200, align: 'right' });
  font(true).text('Bill to', 40, Math.max(left, doc.y) + 24);
  font().text(lines(c.name, c.companyName, c.address, c.email, c.phone), { width: 300 });

  let y = doc.y + 20;
  const head = () => {
    font(true).text('Description', 40, y);
    ([['Qty', 340], ['Unit price', 450], ['Total', 555]] as const).forEach(([t, r]) => doc.text(t, r - 90, y, { width: 90, align: 'right' }));
    rule(y + 16, '#10213f');
    y += 24;
  };
  head();
  for (const i of inv.items) {
    const h = font().heightOfString(i.description, { width: 240 });
    if (y + h > bottom) { doc.addPage(); y = 40; head(); }
    font().text(i.description, 40, y, { width: 240 });
    doc.text(String(i.quantity), 250, y, { width: 90, align: 'right' });
    money(i.rate, 450, y);
    money(i.amount, 555, y);
    y += Math.max(h, 14) + 8;
    rule(y - 4);
  }

  if (y + 120 > bottom) { doc.addPage(); y = 40; }
  const row = (label: string, value: number, bold = false, sign = '') => {
    y += 8;
    font(bold, bold ? 13 : 10).text(label, 320, y, { width: 130 });
    money(value, 555, y, bold, sign);
    y += 12;
  };
  row('Subtotal', inv.subtotal);
  if (inv.discount.amount > 0) row('Discount', inv.discount.amount, false, '-');
  if (inv.tax.enabled) row(`${inv.tax.label} (${inv.tax.rate}%)`, inv.tax.amount);
  if (inv.additionalCharge.enabled) row(inv.additionalCharge.label, inv.additionalCharge.amount);
  row('Total', inv.total, true);

  doc.y = y + 16;
  for (const [title, text] of [['Payment instructions', inv.paymentInstructions], ['Notes', inv.notes], ['Terms and conditions', inv.terms]]) {
    if (!text) continue;
    if (doc.y > bottom - 50) doc.addPage();
    font(true).text(title!, 40, doc.y + 10, { width: 515 });
    font().text(text, { width: 515 });
  }
  doc.end();
}
