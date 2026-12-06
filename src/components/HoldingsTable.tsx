'use client';

import React, { useState, useMemo } from 'react';
import { Search, AlertTriangle, ArrowUpDown } from 'lucide-react';
import { CurrencyMode, PortfolioFilter, UnifiedHolding } from '@/types/portfolio';
import { formatMoney, formatPct } from '@/lib/formatters';

interface Props {
  holdings: UnifiedHolding[];
  currency: CurrencyMode;
  filter: PortfolioFilter;
  onFilterChange: (f: PortfolioFilter) => void;
}

export default function HoldingsTable({ holdings, currency, filter, onFilterChange }: Props) {
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'value' | 'return' | 'drift'>('value');

  const filteredData = useMemo(() => {
    return holdings
      .filter((h) => (filter === 'ALL' ? true : h.portfolio === filter))
      .filter(
        (h) =>
          h.symbol.toLowerCase().includes(search.toLowerCase()) ||
          h.assetClass.toLowerCase().includes(search.toLowerCase())
      )
      .sort((a, b) => {
        if (sortBy === 'return') return b.unrealizedPct - a.unrealizedPct;
        if (sortBy === 'drift') return Math.abs(b.driftPct) - Math.abs(a.driftPct);
        return b.valueTHB - a.valueTHB;
      });
  }, [holdings, filter, search, sortBy]);

  const tabs: PortfolioFilter[] = ['ALL', 'Growth Port', 'Dividend Port', 'Thai Mutual Fund'];

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 shadow-lg">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex flex-wrap gap-2">
          {tabs.map((tab) => (
            <button
              key={tab}
              onClick={() => onFilterChange(tab)}
              className={`rounded-xl px-3 py-1.5 text-xs font-medium transition ${
                filter === tab
                  ? 'bg-indigo-600 text-white shadow'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {tab === 'ALL' ? `All Assets (${holdings.length})` : tab}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              placeholder="Search ticker or sector..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="rounded-xl border border-slate-700 bg-slate-950 py-1.5 pl-8 pr-3 text-xs text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <button
            onClick={() => setSortBy(sortBy === 'value' ? 'return' : sortBy === 'return' ? 'drift' : 'value')}
            className="flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-700"
          >
            <ArrowUpDown className="h-3.5 w-3.5" />
            Sort: {sortBy === 'value' ? 'Value' : sortBy === 'return' ? 'Return %' : 'Drift'}
          </button>
        </div>
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-800 text-slate-400">
              <th className="py-3 pr-4 font-medium">Asset</th>
              <th className="px-3 py-3 font-medium">Portfolio</th>
              <th className="px-3 py-3 text-right font-medium">Avg / Last</th>
              <th className="px-3 py-3 text-right font-medium">Cost</th>
              <th className="px-3 py-3 text-right font-medium">Market Value</th>
              <th className="px-3 py-3 text-right font-medium">Unrealized P/L</th>
              <th className="px-3 py-3 text-right font-medium">Sub-Port % (Target)</th>
              <th className="pl-3 py-3 text-right font-medium">Global %</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {filteredData.map((item) => {
              const isPos = item.unrealizedPL_THB >= 0;
              return (
                <tr key={item.id} className="transition hover:bg-slate-800/40">
                  <td className="py-3 pr-4">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-white">{item.symbol}</span>
                      {item.isOverUpper && (
                        <span
                          title={`Over Upper Limit (${item.upperPct}%) — Consider Trimming`}
                          className="inline-flex items-center gap-0.5 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-400"
                        >
                          <AlertTriangle className="h-3 w-3" /> TRIM
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-500">{item.assetClass}</div>
                  </td>
                  <td className="px-3 py-3">
                    <span
                      className={`rounded-md px-2 py-0.5 text-[11px] font-medium ${
                        item.portfolio === 'Growth Port'
                          ? 'bg-indigo-500/15 text-indigo-300'
                          : item.portfolio === 'Dividend Port'
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'bg-cyan-500/15 text-cyan-300'
                      }`}
                    >
                      {item.portfolio}
                    </span>
                  </td>
                  <td className="px-3 py-3 text-right text-slate-300">
                    <div>{item.currentPriceNative.toFixed(item.nativeCurrency === 'THB' ? 4 : 2)}</div>
                    <div className="text-[11px] text-slate-500">
                      avg {item.avgCostNative.toFixed(item.nativeCurrency === 'THB' ? 4 : 2)}
                    </div>
                  </td>
                  <td className="px-3 py-3 text-right text-slate-300">
                    {formatMoney(item.costTHB, item.costUSD, currency)}
                  </td>
                  <td className="px-3 py-3 text-right font-semibold text-white">
                    {formatMoney(item.valueTHB, item.valueUSD, currency)}
                  </td>
                  <td className="px-3 py-3 text-right">
                    <div className={`font-semibold ${isPos ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {formatMoney(item.unrealizedPL_THB, item.unrealizedPL_USD, currency)}
                    </div>
                    <div className={`text-[11px] ${isPos ? 'text-emerald-500' : 'text-rose-500'}`}>
                      {formatPct(item.unrealizedPct)}
                    </div>
                  </td>
                  <td className="px-3 py-3 text-right">
                    <span className="font-medium text-white">{item.actualWeightPct.toFixed(1)}%</span>
                    <span className="text-slate-500"> / {item.expectedPct.toFixed(0)}%</span>
                  </td>
                  <td className="pl-3 py-3 text-right font-medium text-slate-300">
                    {item.globalWeightPct.toFixed(2)}%
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}