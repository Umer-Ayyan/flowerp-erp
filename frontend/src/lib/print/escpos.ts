/**
 * ESC/POS Command Builder
 * Standard commands for 80mm thermal printers
 */

// ── ESC/POS Constants ─────────────────────────────────────────────────────
const ESC = '\x1B';
const GS  = '\x1D';
const LF  = '\n';

export const CMD = {
  INIT:           ESC + '@',           // Initialize printer
  ALIGN_LEFT:     ESC + '\x61\x00',    // Left align
  ALIGN_CENTER:   ESC + '\x61\x01',    // Center align
  ALIGN_RIGHT:    ESC + '\x61\x02',    // Right align
  BOLD_ON:        ESC + '\x45\x01',    // Bold ON
  BOLD_OFF:       ESC + '\x45\x00',    // Bold OFF
  FONT_NORMAL:    GS  + '\x21\x00',    // Normal size
  FONT_WIDE:      GS  + '\x21\x10',    // Double width
  FONT_TALL:      GS  + '\x21\x01',    // Double height
  FONT_BIG:       GS  + '\x21\x11',    // Double width + height
  FONT_HUGE:      GS  + '\x21\x33',    // 4x size
  UNDERLINE_ON:   ESC + '\x2D\x01',
  UNDERLINE_OFF:  ESC + '\x2D\x00',
  LINE:           LF,
  CUT:            GS  + '\x56\x41\x05', // Partial cut with 5mm feed
  FEED_3:         ESC + 'd\x03',        // Feed 3 lines
  FEED_5:         ESC + 'd\x05',        // Feed 5 lines
  BEEP:           ESC + '\x42\x03\x02', // Beep 3 times (if supported)
};

const PAPER_WIDTH = 48; // 80mm paper ~ 48 chars at default font

/** Pad / truncate string to exact width */
function pad(str: string, width: number, align: 'left' | 'right' = 'left'): string {
  const s = String(str ?? '');
  if (s.length >= width) return s.slice(0, width);
  const spaces = ' '.repeat(width - s.length);
  return align === 'left' ? s + spaces : spaces + s;
}

/** Create a two-column row */
export function row(left: string, right: string, totalWidth = PAPER_WIDTH): string {
  const rightW = Math.min(right.length + 1, 20);
  const leftW = totalWidth - rightW;
  return pad(left, leftW) + pad(right, rightW, 'right') + LF;
}

/** Divider line */
export function divider(char = '-', width = PAPER_WIDTH): string {
  return char.repeat(width) + LF;
}

/** Center text */
export function center(text: string, width = PAPER_WIDTH): string {
  const spaces = Math.max(0, Math.floor((width - text.length) / 2));
  return ' '.repeat(spaces) + text + LF;
}

/** Build full KOT (Kitchen Order Ticket) */
export function buildKOT(order: {
  order_no: string;
  order_type: string;
  table_no?: string;
  waiter?: string;
  items: Array<{ qty: number; item_name: string; variant?: string; notes?: string }>;
  notes?: string;
  created_at: string;
}): string {
  const time = new Date(order.created_at).toLocaleTimeString('en-PK', { hour: '2-digit', minute: '2-digit' });
  const date = new Date(order.created_at).toLocaleDateString('en-PK');

  let doc = '';
  doc += CMD.INIT;
  doc += CMD.ALIGN_CENTER;
  doc += CMD.FONT_BIG;
  doc += CMD.BOLD_ON;
  doc += '** KOT **' + LF;
  doc += CMD.FONT_NORMAL;
  doc += CMD.BOLD_OFF;
  doc += CMD.ALIGN_LEFT;
  doc += LF;

  // Order info
  doc += CMD.BOLD_ON;
  doc += CMD.FONT_WIDE;
  doc += order.order_no + LF;
  doc += CMD.FONT_NORMAL;
  doc += CMD.BOLD_OFF;

  const typeLabel = order.order_type === 'dine_in' ? 'Dine In' : order.order_type === 'takeaway' ? 'Takeaway' : 'Delivery';
  doc += row('Type:', typeLabel);
  if (order.table_no) doc += row('Table:', order.table_no);
  if (order.waiter) doc += row('Waiter:', order.waiter);
  doc += row('Time:', time + '  ' + date);
  doc += divider('=');

  // Items
  doc += CMD.BOLD_ON;
  doc += 'QTY  ITEM' + LF;
  doc += CMD.BOLD_OFF;
  doc += divider('-');

  for (const item of order.items) {
    doc += CMD.BOLD_ON;
    doc += CMD.FONT_TALL;
    doc += pad(String(item.qty) + 'x', 5) + item.item_name + LF;
    doc += CMD.FONT_NORMAL;
    doc += CMD.BOLD_OFF;
    if (item.variant) doc += '     [' + item.variant + ']' + LF;
    if (item.notes)   doc += '     * ' + item.notes + LF;
  }

  doc += divider('-');

  // Order notes
  if (order.notes) {
    doc += CMD.BOLD_ON;
    doc += 'Note: ' + order.notes + LF;
    doc += CMD.BOLD_OFF;
  }

  doc += CMD.FEED_3;
  doc += CMD.CUT;
  return doc;
}

/** Build receipt/bill */
export function buildReceipt(order: {
  order_no: string;
  order_type: string;
  table_no?: string;
  customer_name?: string;
  items: Array<{ qty: number; item_name: string; unit_price: number; line_total: number; discount?: number }>;
  subtotal: number;
  discount_pct: number;
  discount_amount: number;
  tax_amount: number;
  total: number;
  payment_method?: string;
  paid_at?: string;
}, config: {
  restaurantName: string;
  restaurantAddress?: string;
  restaurantPhone?: string;
  footerText?: string;
}): string {
  const time = new Date(order.paid_at || Date.now()).toLocaleTimeString('en-PK', { hour: '2-digit', minute: '2-digit' });
  const date = new Date(order.paid_at || Date.now()).toLocaleDateString('en-PK');

  const fmt = (n: number) => 'PKR ' + n.toFixed(0).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

  let doc = '';
  doc += CMD.INIT;

  // Header
  doc += CMD.ALIGN_CENTER;
  doc += CMD.BOLD_ON;
  doc += CMD.FONT_BIG;
  doc += config.restaurantName + LF;
  doc += CMD.FONT_NORMAL;
  doc += CMD.BOLD_OFF;
  if (config.restaurantAddress) doc += config.restaurantAddress + LF;
  if (config.restaurantPhone)   doc += 'Tel: ' + config.restaurantPhone + LF;
  doc += LF;

  doc += CMD.ALIGN_LEFT;
  doc += divider('=');
  doc += row('Order:', order.order_no);
  doc += row('Date:', date + '  ' + time);
  if (order.table_no)     doc += row('Table:', order.table_no);
  if (order.customer_name) doc += row('Customer:', order.customer_name);
  doc += row('Type:', order.order_type === 'dine_in' ? 'Dine In' : order.order_type === 'takeaway' ? 'Takeaway' : 'Delivery');
  doc += divider('=');

  // Items header
  doc += CMD.BOLD_ON;
  doc += pad('Item', 26) + pad('Qty', 5) + pad('Total', 12, 'right') + LF;
  doc += CMD.BOLD_OFF;
  doc += divider('-');

  // Items
  for (const item of order.items) {
    const name = item.item_name.length > 25 ? item.item_name.slice(0, 23) + '..' : item.item_name;
    doc += pad(name, 26) + pad(String(item.qty), 5) + pad(fmt(item.line_total), 12, 'right') + LF;
    if (item.unit_price !== item.line_total / item.qty) {
      doc += '  @ ' + fmt(item.unit_price) + ' each' + LF;
    }
  }

  doc += divider('-');

  // Totals
  doc += row('Subtotal:', fmt(order.subtotal));
  if (order.discount_amount > 0) {
    doc += row(`Discount (${order.discount_pct}%):`, '-' + fmt(order.discount_amount));
  }
  if (order.tax_amount > 0) {
    doc += row('Tax:', fmt(order.tax_amount));
  }
  doc += divider('=');
  doc += CMD.BOLD_ON;
  doc += CMD.FONT_WIDE;
  doc += row('TOTAL:', fmt(order.total));
  doc += CMD.FONT_NORMAL;
  doc += CMD.BOLD_OFF;
  doc += divider('-');

  if (order.payment_method) {
    doc += row('Payment:', order.payment_method.toUpperCase());
  }

  doc += LF;
  doc += CMD.ALIGN_CENTER;
  doc += (config.footerText || 'Thank you!') + LF;
  doc += LF;

  doc += CMD.FEED_5;
  doc += CMD.CUT;
  return doc;
}
