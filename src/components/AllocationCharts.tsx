'use client';

import React from 'react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Legend,
} from 'recharts';
import { CurrencyMode, HistoryPoint, PortfolioFilter, UnifiedHolding } from '@/types/portfolio';
import { formatMoney } from '@/lib/formatters';

interface Props {
  holdings: UnifiedHolding[];
  historySeries: HistoryPoint[];
  currency: CurrencyMode;
  fxRate: number;
  selectedPortfolio: PortfolioFilter;
}

const COLORS = ['#6366f1', '#10b981', '#f59e0b', '#06b6d4', '#ec4899', '#8b5cf6', '#f97316', '#14b8a6'];

export default function AllocationCharts({ holdings, historySeries, currency, fxRate, selectedPortfolio }: Props) {
  // Strategy Allocation always shows full portfolio breakdown
  const byPortfolioMap: Record<string, number> = {};
  holdings.forEach((h) => {
    const val = currency === 'THB' ? h.valueTHB : h.valueUSD;
    byPortfolioMap[h.portfolio] = (byPortfolioMap[h.portfolio] || 0) + val;
  });
  const portfolioPieData = Object.entries(byPortfolioMap).map(([name, value]) => ({
    name,
    value: Math.round(value),
  }));

  // Filtered Top Holdings Donut based on selectedPortfolio
  const filteredHoldings = selectedPortfolio === 'ALL'
    ? holdings
    : holdings.filter((h) => h.portfolio === selectedPortfolio);

  const sortedFiltered = [...filteredHoldings].sort((a, b) => b.valueTHB - a.valueTHB);
  const topHoldings = sortedFiltered.slice(0, 7).map((h) => ({
    name: h.symbol,
    value: Math.round(currency === 'THB' ? h.valueTHB : h.valueUSD),
  }));
  const othersVal = sortedFiltered
    .slice(7)
    .reduce((sum, h) => sum + (currency === 'THB' ? h.valueTHB : h.valueUSD), 0);
  if (othersVal > 0) {
    topHoldings.push({ name: 'Others', value: Math.round(othersVal) });
  }

  const chartHistory = historySeries.map((pt) => {
    const div = currency === 'THB' ? 1 : fxRate;
    return {
      year: pt.year,
      Cost: Math.round(pt.totalCostTHB / div),
      MarketValue: Math.round(pt.marketValueTHB / div),
    };
  });

  const formatAxis = (val: number) => {
    if (val >= 1000000) return `${(val / 1000000).toFixed(1)}M`;
    if (val >= 1000) return `${(val / 1000).toFixed(0)}k`;
    return `${val}`;
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 lg:col-span-6">
        <h3 className="text-sm font-semibold text-white">Portfolio Growth vs. Cost Basis (2023–2026)</h3>
        <p className="text-xs text-slate-400">Combined US Equity & Thai Mutual Funds</p>
        <div className="mt-4 h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartHistory} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
              <defs>
                <linearGradient id="valGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#6366f1" stopOpacity={0.4} />
                  <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="year" stroke="#94a3b8" fontSize={12} />
              <YAxis stroke="#94a3b8" fontSize={12} tickFormatter={formatAxis} />
              <Tooltip
                contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '12px', color: '#fff' }}
                formatter={(value: any) =>
                  currency === 'THB' ? formatMoney(Number(value), 0, 'THB') : formatMoney(0, Number(value), 'USD')
                }
              />
              <Legend />
              <Area type="monotone" dataKey="MarketValue" name="Market Value" stroke="#6366f1" strokeWidth={2.5} fill="url(#valGrad)" />
              <Area type="monotone" dataKey="Cost" name="Net Cost" stroke="#64748b" strokeWidth={2} fill="transparent" strokeDasharray="4 4" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 lg:col-span-3">
        <h3 className="text-sm font-semibold text-white">Strategy Allocation</h3>
        <p className="text-xs text-slate-400">Total Net Worth Split</p>
        <div className="mt-2 h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={portfolioPieData} dataKey="value" nameKey="name" cx="50%" cy="45%" innerRadius={48} outerRadius={72} paddingAngle={3}>
                {portfolioPieData.map((_, i) => (
                  <Cell key={i} fill={COLORS[i % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '12px', color: '#fff' }}
                formatter={(value: any) =>
                  currency === 'THB' ? formatMoney(Number(value), 0, 'THB') : formatMoney(0, Number(value), 'USD')
                }
              />
              <Legend wrapperStyle={{ fontSize: '11px' }} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 lg:col-span-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-white">Top Holdings Weight</h3>
          <span className="rounded bg-indigo-500/20 px-2 py-0.5 text-[10px] font-semibold text-indigo-300">
            {selectedPortfolio === 'ALL' ? 'All Ports' : selectedPortfolio}
          </span>
        </div>
        <p className="text-xs text-slate-400">Filtered Concentration View</p>
        <div className="mt-2 h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={topHoldings} dataKey="value" nameKey="name" cx="50%" cy="45%" innerRadius={48} outerRadius={72} paddingAngle={2}>
                {topHoldings.map((_, i) => (
                  <Cell key={i} fill={COLORS[(i + 2) % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '12px', color: '#fff' }}
                formatter={(value: any) =>
                  currency === 'THB' ? formatMoney(Number(value), 0, 'THB') : formatMoney(0, Number(value), 'USD')
                }
              />
              <Legend wrapperStyle={{ fontSize: '11px' }} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}