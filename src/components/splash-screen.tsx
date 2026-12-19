"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const SPLASH_STORAGE_KEY = "dmly_splash_seen";

type SplashBeat = 0 | 1 | 2 | 3;

export function SplashScreen() {
  const [beat, setBeat] = useState<SplashBeat>(0);
  const [exiting, setExiting] = useState(false);
  const timersRef = useRef<number[]>([]);

  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  }, []);

  const dismiss = useCallback(() => {
    clearTimers();
    try {
      sessionStorage.setItem(SPLASH_STORAGE_KEY, "1");
    } catch {
      // Ignore storage errors in restricted browsing modes.
    }
    setExiting(false);
    setBeat(0);
  }, [clearTimers]);

  useEffect(() => {
    try {
      if (sessionStorage.getItem(SPLASH_STORAGE_KEY) === "1") {
        return;
      }
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        sessionStorage.setItem(SPLASH_STORAGE_KEY, "1");
        return;
      }
    } catch {
      return;
    }

    const t0 = window.setTimeout(() => setBeat(1), 0);
    const t1 = window.setTimeout(() => setBeat(2), 550);
    const t2 = window.setTimeout(() => setBeat(3), 1150);
    const t3 = window.setTimeout(() => setExiting(true), 1600);
    const t4 = window.setTimeout(() => dismiss(), 1900);

    timersRef.current = [t0, t1, t2, t3, t4];

    return () => {
      clearTimers();
    };
  }, [clearTimers, dismiss]);

  if (beat === 0) {
    return null;
  }

  return (
    <div
      role="status"
      aria-label="DMly loading sequence"
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#F3F7F4] px-6 transition-all duration-300 ease-out ${
        exiting ? "-translate-y-4 opacity-0" : "translate-y-0 opacity-100"
      }`}
    >
      <div className="flex min-h-[120px] flex-col items-center justify-center gap-4 text-center">
        {beat === 1 && (
          <div className="animate-dmly-pop inline-flex items-center gap-2 rounded-full border border-[#D3DDD5] bg-white px-5 py-2.5 shadow-[var(--shadow-editorial)]">
            <span className="font-mono text-[15px] font-medium text-[#202923]">
              &ldquo;price?&rdquo;
            </span>
          </div>
        )}

        {beat === 2 && (
          <div className="animate-dmly-pop flex flex-col items-center gap-3">
            <div className="h-[2px] w-24 overflow-hidden rounded-full bg-[#D3DDD5]">
              <div className="animate-dmly-spark h-full w-full bg-[#16794C]" />
            </div>
            <div className="inline-flex items-center gap-2.5 rounded-full border border-[#D3DDD5] bg-[#E8F4E9] px-5 py-2.5 shadow-[var(--shadow-editorial)]">
              <span
                className="h-2.5 w-2.5 rounded-full bg-[#16794C]"
                aria-hidden="true"
              />
              <span className="font-mono text-[14px] font-medium tabular-nums text-[#003920]">
                ₹299 · In stock →
              </span>
            </div>
          </div>
        )}

        {beat === 3 && (
          <div className="animate-dmly-pop flex flex-col items-center gap-1.5">
            <span className="font-serif text-[44px] font-semibold leading-none tracking-[-0.5px] text-[#202923]">
              DMly
            </span>
            <span className="text-[14px] font-medium text-[#566158]">
              Every comment. Handled.
            </span>
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={dismiss}
        className="fixed bottom-6 right-6 rounded-[10px] border border-[#D3DDD5] bg-white px-3.5 py-1.5 text-[12px] font-medium text-[#566158] transition-colors duration-100 hover:bg-[#EEF2EB] hover:text-[#202923]"
      >
        Skip
      </button>
    </div>
  );
}
