/**
 * Browser Print Service
 * Uses window.print() with thermal-optimized CSS
 * Works with any printer — no software installation required
 */

export interface KOTData {
  order_no: string;
  order_type: string;
  table_no?: string;
  waiter?: string;
  notes?: string;
  created_at: string;
  items: Array<{
    qty: number;
    item_name: string;
    variant?: string;
    notes?: string;
  }>;
}

export interface ReceiptData {
  order_no: string;
  order_type: string;
  table_no?: string;
  customer_name?: string;
  items: Array<{
    qty: number;
    item_name: string;
    unit_price: number;
    line_total: number;
  }>;
  subtotal: number;
  discount_pct: number;
  discount_amount: number;
  tax_amount: number;
  total: number;
  payment_method?: string;
  paid_at?: string;
}

export interface RestaurantInfo {
  name: string;
  address?: string;
  phone?: string;
  footer?: string;
}

const fmt = (n: number) =>
  'PKR ' + Math.round(n).toLocaleString('en-PK');

const typeLabel = (t: string) =>
  t === 'dine_in' ? 'Dine In' : t === 'takeaway' ? 'Takeaway' : 'Delivery';

const time = (iso: string) =>
  new Date(iso).toLocaleTimeString('en-PK', { hour: '2-digit', minute: '2-digit' });

const date = (iso: string) =>
  new Date(iso).toLocaleDateString('en-PK');

/** Thermal print CSS — works on 80mm paper */
const THERMAL_CSS = `
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body {
    font-family: 'Courier New', Courier, monospace;
    font-size: 13px;
    width: 80mm;
    padding: 4mm;
    color: #000;
  }
  .center { text-align: center; }
  .right  { text-align: right; }
  .bold   { font-weight: bold; }
  .large  { font-size: 18px; font-weight: bold; }
  .xlarge { font-size: 22px; font-weight: bold; }
  .divider { border-top: 1px dashed #000; margin: 6px 0; }
  .divider-solid { border-top: 1px solid #000; margin: 6px 0; }
  .row { display: flex; justify-content: space-between; margin: 2px 0; }
  .row .label { flex: 1; }
  .row .value { text-align: right; }
  .item { margin: 4px 0; }
  .item .name { font-weight: bold; font-size: 15px; }
  .item .meta { font-size: 11px; color: #333; padding-left: 8px; }
  .total-row { font-size: 16px; font-weight: bold; }
  .footer { text-align: center; margin-top: 8px; font-size: 11px; }
  @media print {
    @page { margin: 0; size: 80mm auto; }
    body { padding: 2mm; }
  }
`;

function openPrintWindow(html: string): void {
  const win = window.open('', '_blank', 'width=400,height=600');
  if (!win) {
    alert('Pop-up blocked! Please allow pop-ups for this site to enable printing.');
    return;
  }
  win.document.write(`
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8" />
        <title>Print</title>
        <style>${THERMAL_CSS}</style>
      </head>
      <body>${html}</body>
      <script>
        window.onload = function() {
          window.print();
          setTimeout(function() { window.close(); }, 500);
        };
      </script>
    </html>
  `);
  win.document.close();
}

export function printKOT(data: KOTData): void {
  const html = `
    <div class="center xlarge">** KOT **</div>
    <div class="divider-solid"></div>

    <div class="large">${data.order_no}</div>
    <div class="row"><span class="label">Type</span><span class="value bold">${typeLabel(data.order_type)}</span></div>
    ${data.table_no ? `<div class="row"><span class="label">Table</span><span class="value bold">${data.table_no}</span></div>` : ''}
    ${data.waiter  ? `<div class="row"><span class="label">Waiter</span><span class="value">${data.waiter}</span></div>` : ''}
    <div class="row"><span class="label">Time</span><span class="value">${time(data.created_at)}</span></div>

    <div class="divider-solid"></div>
    <div class="bold" style="margin-bottom:4px">QTY &nbsp; ITEM</div>
    <div class="divider"></div>

    ${data.items.map(i => `
      <div class="item">
        <div class="name">${i.qty}x &nbsp; ${i.item_name}${i.variant ? ` <span style="font-weight:normal;font-size:12px">(${i.variant})</span>` : ''}</div>
        ${i.notes ? `<div class="meta">📝 ${i.notes}</div>` : ''}
      </div>
    `).join('')}

    <div class="divider"></div>
    ${data.notes ? `<div class="bold">Note: ${data.notes}</div>` : ''}
    <br/><br/><br/>
  `;
  openPrintWindow(html);
}

export function printReceipt(data: ReceiptData, info: RestaurantInfo): void {
  const html = `
    <div class="center">
      <div class="xlarge">${info.name}</div>
      ${info.address ? `<div>${info.address}</div>` : ''}
      ${info.phone   ? `<div>Tel: ${info.phone}</div>` : ''}
    </div>

    <div class="divider-solid"></div>
    <div class="row"><span class="label">Order</span><span class="value bold">${data.order_no}</span></div>
    <div class="row"><span class="label">Date</span><span class="value">${date(data.paid_at || new Date().toISOString())} ${time(data.paid_at || new Date().toISOString())}</span></div>
    ${data.table_no      ? `<div class="row"><span class="label">Table</span><span class="value">${data.table_no}</span></div>` : ''}
    ${data.customer_name ? `<div class="row"><span class="label">Customer</span><span class="value">${data.customer_name}</span></div>` : ''}
    <div class="row"><span class="label">Type</span><span class="value">${typeLabel(data.order_type)}</span></div>

    <div class="divider-solid"></div>
    ${data.items.map(i => `
      <div class="row">
        <span class="label">${i.item_name} x${i.qty}</span>
        <span class="value">${fmt(i.line_total)}</span>
      </div>
    `).join('')}
    <div class="divider"></div>

    <div class="row"><span class="label">Subtotal</span><span class="value">${fmt(data.subtotal)}</span></div>
    ${data.discount_amount > 0 ? `<div class="row"><span class="label">Discount (${data.discount_pct}%)</span><span class="value">-${fmt(data.discount_amount)}</span></div>` : ''}
    ${data.tax_amount > 0      ? `<div class="row"><span class="label">Tax</span><span class="value">${fmt(data.tax_amount)}</span></div>` : ''}

    <div class="divider-solid"></div>
    <div class="row total-row"><span class="label">TOTAL</span><span class="value">${fmt(data.total)}</span></div>
    ${data.payment_method ? `<div class="row"><span class="label">Payment</span><span class="value">${data.payment_method.toUpperCase()}</span></div>` : ''}

    <div class="footer">
      <div class="divider"></div>
      ${info.footer || 'Thank you for dining with us!'}
      <br/><br/><br/>
    </div>
  `;
  openPrintWindow(html);
}
