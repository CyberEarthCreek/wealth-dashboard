'use client';

import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { RefreshCw, ArrowRightLeft, Plus } from 'lucide-react';
import LoadingOverlay from '@/components/LoadingOverlay';
import AddTransactionModal from '@/components/AddTransactionModal';
import { CurrencyMode, PortfolioFilter, UnifiedDashboardData } from '@/types/portfolio';
import KpiCards from '@/components/KpiCards';
import AllocationCharts from '@/components/AllocationCharts';
import HoldingsTable from '@/components/HoldingsTable';
import DividendsView from '@/components/DividendsView';
import DiversificationView from '@/components/DiversificationView';
import { formatMoney } from '@/lib/formatters';

export default function DashboardPage() {
  const [data, setData] = useState<UnifiedDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currency, setCurrency] = useState<CurrencyMode>('THB');
  const [portfolioFilter, setPortfolioFilter] = useState<PortfolioFilter>('ALL');
  const [activeTab, setActiveTab] = useState<'overview' | 'dividends' | 'diversification' | 'realized'>('overview');
  const [isAddOpen, setIsAddOpen] = useState(false);

  const handlePortfolioFilterChange = (nextFilter: PortfolioFilter) => {
    setPortfolioFilter(nextFilter);
    if (nextFilter === 'Growth Port' || nextFilter === 'Dividend Port') {
      setCurrency('USD');
    } else if (nextFilter === 'Thai Stock' || nextFilter === 'Thai Mutual Fund') {
      setCurrency('THB');
    }
  };

  const fetchDashboard = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/portfolio');
      const json = await res.json();
      if (!res.ok || json.error) throw new Error(json.error || 'Error loading portfolio');
      setData(json);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, []);

  // แสดง GIF Loading Overlay ตอนเปิดเว็บครั้งแรก
  if (loading && !data) {
    return <LoadingOverlay text="Syncing 3 portfolios..." />;
  }

  if (error || !data) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-slate-950 p-6 text-center text-rose-400">
        <p className="text-sm font-medium">Failed to load portfolio data: {error}</p>
        <button onClick={fetchDashboard} className="rounded-xl bg-indigo-600 px-4 py-2 text-xs text-white">
          Retry Sync
        </button>
      </div>
    );
  }

  const navTabs = [
    { id: 'overview', label: 'Overview & Holdings' },
    { id: 'dividends', label: 'Dividends Analytics' },
    { id: 'diversification', label: 'Diversification & Rebalance' },
    { id: 'realized', label: `Realized P/L (${data.closedHistory.length})` },
  ] as const;

  return (
    <main className="min-h-screen bg-slate-950 px-4 py-6 text-slate-100 sm:px-8">
      {/* แสดง GIF Loading Overlay ทับหน้าจอระหว่างกดปุ่ม Sync */}
      {loading && <LoadingOverlay text="Refreshing latest prices..." />}

      <div className="mx-auto max-w-7xl space-y-6">
        <header className="flex flex-col justify-between gap-4 border-b border-slate-800 pb-5 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
              Wealth & Asset Allocation Command
            </h1>
            <p className="mt-0.5 text-xs text-slate-400">
              FX Rate: ฿{data.usdThbRate.toFixed(2)} / USD • Last Synced:{' '}
              {new Date(data.updatedAt).toLocaleTimeString('th-TH')}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <motion.button
              whileTap={{ scale: 0.96 }}
              onClick={() => setCurrency(currency === 'THB' ? 'USD' : 'THB')}
              className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-indigo-300 transition hover:border-indigo-500"
            >
              <ArrowRightLeft className="h-3.5 w-3.5" />
              Currency: {currency}
            </motion.button>

            <motion.button
              whileTap={{ scale: 0.96 }}
              onClick={() => setIsAddOpen(true)}
              className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500"
            >
              <Plus className="h-3.5 w-3.5" />
              Add
            </motion.button>

            <motion.button
              whileTap={{ scale: 0.96 }}
              onClick={fetchDashboard}
              disabled={loading}
              className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Sync
            </motion.button>
          </div>
        </header>

        <KpiCards summary={data.summary} currency={currency} />

        {/* Spring-Animated Navigation Tabs */}
        <div className="relative flex gap-6 overflow-x-auto border-b border-slate-800 text-xs font-semibold">
          {navTabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`relative whitespace-nowrap pb-3 transition-colors ${
                  isActive ? 'text-white' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab.label}
                {isActive && (
                  <motion.div
                    layoutId="mainNavUnderline"
                    transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                    className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-500"
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Smooth Content Cross-Fade & Slide */}
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            className="space-y-6"
          >
            {activeTab === 'overview' && (
              <>
                <AllocationCharts
                  holdings={data.holdings}
                  historySeries={data.historySeries}
                  currency={currency}
                  fxRate={data.usdThbRate}
                  selectedPortfolio={portfolioFilter}
                />
                <HoldingsTable
                  holdings={data.holdings}
                  currency={currency}
                  filter={portfolioFilter}
                  onFilterChange={handlePortfolioFilterChange}
                />
              </>
            )}

            {activeTab === 'dividends' && (
              <DividendsView
                dividendDetails={data.dividendDetails}
                holdings={data.holdings}
                currency={currency}
                fxRate={data.usdThbRate}
              />
            )}

            {activeTab === 'diversification' && (
              <DiversificationView
                holdings={data.holdings}
                currency={currency}
                onCurrencyChange={setCurrency}
              />
            )}

            {activeTab === 'realized' && (
              <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
                <h3 className="text-sm font-semibold text-white">Closed Positions Realized P/L (US + Thai Funds)</h3>
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-800 text-slate-400">
                        <th className="py-2.5">Symbol</th>
                        <th className="py-2.5">Portfolio</th>
                        <th className="py-2.5">Category</th>
                        <th className="py-2.5 text-right">Sell Trades</th>
                        <th className="py-2.5 text-right">Realized P/L</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {data.closedHistory.map((item, idx) => {
                        const isPos = (currency === 'THB' ? item.realizedPL_THB : item.realizedPL_USD) >= 0;
                        return (
                          <tr key={idx} className="hover:bg-slate-800/40">
                            <td className="py-2.5 font-bold text-white">{item.symbol}</td>
                            <td className="py-2.5 text-slate-300">{item.portfolio}</td>
                            <td className="py-2.5 text-slate-400">{item.category}</td>
                            <td className="py-2.5 text-right text-slate-300">{item.trades}</td>
                            <td
                              className={`py-2.5 text-right font-semibold ${
                                isPos ? 'text-emerald-400' : 'text-rose-400'
                              }`}
                            >
                              {formatMoney(item.realizedPL_THB, item.realizedPL_USD, currency)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Modal สำหรับเพิ่มรายการซื้อ/ขาย/ปันผล */}
      <AddTransactionModal
        isOpen={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        onSuccess={fetchDashboard}
      />
    </main>
  );
}