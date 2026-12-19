import { NextResponse } from 'next/server';

import {
  UnifiedDashboardData,
  UnifiedHolding,
  ClosedHistoryItem,
  HistoryPoint,
} from '@/types/portfolio';

/**
 * Helper สำหรับดึงข้อมูลจาก Google Apps Script Web App อย่างปลอดภัย
 * หาก API ใด API หนึ่งล้มเหลวจะโยน Error เฉพาะเส้นนั้น โดยไม่ทำให้ระบบทั้งหมดพัง
 */
async function safeFetchJson(name: string, url?: string, token?: string) {
  if (!url || !token) {
    console.warn(`[Portfolio API] Missing env vars for ${name}`);
    return null;
  }
  const res = await fetch(`${url}?token=${encodeURIComponent(token)}`, {
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error(`${name} HTTP ${res.status}`);
  }
  const json = await res.json();
  if (json.status !== 'success') {
    throw new Error(`${name} returned status: ${json.status}`);
  }
  return json;
}

export async function GET() {
  try {
    // ดึงข้อมูลจากทั้ง 3 แหล่งพร้อมกัน (กองทุนไทย, หุ้นสหรัฐฯ, หุ้นไทย & DR)
    const [fundResult, usResult, thResult] = await Promise.allSettled([
      safeFetchJson('Fund_API', process.env.FUND_API_URL, process.env.FUND_API_TOKEN),
      safeFetchJson('US_API', process.env.US_API_URL, process.env.US_API_TOKEN),
      safeFetchJson('TH_API', process.env.TH_API_URL, process.env.TH_API_TOKEN),
    ]);

    const fundJson = fundResult.status === 'fulfilled' ? fundResult.value : null;
    const usJson = usResult.status === 'fulfilled' ? usResult.value : null;
    const thJson = thResult.status === 'fulfilled' ? thResult.value : null;

    if (fundResult.status === 'rejected') console.error('Fund_API error:', fundResult.reason);
    if (usResult.status === 'rejected') console.error('US_API error:', usResult.reason);
    if (thResult.status === 'rejected') console.error('TH_API error:', thResult.reason);

    // หากล้มเหลวทั้งหมดทั้ง 3 เส้นจึงจะส่ง 500 กลับไป
    if (!fundJson && !usJson && !thJson) {
      throw new Error('All upstream portfolio APIs failed or returned empty payloads');
    }

    // อัตราแลกเปลี่ยน USD/THB (ใช้ค่าจาก US_API หรือค่า Fallback 34.05)
    const fxRate = Number(usJson?.meta?.usdThbRate) || 34.05;

    // ------------------------------------------------------------------------
    // 1. Normalize US Holdings (คำนวณ Unrealized P/L ใหม่จาก Value - Cost)
    // ------------------------------------------------------------------------
    const usHoldings: UnifiedHolding[] = (usJson?.activeHoldings || []).map((item: any) => {
      const costTHB = Number(item.costTHB) || 0;
      const costUSD = Number(item.costUSD) || 0;
      const valueTHB = Number(item.valueTHB) || 0;
      const valueUSD = Number(item.valueUSD) || 0;

      const plUSD = Number((valueUSD - costUSD).toFixed(2));
      const plTHB = Number((valueTHB - costTHB).toFixed(2));
      const plPct = costUSD > 0 ? Number(((plUSD / costUSD) * 100).toFixed(2)) : 0;

      return {
        id: item.id,
        symbol: item.symbol,
        portfolio: item.portfolio === 'Dividend Port' ? 'Dividend Port' : 'Growth Port',
        assetClass: item.sector || (item.portfolio === 'Dividend Port' ? 'US Dividend' : 'US Growth'),
        shares: Number(item.shares) || 0,
        costTHB,
        costUSD,
        avgCostNative: Number(item.avgCostUSD) || 0,
        currentPriceNative: Number(item.currentPriceUSD) || 0,
        nativeCurrency: 'USD',
        valueTHB,
        valueUSD,
        unrealizedPL_THB: plTHB,
        unrealizedPL_USD: plUSD,
        unrealizedPct: plPct,
        actualWeightPct: Number(item.actualPct) || 0,
        globalWeightPct: 0,
        expectedPct: Number(item.expectedPct) || 0,
        upperPct: Number(item.upperPct) || 0,
        driftPct: Number((Number(item.actualPct || 0) - Number(item.expectedPct || 0)).toFixed(2)),
        isOverUpper: Boolean(item.isOverUpper),
      };
    });

    // ------------------------------------------------------------------------
    // 2. Normalize Thai Fund Holdings (กองทุนรวมไทย)
    // ------------------------------------------------------------------------
    const fundHoldings: UnifiedHolding[] = (fundJson?.activeHoldings || []).map((item: any) => {
      const costTHB = Number(item.costTHB) || 0;
      const valueTHB = Number(item.valueTHB) || 0;
      const plTHB = Number((valueTHB - costTHB).toFixed(2));
      const plUSD = Number((plTHB / fxRate).toFixed(2));
      const plPct = costTHB > 0 ? Number(((plTHB / costTHB) * 100).toFixed(2)) : 0;

      const expectedPct = Number(item.expectedPct) || 0;
      const actualPct = Number(item.actualPct) || 0;
      const upperPct = expectedPct > 0 ? Number((expectedPct * 1.25).toFixed(2)) : 0;

      return {
        id: item.id,
        symbol: item.symbol,
        portfolio: 'Thai Mutual Fund',
        assetClass: item.assetClass || 'Mutual Fund',
        shares: Number(item.shares) || 0,
        costTHB,
        costUSD: Number((costTHB / fxRate).toFixed(2)),
        avgCostNative: Number(item.avgNav) || 0,
        currentPriceNative: Number(item.currentNav) || 0,
        nativeCurrency: 'THB',
        valueTHB,
        valueUSD: Number((valueTHB / fxRate).toFixed(2)),
        unrealizedPL_THB: plTHB,
        unrealizedPL_USD: plUSD,
        unrealizedPct: plPct,
        actualWeightPct: actualPct,
        globalWeightPct: 0,
        expectedPct,
        upperPct,
        driftPct: Number(item.driftPct) || Number((actualPct - expectedPct).toFixed(2)),
        isOverUpper: upperPct > 0 && actualPct > upperPct,
      };
    });

    // ------------------------------------------------------------------------
    // 3. Normalize Thai Stock & DR Holdings (รวมอยู่ภายใต้ portfolio = 'Thai Stock')
    // ------------------------------------------------------------------------
    const thHoldings: UnifiedHolding[] = (thJson?.activeHoldings || []).map((item: any) => {
      const costTHB = Number(item.costTHB) || 0;
      const valueTHB = Number(item.valueTHB) || 0;
      const plTHB = Number((valueTHB - costTHB).toFixed(2));
      const plUSD = Number((plTHB / fxRate).toFixed(2));
      const plPct = costTHB > 0 ? Number(((plTHB / costTHB) * 100).toFixed(2)) : 0;

      const expectedPct = Number(item.expectedPct) || 0;
      const actualPct = Number(item.actualPct) || 0;
      const upperPct = Number(item.upperPct) || (expectedPct > 0 ? Number((expectedPct * 1.25).toFixed(2)) : 0);

      return {
        id: item.id || `TH_${item.symbol}`,
        symbol: item.symbol,
        portfolio: 'Thai Stock', // รวมทั้ง Thai Stock และ Thai DR ไว้ใน Filter เดียวกัน
        assetClass: item.assetClass || (item.securityType === 'DR' ? 'DR' : 'Thai Equity'),
        shares: Number(item.shares) || 0,
        costTHB,
        costUSD: Number((costTHB / fxRate).toFixed(2)),
        avgCostNative: Number(item.avgCostTHB) || 0,
        currentPriceNative: Number(item.currentPriceTHB) || 0,
        nativeCurrency: 'THB',
        valueTHB,
        valueUSD: Number((valueTHB / fxRate).toFixed(2)),
        unrealizedPL_THB: plTHB,
        unrealizedPL_USD: plUSD,
        unrealizedPct: plPct,
        actualWeightPct: actualPct,
        globalWeightPct: 0,
        expectedPct,
        upperPct,
        driftPct: Number(item.driftPct) || Number((actualPct - expectedPct).toFixed(2)),
        isOverUpper: Boolean(item.isOverUpper) || (upperPct > 0 && actualPct > upperPct),
      };
    });

    const allHoldings = [...usHoldings, ...fundHoldings, ...thHoldings];

    // ------------------------------------------------------------------------
    // 4. Calculate Combined Totals & Global Weights
    // ------------------------------------------------------------------------
    const totalValueTHB = allHoldings.reduce((acc, h) => acc + h.valueTHB, 0);
    const totalValueUSD = allHoldings.reduce((acc, h) => acc + h.valueUSD, 0);
    const totalCostTHB = allHoldings.reduce((acc, h) => acc + h.costTHB, 0);
    const totalCostUSD = allHoldings.reduce((acc, h) => acc + h.costUSD, 0);

    // คำนวณสัดส่วนเทียบพอร์ตรวม (Global Weight) และเรียงจากมูลค่ามากไปน้อย
    allHoldings.forEach((h) => {
      h.globalWeightPct = totalValueTHB > 0 ? Number(((h.valueTHB / totalValueTHB) * 100).toFixed(2)) : 0;
    });
    allHoldings.sort((a, b) => b.valueTHB - a.valueTHB);

    const unrealizedPL_THB = totalValueTHB - totalCostTHB;
    const unrealizedPL_USD = totalValueUSD - totalCostUSD;
    const unrealizedPct = totalCostTHB > 0 ? (unrealizedPL_THB / totalCostTHB) * 100 : 0;

    // รวม Realized P/L จากทั้ง 3 พอร์ต
    const fundRealizedTHB = Number(fundJson?.summary?.realizedPL_THB) || 0;
    const thRealizedTHB = Number(thJson?.summary?.realizedPL_THB) || 0;
    const usRealizedUSD = Number(usJson?.summary?.realizedPL_USD) || 0;
    const realizedPL_THB = fundRealizedTHB + thRealizedTHB + usRealizedUSD * fxRate;
    const realizedPL_USD = realizedPL_THB / fxRate;

    // รวมเงินปันผลสุทธิจากหุ้นสหรัฐฯ และหุ้นไทย
    const netDividendUSD = Number(usJson?.summary?.netDividendUSD) || 0;
    const thNetDividendTHB = Number(thJson?.summary?.netDividendTHB) || 0;
    const netDividendTHB = netDividendUSD * fxRate + thNetDividendTHB;
    const totalNetDividendUSD = netDividendTHB / fxRate;

    const combinedProfitTHB = unrealizedPL_THB + realizedPL_THB + netDividendTHB;
    const combinedProfitUSD = unrealizedPL_USD + realizedPL_USD + totalNetDividendUSD;
    const combinedReturnPct = totalCostTHB > 0 ? (combinedProfitTHB / totalCostTHB) * 100 : 0;

    // ------------------------------------------------------------------------
    // 5. Merge Closed / Realized History (ประวัติการขายทำกำไร/ขาดทุน)
    // ------------------------------------------------------------------------
    const closedHistory: ClosedHistoryItem[] = [
      ...(usJson?.realizedBySymbol || []).map((r: any) => ({
        symbol: r.symbol,
        portfolio: r.portfolio || 'US Equity',
        category: r.sector || 'US Stock',
        trades: Number(r.trades) || 1,
        realizedPL_USD: Number(r.realizedPL_USD) || 0,
        realizedPL_THB: Number(r.realizedPL_THB) || Number(r.realizedPL_USD) * fxRate,
      })),
      ...(fundJson?.closedRealizedHistory || []).map((r: any) => ({
        symbol: r.symbol,
        portfolio: 'Thai Mutual Fund',
        category: r.assetClass || 'Mutual Fund',
        trades: Number(r.trades) || 1,
        realizedPL_THB: Number(r.realizedPL_THB) || 0,
        realizedPL_USD: Number((Number(r.realizedPL_THB) / fxRate).toFixed(2)),
      })),
      ...(thJson?.realizedBySymbol || []).map((r: any) => ({
        symbol: r.symbol,
        portfolio: 'Thai Stock',
        category: r.category || 'Thai Equity',
        trades: Number(r.trades) || 1,
        realizedPL_THB: Number(r.realizedPL_THB) || 0,
        realizedPL_USD: Number((Number(r.realizedPL_THB) / fxRate).toFixed(2)),
      })),
    ].sort((a, b) => b.realizedPL_THB - a.realizedPL_THB);

    // ------------------------------------------------------------------------
    // 6. Merge Multi-Year History (2023 - 2026)
    // ------------------------------------------------------------------------
    const yearMap: Record<string, HistoryPoint> = {};
    const ensureYear = (yr: string) => {
      if (!yearMap[yr]) {
        yearMap[yr] = {
          year: yr,
          totalCostTHB: 0,
          marketValueTHB: 0,
          growthPortTHB: 0,
          dividendPortTHB: 0,
          thaiFundTHB: 0,
        };
      }
      return yearMap[yr];
    };

    (usJson?.portfolioHistory || []).forEach((row: any) => {
      const yr = String(row.date || '').substring(0, 4);
      if (!yr) return;
      const pt = ensureYear(yr);
      pt.totalCostTHB += Number(row.totalCostTHB) || 0;
      pt.marketValueTHB += Number(row.marketValueTHB) || 0;
      if (row.portfolio === 'Growth Port') pt.growthPortTHB += Number(row.marketValueTHB) || 0;
      if (row.portfolio === 'Dividend Port') pt.dividendPortTHB += Number(row.marketValueTHB) || 0;
    });

    (fundJson?.portfolioHistory || []).forEach((row: any) => {
      const yr = String(row.date || '').substring(0, 4);
      if (!yr) return;
      const pt = ensureYear(yr);
      pt.totalCostTHB += Number(row.totalCostTHB) || 0;
      pt.marketValueTHB += Number(row.marketValueTHB) || 0;
      pt.thaiFundTHB += Number(row.marketValueTHB) || 0;
    });

    (thJson?.portfolioHistory || []).forEach((row: any) => {
      const yr = String(row.date || '').substring(0, 4);
      if (!yr) return;
      const pt = ensureYear(yr);
      pt.totalCostTHB += Number(row.totalCostTHB) || 0;
      pt.marketValueTHB += Number(row.marketValueTHB) || 0;
    });

    const historySeries = Object.values(yearMap).sort((a, b) => a.year.localeCompare(b.year));

    // ------------------------------------------------------------------------
    // 7. Merge Dividend Details (US + Thai Stock รวมทุกปี 2023–2026)
    //    ปรับชื่อฟิลด์ให้ตรงกับ src/types/portfolio.ts และ DividendsView.tsx 100%
    //    แก้ปัญหา key ซ้ำ, กราฟขึ้น ฿0 และ Income Contribution ขึ้น NaN%
    // ------------------------------------------------------------------------
    const usDiv = usJson?.dividendSummary || {};
    const thDiv = thJson?.dividendSummary || {};

    const thGrossTHB = Number(thDiv.totalGrossDivTHB) || 0;
    const thTaxTHB = Number(thDiv.totalTaxTHB) || 0;
    const thNetTHB = Number(thDiv.totalNetDivTHB) || 0;

    // 7.1 รวมรายชื่อหุ้นปันผล (bySymbol -> DividendSymbolItem)
    const symbolDivMap: Record<
      string,
      {
        symbol: string;
        payouts: number;
        grossDivUSD: number;
        taxUSD: number;
        netDivUSD: number;
        netDivTHB: number;
      }
    > = {};

    (usDiv.bySymbol || []).forEach((s: any) => {
      const sym = String(s.symbol || '').trim();
      if (!sym) return;
      const grossUSD = Number(s.grossDivUSD ?? s.grossUSD ?? 0);
      const taxUSD = Number(s.taxUSD ?? 0);
      const netUSD = Number(s.netDivUSD ?? s.netUSD ?? 0);
      const netTHB = Number(s.netDivTHB ?? s.netTHB ?? netUSD * fxRate);
      symbolDivMap[sym] = {
        symbol: sym,
        payouts: Number(s.payouts) || 0,
        grossDivUSD: Number(grossUSD.toFixed(2)),
        taxUSD: Number(taxUSD.toFixed(2)),
        netDivUSD: Number(netUSD.toFixed(2)),
        netDivTHB: Number(netTHB.toFixed(2)),
      };
    });

    (thDiv.bySymbol || []).forEach((s: any) => {
      const sym = String(s.symbol || '').trim();
      if (!sym) return;
      const grossUSD = (Number(s.grossTHB) || 0) / fxRate;
      const taxUSD = (Number(s.taxTHB) || 0) / fxRate;
      const netTHB = Number(s.netTHB) || 0;
      const netUSD = netTHB / fxRate;

      if (symbolDivMap[sym]) {
        symbolDivMap[sym].payouts += Number(s.payouts) || 0;
        symbolDivMap[sym].grossDivUSD = Number((symbolDivMap[sym].grossDivUSD + grossUSD).toFixed(2));
        symbolDivMap[sym].taxUSD = Number((symbolDivMap[sym].taxUSD + taxUSD).toFixed(2));
        symbolDivMap[sym].netDivUSD = Number((symbolDivMap[sym].netDivUSD + netUSD).toFixed(2));
        symbolDivMap[sym].netDivTHB = Number((symbolDivMap[sym].netDivTHB + netTHB).toFixed(2));
      } else {
        symbolDivMap[sym] = {
          symbol: sym,
          payouts: Number(s.payouts) || 0,
          grossDivUSD: Number(grossUSD.toFixed(2)),
          taxUSD: Number(taxUSD.toFixed(2)),
          netDivUSD: Number(netUSD.toFixed(2)),
          netDivTHB: Number(netTHB.toFixed(2)),
        };
      }
    });

    // 7.2 รวมรายการปันผลย่อยทั้งหมด (recentPayouts -> DividendPayoutLog)
    const combinedPayouts = [
      ...(usDiv.recentPayouts || []).map((p: any) => {
        const grossUSD = Number(p.grossUSD ?? p.grossDivUSD ?? 0);
        const taxUSD = Number(p.taxUSD ?? 0);
        const netUSD = Number(p.netUSD ?? p.netDivUSD ?? 0);
        const netTHB = Number(p.netTHB ?? p.netDivTHB ?? netUSD * fxRate);
        return {
          date: String(p.date || ''),
          symbol: String(p.symbol || ''),
          grossUSD: Number(grossUSD.toFixed(2)),
          taxUSD: Number(taxUSD.toFixed(2)),
          netUSD: Number(netUSD.toFixed(2)),
          netTHB: Number(netTHB.toFixed(2)),
        };
      }),
      ...(thDiv.recentPayouts || []).map((p: any) => {
        const grossTHB = Number(p.grossTHB) || 0;
        const taxTHB = Number(p.taxTHB) || 0;
        const netTHB = Number(p.netTHB) || 0;
        return {
          date: String(p.date || ''),
          symbol: String(p.symbol || ''),
          grossUSD: Number((grossTHB / fxRate).toFixed(2)),
          taxUSD: Number((taxTHB / fxRate).toFixed(2)),
          netUSD: Number((netTHB / fxRate).toFixed(2)),
          netTHB: Number(netTHB.toFixed(2)),
        };
      }),
    ]
      .filter((p) => p.date && p.symbol)
      .sort((a, b) => b.date.localeCompare(a.date));

    // 7.3 รวมรายปี (byYear) และรายเดือน (byMonth -> DividendMonthItem) จากรายการจริงทั้งหมด
    // ทำให้กราฟ YoY และปุ่มกรองปี (ALL / 2023 / 2024 / 2025 / 2026) มี Key ไม่ซ้ำและแสดงยอดครบ
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const yearDivMap: Record<string, { year: string; netDivUSD: number; netDivTHB: number }> = {};
    const monthDivMap: Record<
      string,
      { month: string; year: string; monthNum: number; netDivUSD: number; netDivTHB: number }
    > = {};

    combinedPayouts.forEach((p) => {
      if (p.date.length < 7) return;
      const yr = p.date.substring(0, 4);
      const mNum = Number(p.date.substring(5, 7));
      if (!yr || !mNum || mNum < 1 || mNum > 12) return;

      if (!yearDivMap[yr]) {
        yearDivMap[yr] = { year: yr, netDivUSD: 0, netDivTHB: 0 };
      }
      yearDivMap[yr].netDivUSD = Number((yearDivMap[yr].netDivUSD + p.netUSD).toFixed(2));
      yearDivMap[yr].netDivTHB = Number((yearDivMap[yr].netDivTHB + p.netTHB).toFixed(2));

      const mKey = `${yr}-${String(mNum).padStart(2, '0')}`;
      if (!monthDivMap[mKey]) {
        monthDivMap[mKey] = {
          month: monthNames[mNum - 1],
          year: yr,
          monthNum: mNum,
          netDivUSD: 0,
          netDivTHB: 0,
        };
      }
      monthDivMap[mKey].netDivUSD = Number((monthDivMap[mKey].netDivUSD + p.netUSD).toFixed(2));
      monthDivMap[mKey].netDivTHB = Number((monthDivMap[mKey].netDivTHB + p.netTHB).toFixed(2));
    });

    const dividendDetails = {
      totalGrossDivUSD: Number(((Number(usDiv.totalGrossDivUSD) || 0) + thGrossTHB / fxRate).toFixed(2)),
      totalTaxUSD: Number(((Number(usDiv.totalTaxUSD) || 0) + thTaxTHB / fxRate).toFixed(2)),
      totalNetDivUSD: Number(((Number(usDiv.totalNetDivUSD) || 0) + thNetTHB / fxRate).toFixed(2)),
      totalNetDivTHB: Number(
        ((Number(usDiv.totalNetDivTHB) || Number(usDiv.totalNetDivUSD || 0) * fxRate) + thNetTHB).toFixed(2)
      ),
      bySymbol: Object.values(symbolDivMap).sort((a, b) => b.netDivTHB - a.netDivTHB),
      byYear: Object.values(yearDivMap).sort((a, b) => a.year.localeCompare(b.year)),
      byMonth: Object.values(monthDivMap).sort((a, b) =>
        a.year !== b.year ? a.year.localeCompare(b.year) : a.monthNum - b.monthNum
      ),
      recentPayouts: combinedPayouts,
    };

    const responsePayload: UnifiedDashboardData = {
      updatedAt: new Date().toISOString(),
      usdThbRate: fxRate,
      summary: {
        totalValueTHB: Math.round(totalValueTHB),
        totalValueUSD: Number(totalValueUSD.toFixed(2)),
        totalCostTHB: Math.round(totalCostTHB),
        totalCostUSD: Number(totalCostUSD.toFixed(2)),
        unrealizedPL_THB: Math.round(unrealizedPL_THB),
        unrealizedPL_USD: Number(unrealizedPL_USD.toFixed(2)),
        unrealizedPct: Number(unrealizedPct.toFixed(2)),
        realizedPL_THB: Math.round(realizedPL_THB),
        realizedPL_USD: Number(realizedPL_USD.toFixed(2)),
        netDividendTHB: Math.round(netDividendTHB),
        netDividendUSD: Number(totalNetDividendUSD.toFixed(2)),
        combinedProfitTHB: Math.round(combinedProfitTHB),
        combinedProfitUSD: Number(combinedProfitUSD.toFixed(2)),
        combinedReturnPct: Number(combinedReturnPct.toFixed(2)),
      },
      holdings: allHoldings,
      closedHistory,
      dividendDetails,
      historySeries,
    };

    return NextResponse.json(responsePayload);
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to aggregate portfolio data' },
      { status: 500 }
    );
  }
}