import { CurrencyMode } from '@/types/portfolio';

export function formatMoney(amountTHB: number, amountUSD: number, currency: CurrencyMode): string {
  const val = currency === 'THB' ? amountTHB : amountUSD;
  const safeVal = Number.isFinite(val) ? val : 0;

  return new Intl.NumberFormat(currency === 'THB' ? 'th-TH' : 'en-US', {
    style: 'currency',
    currency: currency,
    minimumFractionDigits: currency === 'THB' ? 0 : 2,
    maximumFractionDigits: currency === 'THB' ? 0 : 2,
  }).format(safeVal);
}

export function formatPct(val: number, showPlus = true): string {
  const safeVal = Number.isFinite(val) ? val : 0;
  const sign = showPlus && safeVal > 0 ? '+' : '';
  return `${sign}${safeVal.toFixed(2)}%`;
}