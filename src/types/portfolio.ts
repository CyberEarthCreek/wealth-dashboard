export type CurrencyMode = 'THB' | 'USD';

export type PortfolioFilter =
  | 'ALL'
  | 'Growth Port'
  | 'Dividend Port'
  | 'Thai Mutual Fund'
  | 'Thai Stock';

export interface UnifiedHolding {
  id: string;
  symbol: string;
  portfolio: 'Growth Port' | 'Dividend Port' | 'Thai Mutual Fund' | 'Thai Stock';
  assetClass: string;
  shares: number;
  costTHB: number;
  costUSD: number;
  avgCostNative: number;
  currentPriceNative: number;
  nativeCurrency: 'USD' | 'THB';
  valueTHB: number;
  valueUSD: number;
  unrealizedPL_THB: number;
  unrealizedPL_USD: number;
  unrealizedPct: number;
  actualWeightPct: number;
  globalWeightPct: number;
  expectedPct: number;
  upperPct: number;
  driftPct: number;
  isOverUpper: boolean;
}

export interface ClosedHistoryItem {
  symbol: string;
  portfolio: string;
  category: string;
  trades: number;
  realizedPL_THB: number;
  realizedPL_USD: number;
}

export interface HistoryPoint {
  year: string;
  totalCostTHB: number;
  marketValueTHB: number;
  growthPortTHB: number;
  dividendPortTHB: number;
  thaiFundTHB: number;
}

export interface DividendSymbolItem {
  symbol: string;
  payouts: number;
  grossDivUSD: number;
  taxUSD: number;
  netDivUSD: number;
  netDivTHB: number;
}

export interface DividendMonthItem {
  month: string;
  year: string;
  monthNum: number;
  netDivUSD: number;
  netDivTHB: number;
}

export interface DividendPayoutLog {
  date: string;
  symbol: string;
  grossUSD: number;
  taxUSD: number;
  netUSD: number;
  netTHB: number;
}

export interface UnifiedDashboardData {
  updatedAt: string;
  usdThbRate: number;
  summary: {
    totalValueTHB: number;
    totalValueUSD: number;
    totalCostTHB: number;
    totalCostUSD: number;
    unrealizedPL_THB: number;
    unrealizedPL_USD: number;
    unrealizedPct: number;
    realizedPL_THB: number;
    realizedPL_USD: number;
    netDividendTHB: number;
    netDividendUSD: number;
    combinedProfitTHB: number;
    combinedProfitUSD: number;
    combinedReturnPct: number;
  };
  holdings: UnifiedHolding[];
  closedHistory: ClosedHistoryItem[];
  dividendDetails: {
    totalGrossDivUSD: number;
    totalTaxUSD: number;
    totalNetDivUSD: number;
    totalNetDivTHB: number;
    bySymbol: DividendSymbolItem[];
    byYear: { year: string; netDivUSD: number; netDivTHB: number }[];
    byMonth: DividendMonthItem[];
    recentPayouts: DividendPayoutLog[];
  };
  historySeries: HistoryPoint[];
}