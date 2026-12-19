import { NextRequest, NextResponse } from 'next/server';

const ALLOWED_PORTFOLIOS = new Set([
  'Growth Port',
  'Dividend Port',
  'Thai Stock',
  'Thai Mutual Fund',
]);

const ALLOWED_TYPES = new Set(['BUY', 'SELL', 'DIV']);

function sanitizeSheetText(value: unknown): string {
  const str = String(value ?? '').trim();
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      portfolio,
      broker,
      type,
      symbol,
      date,
      units,
      price,
      fee,
      totalThb,
      currency,
      note,
      pin,
    } = body;

    // 1. Fail-Closed Security PIN Check
    const requiredPin = process.env.ADD_TX_PIN;
    if (!requiredPin) {
      return NextResponse.json(
        { error: 'Server misconfigured: ADD_TX_PIN is not set' },
        { status: 500 }
      );
    }
    if (typeof pin !== 'string' || pin !== requiredPin) {
      return NextResponse.json({ error: 'Invalid PIN' }, { status: 401 });
    }

    // 2. Validate Portfolio & Trade Type
    if (!ALLOWED_PORTFOLIOS.has(portfolio)) {
      return NextResponse.json({ error: 'Invalid portfolio' }, { status: 400 });
    }
    if (!ALLOWED_TYPES.has(type)) {
      return NextResponse.json({ error: 'Invalid transaction type' }, { status: 400 });
    }

    // 3. Validate Symbol & Date (YYYY-MM-DD)
    const cleanSymbol = sanitizeSheetText(symbol).toUpperCase();
    if (!cleanSymbol) {
      return NextResponse.json({ error: 'Symbol is required' }, { status: 400 });
    }
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return NextResponse.json({ error: 'Invalid date format (expected YYYY-MM-DD)' }, { status: 400 });
    }

    // 4. Strict Numeric Validation
    const numUnits = Number(units);
    const numPrice = Number(price);
    const numFee = Number(fee ?? 0);
    const numTotalThb = Number(totalThb ?? 0);

    if (!Number.isFinite(numUnits) || numUnits <= 0) {
      return NextResponse.json({ error: 'Units must be a positive number' }, { status: 400 });
    }
    if (!Number.isFinite(numPrice) || numPrice <= 0) {
      return NextResponse.json({ error: 'Price must be a positive number' }, { status: 400 });
    }
    if (!Number.isFinite(numFee) || numFee < 0) {
      return NextResponse.json({ error: 'Fee cannot be negative' }, { status: 400 });
    }
    if (!Number.isFinite(numTotalThb) || numTotalThb < 0) {
      return NextResponse.json({ error: 'Total THB cannot be negative' }, { status: 400 });
    }

    // 5. Route to the matching Google Apps Script Web App
    let url: string | undefined;
    let token: string | undefined;

    if (portfolio === 'Growth Port' || portfolio === 'Dividend Port') {
      url = process.env.US_API_URL;
      token = process.env.US_API_TOKEN;
    } else if (portfolio === 'Thai Mutual Fund') {
      url = process.env.FUND_API_URL;
      token = process.env.FUND_API_TOKEN;
    } else if (portfolio === 'Thai Stock') {
      url = process.env.TH_API_URL;
      token = process.env.TH_API_TOKEN;
    }

    if (!url || !token) {
      return NextResponse.json(
        { error: 'Server misconfigured: Missing API URL or TOKEN for this portfolio' },
        { status: 500 }
      );
    }

    const resolvedCurrency =
      currency || (portfolio === 'Growth Port' || portfolio === 'Dividend Port' ? 'USD' : 'THB');

    // 6. Send POST to Google Apps Script
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        token,
        portfolio,
        broker: sanitizeSheetText(broker),
        type,
        symbol: cleanSymbol,
        date,
        units: numUnits,
        price: numPrice,
        fee: numFee,
        totalThb: numTotalThb,
        currency: resolvedCurrency,
        note: sanitizeSheetText(note),
      }),
    });

    const text = await res.text();
    let data: any;
    try {
      data = JSON.parse(text);
    } catch {
      return NextResponse.json(
        { error: `Apps Script returned HTML (Status ${res.status}): check doPost & New Version` },
        { status: 500 }
      );
    }

    if (!res.ok || data.error) {
      return NextResponse.json({ error: data.error || 'Failed to save transaction' }, { status: 500 });
    }

    return NextResponse.json({ ok: true, row: data.row });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Server error' }, { status: 500 });
  }
}