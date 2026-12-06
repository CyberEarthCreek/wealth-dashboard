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
} from 'recharts';
import { Coins, Calendar, Percent, Receipt } from 'lucide-react';
import { CurrencyMode, UnifiedDashboardData, UnifiedHolding } from '@/types/portfolio';
import { formatMoney } from '@/lib/formatters';

interface Props {
  dividendDetails: UnifiedDashboardData['dividendDetails'];
  holdings: UnifiedHolding[];
  currency: CurrencyMode;
  fxRate: number;
}

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const YEAR_COLORS: Record<string, string> = {
  '2023': '#64748b',
  '2024': '#06b6d4',
  '2025': '#6366f1',
  '2026': '#10b981',
};

export default function DividendsView({ dividendDetails, holdings, currency, fxRate }: Props) {
  const [selectedYear, setSelectedYear] = useState<string>('ALL');

  const divHoldings = holdings.filter((h) => h.portfolio === 'Dividend Port');
  const divPortCostUSD = divHoldings.reduce((s, h) => s + h.costUSD, 0);
  const divPortValUSD = divHoldings.reduce((s, h) => s + h.valueUSD, 0);

  // Latest full 12-month or current year dividend run-rate
  const currentYearDivUSD =
    dividendDetails.byYear.find((y) => y.year === '2026')?.netDivUSD ||
    dividendDetails.byYear[dividendDetails.byYear.length - 1]?.netDivUSD ||
    0;

  const yieldOnCost = divPortCostUSD > 0 ? (currentYearDivUSD / divPortCostUSD) * 100 : 0;
  const currentYield = divPortValUSD > 0 ? (currentYearDivUSD / divPortValUSD) * 100 : 0;
  const monthlyAvgUSD = currentYearDivUSD / 12;

  // Build Snowball-style 12-Month Grouped Comparison Chart (Jan - Dec across years)
  const years = useMemo(() => Array.from(new Set(dividendDetails.byMonth.map((m) => m.year))).sort(), [dividendDetails.byMonth]);

  const monthlyComparisonData = useMemo(() => {
    return MONTH_NAMES.map((label, idx) => {
      const mNum = idx + 1;
      const row: Record<string, any> = { month: label };
      years.forEach((yr) => {
        const found = dividendDetails.byMonth.find((item) => item.year === yr && item.monthNum === mNum);
        const valUSD = found ? found.netDivUSD : 0;
        row[yr] = currency === 'THB' ? Math.round(valUSD * fxRate) : Number(valUSD.toFixed(2));
      });
      return row;
    });
  }, [dividendDetails.byMonth, years, currency, fxRate]);

  const filteredPayouts = useMemo(() => {
    if (selectedYear === 'ALL') return dividendDetails.recentPayouts;
    return dividendDetails.recentPayouts.filter((p) => p.date.startsWith(selectedYear));
  }, [dividendDetails.recentPayouts, selectedYear]);

  return (
    <div className="space-y-6">
      {/* Top 4 Snowball Dividend KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-medium uppercase">All-Time Net Dividends</span>
            <Coins className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-3 text-2xl font-bold text-emerald-400">
            {formatMoney(dividendDetails.totalNetDivTHB, dividendDetails.totalNetDivUSD, currency)}
          </div>
          <div className="mt-1 text-xs text-slate-400">
            Withholding Tax Paid: {formatMoney(dividendDetails.totalTaxUSD * fxRate, dividendDetails.totalTaxUSD, currency)}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-medium uppercase">2026 Annual Income</span>
            <Calendar className="h-4 w-4 text-indigo-400" />
          </div>
          <div className="mt-3 text-2xl font-bold text-white">
            {formatMoney(currentYearDivUSD * fxRate, currentYearDivUSD, currency)}
          </div>
          <div className="mt-1 text-xs text-slate-400">
            Avg {formatMoney(monthlyAvgUSD * fxRate, monthlyAvgUSD, currency)} / month
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-medium uppercase">Yield on Cost (Div Port)</span>
            <Percent className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-3 text-2xl font-bold text-amber-300">{yieldOnCost.toFixed(2)}%</div>
          <div className="mt-1 text-xs text-slate-400">Current Yield: {currentYield.toFixed(2)}%</div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-medium uppercase">Dividend Payers</span>
            <Receipt className="h-4 w-4 text-cyan-400" />
          </div>
          <div className="mt-3 text-2xl font-bold text-white">{dividendDetails.bySymbol.length} Tickers</div>
          <div className="mt-1 text-xs text-slate-400">
            Top Payer: {dividendDetails.bySymbol[0]?.symbol || '-'}
          </div>
        </div>
      </div>

      {/* Middle: Monthly Cashflow YoY Bar Chart + Top Payers Breakdown */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 lg:col-span-7">
          <h3 className="text-sm font-semibold text-white">Monthly Dividend Income (YoY Comparison)</h3>
          <p className="text-xs text-slate-400">Net payouts after 15% US withholding tax</p>
          <div className="mt-4 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyComparisonData} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="month" stroke="#94a3b8" fontSize={12} />
                <YAxis stroke="#94a3b8" fontSize={12} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '12px', color: '#fff' }}
                  formatter={(val: any) =>
                    currency === 'THB' ? formatMoney(Number(val), 0, 'THB') : formatMoney(0, Number(val), 'USD')
                  }
                />
                <Legend />
                {years.map((yr) => (
                  <Bar key={yr} dataKey={yr} fill={YEAR_COLORS[yr] || '#8b5cf6'} radius={[4, 4, 0, 0]} />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Income Contribution by Ticker */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 lg:col-span-5">
          <h3 className="text-sm font-semibold text-white">Income Contribution by Asset</h3>
          <p className="text-xs text-slate-400">Cumulative Net Dividends Received</p>
          <div className="mt-4 space-y-3.5 max-h-72 overflow-y-auto pr-1">
            {dividendDetails.bySymbol.map((item) => {
              const sharePct =
                dividendDetails.totalNetDivUSD > 0 ? (item.netDivUSD / dividendDetails.totalNetDivUSD) * 100 : 0;
              return (
                <div key={item.symbol}>
                  <div className="flex items-center justify-between text-xs">
                    <div>
                      <span className="font-bold text-white">{item.symbol}</span>
                      <span className="ml-2 text-[11px] text-slate-400">({item.payouts} payouts)</span>
                    </div>
                    <div className="text-right">
                      <span className="font-semibold text-emerald-400">
                        {formatMoney(item.netDivTHB, item.netDivUSD, currency)}
                      </span>
                      <span className="ml-1.5 text-[11px] text-slate-500">{sharePct.toFixed(1)}%</span>
                    </div>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400"
                      style={{ width: `${Math.min(sharePct, 100)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom: Recent Dividend Payouts Table */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-white">Dividend Payout Ledger</h3>
            <p className="text-xs text-slate-400">Latest 30 dividend distributions</p>
          </div>
          <div className="flex gap-1.5">
            {['ALL', ...years].map((yr) => (
              <button
                key={yr}
                onClick={() => setSelectedYear(yr)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium ${
                  selectedYear === yr ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {yr}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-2.5">Date</th>
                <th className="py-2.5">Ticker</th>
                <th className="py-2.5 text-right">Gross (USD)</th>
                <th className="py-2.5 text-right">Tax 15% (USD)</th>
                <th className="py-2.5 text-right">Net Received</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {filteredPayouts.map((log, idx) => (
                <tr key={idx} className="hover:bg-slate-800/40">
                  <td className="py-2.5 text-slate-300">{log.date}</td>
                  <td className="py-2.5 font-bold text-white">{log.symbol}</td>
                  <td className="py-2.5 text-right text-slate-400">${log.grossUSD.toFixed(2)}</td>
                  <td className="py-2.5 text-right text-rose-400">-${log.taxUSD.toFixed(2)}</td>
                  <td className="py-2.5 text-right font-semibold text-emerald-400">
                    {formatMoney(log.netTHB, log.netUSD, currency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}