import React from 'react';
import { TrendingUp, Wallet, BadgeDollarSign, Coins } from 'lucide-react';
import { CurrencyMode, UnifiedDashboardData } from '@/types/portfolio';
import { formatMoney, formatPct } from '@/lib/formatters';

interface Props {
  summary: UnifiedDashboardData['summary'];
  currency: CurrencyMode;
}

export default function KpiCards({ summary, currency }: Props) {
  const isUnrealizedPos = summary.unrealizedPL_THB >= 0;
  const isCombinedPos = summary.combinedProfitTHB >= 0;

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {/* 1. Net Portfolio Value */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 shadow-lg backdrop-blur">
        <div className="flex items-center justify-between text-slate-400">
          <span className="text-xs font-medium uppercase tracking-wider">Net Portfolio Value</span>
          <Wallet className="h-4 w-4 text-indigo-400" />
        </div>
        <div className="mt-3 text-2xl font-bold text-white">
          {formatMoney(summary.totalValueTHB, summary.totalValueUSD, currency)}
        </div>
        <div className="mt-1 text-xs text-slate-400">
          Cost Basis: {formatMoney(summary.totalCostTHB, summary.totalCostUSD, currency)}
        </div>
      </div>

      {/* 2. Unrealized P/L */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 shadow-lg backdrop-blur">
        <div className="flex items-center justify-between text-slate-400">
          <span className="text-xs font-medium uppercase tracking-wider">Unrealized P/L</span>
          <TrendingUp className={`h-4 w-4 ${isUnrealizedPos ? 'text-emerald-400' : 'text-rose-400'}`} />
        </div>
        <div className={`mt-3 text-2xl font-bold ${isUnrealizedPos ? 'text-emerald-400' : 'text-rose-400'}`}>
          {formatMoney(summary.unrealizedPL_THB, summary.unrealizedPL_USD, currency)}
        </div>
        <div className="mt-1 flex items-center gap-1.5 text-xs">
          <span className={`rounded-md px-1.5 py-0.5 font-semibold ${isUnrealizedPos ? 'bg-emerald-500/10 text-emerald-400' : 'bg-rose-500/10 text-rose-400'}`}>
            {formatPct(summary.unrealizedPct)}
          </span>
          <span className="text-slate-400">Open Positions</span>
        </div>
      </div>

      {/* 3. Realized P/L + Net Dividends */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 shadow-lg backdrop-blur">
        <div className="flex items-center justify-between text-slate-400">
          <span className="text-xs font-medium uppercase tracking-wider">Realized & Dividends</span>
          <Coins className="h-4 w-4 text-amber-400" />
        </div>
        <div className="mt-3 text-2xl font-bold text-amber-300">
          {formatMoney(
            summary.realizedPL_THB + summary.netDividendTHB,
            summary.realizedPL_USD + summary.netDividendUSD,
            currency
          )}
        </div>
        <div className="mt-1 text-xs text-slate-400">
          Realized: {formatMoney(summary.realizedPL_THB, summary.realizedPL_USD, currency)} • Div: {formatMoney(summary.netDividendTHB, summary.netDividendUSD, currency)}
        </div>
      </div>

      {/* 4. Total Combined Profit */}
      <div className="rounded-2xl border border-indigo-500/30 bg-gradient-to-br from-slate-900 to-indigo-950/40 p-5 shadow-lg">
        <div className="flex items-center justify-between text-indigo-300">
          <span className="text-xs font-medium uppercase tracking-wider">Combined Net Profit</span>
          <BadgeDollarSign className="h-4 w-4 text-indigo-400" />
        </div>
        <div className={`mt-3 text-2xl font-bold ${isCombinedPos ? 'text-emerald-400' : 'text-rose-400'}`}>
          {formatMoney(summary.combinedProfitTHB, summary.combinedProfitUSD, currency)}
        </div>
        <div className="mt-1 flex items-center gap-1.5 text-xs">
          <span className="rounded-md bg-indigo-500/20 px-1.5 py-0.5 font-semibold text-indigo-300">
            {formatPct(summary.combinedReturnPct)}
          </span>
          <span className="text-slate-400">All-Time Net Return</span>
        </div>
      </div>
    </div>
  );
}