'use client';

interface Props {
  text?: string;
}

export default function LoadingOverlay({ text = 'Syncing portfolios...' }: Props) {
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#060911]/95 backdrop-blur-md">
      <div className="relative flex h-36 w-36 items-center justify-center">
        {/* แสง Glow ฟุ้งๆ ด้านหลังโลโก้ */}
        <div className="absolute inset-0 animate-pulse rounded-full bg-gradient-to-tr from-emerald-500/30 via-cyan-500/20 to-indigo-500/30 blur-2xl" />

        {/* วงแหวนหมุนรอบโลโก้ */}
        <div className="absolute inset-0 animate-spin rounded-full border-2 border-slate-800 border-t-emerald-400 border-r-indigo-400" />

        {/* กรอบสี่เหลี่ยมมุมโค้ง ลด scale ให้เห็น EW ครบไม่ตัดขอบ */}
        <div className="relative h-24 w-24 overflow-hidden rounded-2xl border border-slate-700/80 bg-[#0d1522] shadow-2xl">
          <img
            src="/loading.gif"
            alt="Loading..."
            className="h-full w-full scale-[1.35] object-cover"
          />
        </div>
      </div>

      {/* ข้อความโหลดแบบไล่สี */}
      <p className="mt-6 animate-pulse bg-gradient-to-r from-emerald-300 via-cyan-300 to-indigo-300 bg-clip-text text-sm font-semibold tracking-wide text-transparent">
        {text}
      </p>
      <p className="mt-1.5 text-[11px] tracking-wider text-slate-500 uppercase">
        Wealth & Asset Allocation Command
      </p>
    </div>
  );
}