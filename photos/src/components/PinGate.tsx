"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

interface PinGateProps {
  title: string;
  subtitle: string;
}

export function PinGate({ title, subtitle }: PinGateProps) {
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await fetch("/api/unlock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin }),
      });

      if (!res.ok) {
        setError("Incorrect PIN. Please try again.");
        setLoading(false);
        return;
      }

      router.refresh();
    } catch {
      setError("Something went wrong. Please try again.");
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center px-6 bg-[#faf9f6]">
      <div className="w-full max-w-sm text-center space-y-6">
        <div className="space-y-2">
          <p className="text-xs uppercase tracking-[0.25em] text-stone-500">
            {subtitle}
          </p>
          <h1 className="font-serif text-4xl font-normal tracking-wide text-stone-900">
            {title}
          </h1>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="gallery-pin" className="sr-only">
              Gallery PIN
            </label>
            <input
              id="gallery-pin"
              type="password"
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="Enter Gallery PIN"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              required
              className="w-full px-4 py-3 text-center tracking-[0.3em] border border-stone-300 bg-white text-stone-900 placeholder:tracking-normal placeholder:text-stone-400 focus:outline-none focus:border-stone-800 transition-colors"
            />
          </div>

          {error && (
            <p role="alert" className="text-sm text-red-600">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 px-6 bg-stone-900 text-white text-xs uppercase tracking-[0.2em] hover:bg-stone-800 disabled:opacity-50 transition-colors cursor-pointer"
          >
            {loading ? "Unlocking..." : "View Gallery"}
          </button>
        </form>
      </div>
    </main>
  );
}
