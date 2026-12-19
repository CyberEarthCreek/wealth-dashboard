'use client';

import React, { useRef, useState } from 'react';
import { X, Save, Loader2, Calendar } from 'lucide-react';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

const BROKER_OPTIONS: Record<string, string[]> = {
  'Growth Port': ['Dime', 'InnovestX', 'Webull'],
  'Dividend Port': ['Dime', 'InnovestX', 'Webull'],
  'Thai Stock': ['InnovestX', 'Liberator', 'KSecurities', 'Bualuang'],
  'Thai Mutual Fund': ['SCBAM', 'InnovestX', 'Finnomena', 'K-My Funds'],
};

function sanitizeNumberInput(value: string): string {
  // ตัดเลข 0 นำหน้าเกินจำเป็น (เช่น 04000 -> 4000, 02.35 -> 2.35) แต่ยังเก็บ 0.5 หรือ 0 เดี่ยวๆ ได้
  if (value.length > 1 && value.startsWith('0') && !value.startsWith('0.')) {
    return value.replace(/^0+/, '') || '0';
  }
  return value;
}

export default function AddTransactionModal({ isOpen, onClose, onSuccess }: Props) {
  const dateInputRef = useRef<HTMLInputElement>(null);

  const [portfolio, setPortfolio] = useState('Growth Port');
  const [broker, setBroker] = useState(BROKER_OPTIONS['Growth Port'][0]);
  const [type, setType] = useState<'BUY' | 'SELL' | 'DIV'>('BUY');
  const [symbol, setSymbol] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [units, setUnits] = useState('');
  const [price, setPrice] = useState('');
  const [fee, setFee] = useState('');
  const [totalThb, setTotalThb] = useState('');
  const [note, setNote] = useState('');
  const [pin, setPin] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  if (!isOpen) return null;

  const isUSD = portfolio === 'Growth Port' || portfolio === 'Dividend Port';
  const currency = isUSD ? 'USD' : 'THB';
  const symbolSign = isUSD ? '$' : '฿';

  const handlePortfolioChange = (nextPort: string) => {
    setPortfolio(nextPort);
    setBroker(BROKER_OPTIONS[nextPort]?.[0] || '');
    if (nextPort !== 'Growth Port' && nextPort !== 'Dividend Port') {
      setTotalThb('');
    }
  };

  const openDatePicker = () => {
    const el = dateInputRef.current;
    if (!el) return;
    if (typeof el.showPicker === 'function') {
      el.showPicker();
    } else {
      el.focus();
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErr(null);

    try {
      const res = await fetch('/api/transaction', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          portfolio,
          broker,
          type,
          symbol,
          date,
          units,
          price,
          fee: fee === '' ? '0' : fee,
          totalThb: isUSD ? (totalThb === '' ? '0' : totalThb) : '0',
          currency,
          note,
          pin,
        }),
      });
      const json = await res.json();
      if (!res.ok || json.error) throw new Error(json.error || 'Error saving');

      setSymbol('');
      setUnits('');
      setPrice('');
      setFee('');
      setTotalThb('');
      setNote('');
      onSuccess();
      onClose();
    } catch (error: any) {
      setErr(error.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
        <div className="mb-5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold text-white">Add Transaction</h2>
            <span
              className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                isUSD
                  ? 'bg-indigo-500/20 text-indigo-300'
                  : 'bg-emerald-500/20 text-emerald-300'
              }`}
            >
              {currency} ({symbolSign})
            </span>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-slate-400">Portfolio</label>
              <select
                value={portfolio}
                onChange={(e) => handlePortfolioChange(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white outline-none focus:border-indigo-500"
              >
                <option value="Growth Port">Growth Port (US - USD)</option>
                <option value="Dividend Port">Dividend Port (US - USD)</option>
                <option value="Thai Stock">Thai Stock / DR (THB)</option>
                <option value="Thai Mutual Fund">Thai Mutual Fund (THB)</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-slate-400">Broker</label>
              <select
                value={broker}
                onChange={(e) => setBroker(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white outline-none focus:border-indigo-500"
              >
                {(BROKER_OPTIONS[portfolio] || []).map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-slate-400">Type</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as 'BUY' | 'SELL' | 'DIV')}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white outline-none focus:border-indigo-500"
              >
                <option value="BUY">BUY</option>
                <option value="SELL">SELL</option>
                <option value="DIV">DIV</option>
              </select>
            </div>
            <div className="col-span-2">
              <label className="mb-1 block text-slate-400">Symbol / Fund</label>
              <input
                required
                placeholder={isUSD ? 'e.g. AAPL, PANW, SCHD' : 'e.g. TTB, SCBSEM(E)'}
                value={symbol}
                onChange={(e) => setSymbol(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white uppercase outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-slate-400">Date</label>
              <div className="relative">
                <input
                  ref={dateInputRef}
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 py-2 pl-3 pr-9 text-white outline-none [color-scheme:dark] focus:border-indigo-500 [&::-webkit-calendar-picker-indicator]:opacity-0"
                />
                <button
                  type="button"
                  onClick={openDatePicker}
                  aria-label="Open calendar"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-300 transition hover:text-white"
                >
                  <Calendar className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-slate-400">Units</label>
              <input
                type="number"
                step="any"
                required
                placeholder="0"
                value={units}
                onChange={(e) => setUnits(sanitizeNumberInput(e.target.value))}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div className={`grid gap-3 ${isUSD ? 'grid-cols-3' : 'grid-cols-2'}`}>
            <div>
              <label className="mb-1 block text-slate-400">
                Price ({currency} {symbolSign})
              </label>
              <input
                type="number"
                step="any"
                required
                placeholder="0"
                value={price}
                onChange={(e) => setPrice(sanitizeNumberInput(e.target.value))}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-slate-400">
                Fee ({isUSD ? 'THB ฿' : `${currency} ${symbolSign}`})
              </label>
              <input
                type="number"
                step="any"
                placeholder="0"
                value={fee}
                onChange={(e) => setFee(sanitizeNumberInput(e.target.value))}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white outline-none focus:border-indigo-500"
              />
            </div>
            {isUSD && (
              <div>
                <label className="mb-1 block text-slate-400">Total THB (฿)</label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  placeholder="0"
                  value={totalThb}
                  onChange={(e) => setTotalThb(sanitizeNumberInput(e.target.value))}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white outline-none focus:border-indigo-500"
                />
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-slate-400">Note (Optional)</label>
              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="DCA / Rebalance"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-slate-400">Security PIN</label>
              <input
                type="password"
                autoComplete="off"
                required
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="••••"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          {err && <p className="rounded-lg bg-rose-500/10 px-3 py-2 text-rose-400">{err}</p>}

          <div className="mt-2 flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-700 px-4 py-2 font-semibold text-slate-300 hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              Save Transaction
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}