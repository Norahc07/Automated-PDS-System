import Link from "next/link";

export default function HomePage() {
  return (
    <main className="min-h-screen">
      <header className="bg-[#0c2340] text-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
          <div>
            <p className="text-[11px] font-semibold tracking-[0.18em] text-amber-200">CIVIL SERVICE COMMISSION</p>
            <p className="text-sm text-white/75">CS Form No. 212 · Revised 2026</p>
          </div>
          <Link href="/staff/login" className="text-sm text-amber-100 underline-offset-4 hover:underline">Staff counter</Link>
        </div>
      </header>
      <div className="mx-auto max-w-5xl px-4 py-10">
        <p className="text-sm font-semibold uppercase tracking-[0.16em] text-amber-700">Walk-in PDS desk</p>
        <h1 className="mt-2 max-w-2xl font-serif text-4xl leading-tight text-[#0c2340] sm:text-5xl">Personal Data Sheet intake, queue, and printing</h1>
        <p className="mt-4 max-w-2xl text-base leading-7 text-slate-700">Clients can fill the form on their phone, or staff can encode it at the counter. Returning clients update only what changed. The print file is the official CS Form No. 212 workbook: pages C1–C4, with a continuation sheet only when a section has more rows than the form.</p>
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          <Link href="/kiosk" className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm hover:border-[#0c2340]">
            <p className="text-xs font-semibold uppercase tracking-wide text-amber-700">Client</p>
            <h2 className="mt-2 font-serif text-2xl text-[#0c2340]">Self-service kiosk</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">Start a new PDS or update an existing one. Progress stays on the phone if the signal drops.</p>
          </Link>
          <Link href="/staff/login" className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm hover:border-[#0c2340]">
            <p className="text-xs font-semibold uppercase tracking-wide text-amber-700">Counter</p>
            <h2 className="mt-2 font-serif text-2xl text-[#0c2340]">Bring in a PDS</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">Open a previous workbook or a client already on file, adjust the answers, then preview, print, or save the Excel file.</p>
          </Link>
        </div>
      </div>
    </main>
  );
}
