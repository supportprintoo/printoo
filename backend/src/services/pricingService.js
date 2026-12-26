import { AppError } from '../utils/http.js';

function money(value) {
  return Math.round(Number(value) * 100) / 100;
}

function sheetsFor(item, pages) {
  return item.sides === 'double' ? Math.ceil(pages / 2) : pages;
}

export async function loadPricingForShop(supabase, shopId) {
  const { data, error } = await supabase
    .from('shop_pricing')
    .select('service_key, unit, amount, enabled')
    .eq('shop_id', shopId)
    .eq('enabled', true);
  if (error) throw error;
  return new Map((data ?? []).map((row) => [row.service_key, row]));
}

export function calculateOrderPrice(items, pricing) {
  const breakdown = [];
  const missingKeys = new Set();

  for (const [index, item] of items.entries()) {
    const pages = item.page_count ?? 1;
    const sheets = sheetsFor(item, pages);
    const printKey = `${item.color_mode}_${item.sides}`;
    const printRule = pricing.get(printKey);
    if (!printRule) missingKeys.add(printKey);

    const paperRule = item.paper_size.toLowerCase() === 'a4'
      ? null
      : pricing.get(`paper_${item.paper_size.toLowerCase()}_additional`);
    if (item.paper_size.toLowerCase() !== 'a4' && !paperRule) missingKeys.add(`paper_${item.paper_size.toLowerCase()}_additional`);

    const base = printRule ? Number(printRule.amount) * (printRule.unit === 'page' ? pages : sheets) * item.copies : 0;
    const paper = paperRule ? Number(paperRule.amount) * sheets * item.copies : 0;
    const lineTotal = money(base + paper);

    breakdown.push({
      index,
      pages,
      sheets,
      copies: item.copies,
      print_rate: printRule?.amount ?? null,
      paper_surcharge: paperRule?.amount ?? 0,
      unit: printRule?.unit ?? null,
      line_total: lineTotal
    });
  }

  if (missingKeys.size) {
    throw new AppError(422, 'PRICING_NOT_CONFIGURED', 'This shop has not configured all prices needed for these print settings.', { missing_keys: [...missingKeys] });
  }

  return {
    total: money(breakdown.reduce((sum, line) => sum + line.line_total, 0)),
    breakdown
  };
}
