"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { primaryButton } from "@/components/form/controls";

export function LoginForm({ showStarterPin }: { showStarterPin: boolean }) {
  const router = useRouter();
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    const response = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pin }),
    });
    if (!response.ok) {
      setError("Incorrect counter PIN.");
      return;
    }
    router.replace("/staff/import");
  }

  return (
    <main className="mx-auto max-w-sm px-4 py-16">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-amber-700">Staff counter</p>
      <h1 className="mt-2 font-serif text-4xl text-[#0c2340]">Counter PIN</h1>
      <form onSubmit={(event) => void submit(event)} className="mt-6 space-y-3">
        <input value={pin} onChange={(event) => setPin(event.target.value)} type="password" inputMode="numeric" autoFocus className="w-full rounded-md border border-stone-300 px-3 py-3 text-lg tracking-[0.3em]" />
        {error ? <p className="text-sm text-red-700">{error}</p> : null}
        <button className={primaryButton} type="submit">Enter the queue</button>
      </form>
      {showStarterPin ? <p className="mt-4 text-xs leading-5 text-slate-500">This local counter starts with PIN 2468. Change STAFF_PIN in the environment file before a real deployment.</p> : null}
    </main>
  );
}
