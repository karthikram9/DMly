"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const SPLASH_STORAGE_KEY = "dmly_splash_seen";

export function SplashScreen() {
  const [visible, setVisible] = useState(false);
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
    setVisible(false);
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

    const tStart = window.setTimeout(() => setVisible(true), 0);
    const tExit = window.setTimeout(() => setExiting(true), 2500);
    const tDone = window.setTimeout(() => dismiss(), 3000);

    timersRef.current = [tStart, tExit, tDone];

    return () => {
      clearTimers();
    };
  }, [clearTimers, dismiss]);

  if (!visible) {
    return null;
  }

  return (
    <div
      role="status"
      aria-label="DMly splash reveal"
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0D0F10] px-6 transition-all duration-500 ease-out ${
        exiting ? "-translate-y-4 opacity-0" : "translate-y-0 opacity-100"
      }`}
    >
      <div className="relative flex items-center justify-center">
        {/* Subtle emerald-white radial halo for the 1.8s–2.5s glow */}
        <div
          aria-hidden="true"
          className="animate-dmly-halo-pulse pointer-events-none absolute -inset-x-12 -inset-y-8 rounded-full bg-[radial-gradient(circle,rgba(52,211,153,0.22)_0%,rgba(22,121,76,0.12)_45%,transparent_75%)] blur-2xl"
        />

        {/* Masked D -> mly -> Glow Wordmark */}
        <div className="animate-dmly-wordmark-glow relative flex items-baseline font-serif text-[clamp(4.5rem,12vw,8.5rem)] font-bold leading-none tracking-[-0.03em]">
          <span className="inline-block overflow-hidden py-1">
            <span className="animate-dmly-d-rise inline-block">D</span>
          </span>
          <span className="inline-block overflow-hidden py-1">
            <span className="animate-dmly-mly-slide inline-block">mly</span>
          </span>
        </div>
      </div>

      <button
        type="button"
        onClick={dismiss}
        className="fixed bottom-6 right-6 rounded-[10px] border border-white/15 bg-white/5 px-3.5 py-1.5 text-[12px] font-medium text-white/70 transition-colors duration-100 hover:bg-white/10 hover:text-white"
      >
        Skip
      </button>
    </div>
  );
}
