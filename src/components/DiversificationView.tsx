'use client';

import React, { useState, useMemo } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { ShieldCheck, AlertTriangle, Layers, Globe } from 'lucide-react';
import { CurrencyMode, PortfolioFilter, UnifiedHolding } from '@/types/portfolio';
import { formatMoney } from '@/lib/formatters';

interface Props {
  holdings: UnifiedHolding[];
  currency: CurrencyMode;
  onCurrencyChange?: (c: CurrencyMode) => void;
}

const COLORS = ['#6366f1', '#10b981', '#f59e0b', '#06b6d4', '#ec4899', '#8b5cf6', '#f97316', '#14b8a6', '#eab308'];

export default function DiversificationView({
  holdings,
  currency,
  onCurrencyChange,
}: Props) {
  const [scope, setScope] = useState<PortfolioFilter>('ALL');

  const scopedHoldings = useMemo(() => {
    return scope === 'ALL' ? holdings : holdings.filter((h) => h.portfolio === scope);
  }, [holdings, scope]);

  const totalScopeValTHB = scopedHoldings.reduce((s, h) => s + h.valueTHB, 0);

  const metrics = useMemo(() => {
    if (totalScopeValTHB <= 0) return { top1: null, top3Pct: 0, effectiveBets: 0, trimCount: 0 };
    const sorted = [...scopedHoldings].sort((a, b) => b.valueTHB - a.valueTHB);
    const weights = sorted.map((h) => h.valueTHB / totalScopeValTHB);
    const hhi = weights.reduce((sum, w) => sum + w * w, 0);
    const top3Pct = weights.slice(0, 3).reduce((sum, w) => sum + w, 0) * 100;
    const trimCount = sorted.filter((h) => h.isOverUpper).length;

    return {
      top1: sorted[0] ? { symbol: sorted[0].symbol, pct: weights[0] * 100 } : null,
      top3Pct,
      effectiveBets: hhi > 0 ? 1 / hhi : 0,
      trimCount,
    };
  }, [scopedHoldings, totalScopeValTHB]);

  // 1. Sector / Asset Class Breakdown
  const sectorBreakdown = useMemo(() => {
    const map: Record<string, number> = {};
    scopedHoldings.forEach((h) => {
      const key = h.assetClass || 'Other';
      const val = currency === 'THB' ? h.valueTHB : h.valueUSD;
      map[key] = (map[key] || 0) + val;
    });
    return Object.entries(map)
      .map(([name, value]) => ({ name, value: Math.round(value) }))
      .sort((a, b) => b.value - a.value);
  }, [scopedHoldings, currency]);

  // 2. Individual Holdings Breakdown within selected scope
  const assetBreakdown = useMemo(() => {
    const sorted = [...scopedHoldings].sort((a, b) => b.valueTHB - a.valueTHB);
    const top8 = sorted.slice(0, 8).map((h) => ({
      name: h.symbol,
      value: Math.round(currency === 'THB' ? h.valueTHB : h.valueUSD),
    }));
    const rest = sorted.slice(8).reduce((s, h) => s + (currency === 'THB' ? h.valueTHB : h.valueUSD), 0);
    if (rest > 0) top8.push({ name: 'Others', value: Math.round(rest) });
    return top8;
  }, [scopedHoldings, currency]);

  // 3. Actual vs Target Weight Drift Chart
  const driftChartData = useMemo(() => {
    return scopedHoldings
      .filter((h) => h.expectedPct > 0)
      .sort((a, b) => b.actualWeightPct - a.actualWeightPct)
      .map((h) => ({
        symbol: h.symbol,
        Actual: Number(h.actualWeightPct.toFixed(1)),
        Target: Number(h.expectedPct.toFixed(1)),
      }));
  }, [scopedHoldings]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
        <span className="text-xs font-semibold text-slate-300">Analyze Diversification Scope:</span>
        <div className="flex flex-wrap gap-2">
          {(['ALL', 'Growth Port', 'Dividend Port', 'Thai Mutual Fund', 'Thai Stock'] as PortfolioFilter[]).map((tab) => (
            <button
              key={tab}
              onClick={() => {
                setScope(tab);
                if (onCurrencyChange) {
                  if (tab === 'Growth Port' || tab === 'Dividend Port') {
                    onCurrencyChange('USD');
                  } else if (tab === 'Thai Stock' || tab === 'Thai Mutual Fund') {
                    onCurrencyChange('THB');
                  } else {
                    onCurrencyChange(currency);
                  }
                }
              }}
              className={`rounded-xl px-3 py-1.5 text-xs font-medium transition ${
                scope === tab ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {tab === 'ALL' ? 'Combined Net Worth' : tab}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-medium uppercase">Effective Number of Bets</span>
            <Layers className="h-4 w-4 text-indigo-400" />
          </div>
          <div className="mt-3 text-2xl font-bold text-white">{metrics.effectiveBets.toFixed(1)}</div>
          <div className="mt-1 text-xs text-slate-400">Out of {scopedHoldings.length} active positions</div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-medium uppercase">Largest Position</span>
            <ShieldCheck className="h-4 w-4 text-cyan-400" />
          </div>
          <div className="mt-3 text-2xl font-bold text-white">
            {metrics.top1 ? `${metrics.top1.symbol} (${metrics.top1.pct.toFixed(1)}%)` : '-'}
          </div>
          <div className="mt-1 text-xs text-slate-400">Top 3 Concentration: {metrics.top3Pct.toFixed(1)}%</div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-medium uppercase">Upper-Bound Trim Alerts</span>
            <AlertTriangle className={`h-4 w-4 ${metrics.trimCount > 0 ? 'text-amber-400' : 'text-emerald-400'}`} />
          </div>
          <div className={`mt-3 text-2xl font-bold ${metrics.trimCount > 0 ? 'text-amber-400' : 'text-emerald-400'}`}>
            {metrics.trimCount} Assets
          </div>
          <div className="mt-1 text-xs text-slate-400">Exceeding target upper threshold</div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-medium uppercase">Sectors / Themes</span>
            <Globe className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-3 text-2xl font-bold text-white">{sectorBreakdown.length} Categories</div>
          <div className="mt-1 text-xs text-slate-400">Scope: {scope === 'ALL' ? 'All Portfolios' : scope}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 lg:col-span-6">
          <h3 className="text-sm font-semibold text-white">Sector & Theme Exposure</h3>
          <p className="text-xs text-slate-400">Breakdown by sector category in {scope === 'ALL' ? 'All Portfolios' : scope}</p>
          <div className="mt-3 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={sectorBreakdown} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={52} outerRadius={82} paddingAngle={2}>
                  {sectorBreakdown.map((_, i) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '12px', color: '#fff' }}
                  formatter={(val: any) =>
                    currency === 'THB' ? formatMoney(Number(val), 0, 'THB') : formatMoney(0, Number(val), 'USD')
                  }
                />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 lg:col-span-6">
          <h3 className="text-sm font-semibold text-white">Asset Weight Breakdown</h3>
          <p className="text-xs text-slate-400">Top holdings concentration within {scope === 'ALL' ? 'All Portfolios' : scope}</p>
          <div className="mt-3 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={assetBreakdown} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={52} outerRadius={82} paddingAngle={2}>
                  {assetBreakdown.map((_, i) => (
                    <Cell key={i} fill={COLORS[(i + 3) % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '12px', color: '#fff' }}
                  formatter={(val: any) =>
                    currency === 'THB' ? formatMoney(Number(val), 0, 'THB') : formatMoney(0, Number(val), 'USD')
                  }
                />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {driftChartData.length > 0 && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
          <h3 className="text-sm font-semibold text-white">Actual vs. Target Weight (% of Sub-Portfolio)</h3>
          <p className="text-xs text-slate-400">
            Identify overweight positions approaching Upper Trim Limit vs. underweight DCA candidates
          </p>
          <div className="mt-4 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={driftChartData} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="symbol" stroke="#94a3b8" fontSize={11} />
                <YAxis stroke="#94a3b8" fontSize={11} unit="%" />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '12px', color: '#fff' }}
                  formatter={(val: any) => `${val}%`}
                />
                <Legend />
                <Bar dataKey="Actual" name="Actual Weight %" fill="#6366f1" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Target" name="Target Weight %" fill="#10b981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
}