'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { TrendingUp, Wallet, BadgeDollarSign, Coins } from 'lucide-react';
import { CurrencyMode, UnifiedDashboardData } from '@/types/portfolio';
import { formatMoney, formatPct } from '@/lib/formatters';
import AnimatedNumber from './AnimatedNumber';

interface Props {
  summary: UnifiedDashboardData['summary'];
  currency: CurrencyMode;
}

export default function KpiCards({ summary, currency }: Props) {
  const isUnrealizedPos = (currency === 'THB' ? summary.unrealizedPL_THB : summary.unrealizedPL_USD) >= 0;
  const isCombinedPos = (currency === 'THB' ? summary.combinedProfitTHB : summary.combinedProfitUSD) >= 0;

  const formatCur = (v: number) =>
    currency === 'THB' ? formatMoney(v, 0, 'THB') : formatMoney(0, v, 'USD');

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <motion.div
        whileHover={{ y: -3 }}
        transition={{ type: 'spring', stiffness: 300, damping: 24 }}
        className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 shadow-lg backdrop-blur"
      >
        <div className="flex items-center justify-between text-slate-400">
          <span className="text-xs font-medium uppercase tracking-wider">Net Portfolio Value</span>
          <Wallet className="h-4 w-4 text-indigo-400" />
        </div>
        <div className="mt-3 text-2xl font-bold text-white">
          <AnimatedNumber
            value={currency === 'THB' ? summary.totalValueTHB : summary.totalValueUSD}
            formatter={formatCur}
          />
        </div>
        <div className="mt-1 text-xs text-slate-400">
          Cost Basis: {formatMoney(summary.totalCostTHB, summary.totalCostUSD, currency)}
        </div>
      </motion.div>

      <motion.div
        whileHover={{ y: -3 }}
        transition={{ type: 'spring', stiffness: 300, damping: 24 }}
        className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 shadow-lg backdrop-blur"
      >
        <div className="flex items-center justify-between text-slate-400">
          <span className="text-xs font-medium uppercase tracking-wider">Unrealized P/L</span>
          <TrendingUp className={`h-4 w-4 ${isUnrealizedPos ? 'text-emerald-400' : 'text-rose-400'}`} />
        </div>
        <div className={`mt-3 text-2xl font-bold ${isUnrealizedPos ? 'text-emerald-400' : 'text-rose-400'}`}>
          <AnimatedNumber
            value={currency === 'THB' ? summary.unrealizedPL_THB : summary.unrealizedPL_USD}
            formatter={formatCur}
          />
        </div>
        <div className="mt-1 flex items-center gap-1.5 text-xs">
          <span
            className={`rounded-md px-1.5 py-0.5 font-semibold ${
              isUnrealizedPos ? 'bg-emerald-500/10 text-emerald-400' : 'bg-rose-500/10 text-rose-400'
            }`}
          >
            {formatPct(summary.unrealizedPct)}
          </span>
          <span className="text-slate-400">Open Positions</span>
        </div>
      </motion.div>

      <motion.div
        whileHover={{ y: -3 }}
        transition={{ type: 'spring', stiffness: 300, damping: 24 }}
        className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 shadow-lg backdrop-blur"
      >
        <div className="flex items-center justify-between text-slate-400">
          <span className="text-xs font-medium uppercase tracking-wider">Realized & Dividends</span>
          <Coins className="h-4 w-4 text-amber-400" />
        </div>
        <div className="mt-3 text-2xl font-bold text-amber-300">
          <AnimatedNumber
            value={
              currency === 'THB'
                ? summary.realizedPL_THB + summary.netDividendTHB
                : summary.realizedPL_USD + summary.netDividendUSD
            }
            formatter={formatCur}
          />
        </div>
        <div className="mt-1 text-xs text-slate-400">
          Realized: {formatMoney(summary.realizedPL_THB, summary.realizedPL_USD, currency)} • Div:{' '}
          {formatMoney(summary.netDividendTHB, summary.netDividendUSD, currency)}
        </div>
      </motion.div>

      <motion.div
        whileHover={{ y: -3 }}
        transition={{ type: 'spring', stiffness: 300, damping: 24 }}
        className="rounded-2xl border border-indigo-500/30 bg-gradient-to-br from-slate-900 to-indigo-950/40 p-5 shadow-lg"
      >
        <div className="flex items-center justify-between text-indigo-300">
          <span className="text-xs font-medium uppercase tracking-wider">Combined Net Profit</span>
          <BadgeDollarSign className="h-4 w-4 text-indigo-400" />
        </div>
        <div className={`mt-3 text-2xl font-bold ${isCombinedPos ? 'text-emerald-400' : 'text-rose-400'}`}>
          <AnimatedNumber
            value={currency === 'THB' ? summary.combinedProfitTHB : summary.combinedProfitUSD}
            formatter={formatCur}
          />
        </div>
        <div className="mt-1 flex items-center gap-1.5 text-xs">
          <span className="rounded-md bg-indigo-500/20 px-1.5 py-0.5 font-semibold text-indigo-300">
            {formatPct(summary.combinedReturnPct)}
          </span>
          <span className="text-slate-400">All-Time Net Return</span>
        </div>
      </motion.div>
    </div>
  );
}