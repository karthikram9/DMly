"use client";

import { useCallback, useEffect, useState } from "react";

interface HealthPayload {
  status: "ok" | "degraded" | "error";
  db: "connected" | "disconnected";
  pgvector: boolean;
  timestamp: string;
  error?: string;
}

async function fetchHealth(): Promise<HealthPayload> {
  try {
    const response = await fetch("/api/health", { cache: "no-store" });
    return (await response.json()) as HealthPayload;
  } catch {
    return {
      status: "error",
      db: "disconnected",
      pgvector: false,
      timestamp: new Date().toISOString(),
      error: "Unable to reach /api/health",
    };
  }
}

export function HealthIndicator() {
  const [health, setHealth] = useState<HealthPayload | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    let active = true;
    void fetchHealth().then((data) => {
      if (active) {
        setHealth(data);
        setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const handleRefresh = useCallback(async () => {
    setLoading(true);
    const data = await fetchHealth();
    setHealth(data);
    setLoading(false);
  }, []);

  const isHealthy = health?.status === "ok" && health.pgvector;

  return (
    <div className="w-full max-w-md rounded-xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span
            className={`h-2.5 w-2.5 rounded-full ${
              loading
                ? "animate-pulse bg-amber-400"
                : isHealthy
                  ? "bg-emerald-500"
                  : "bg-rose-500"
            }`}
            aria-hidden="true"
          />
          <span className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
            Database Status
          </span>
        </div>
        <button
          type="button"
          onClick={() => void handleRefresh()}
          disabled={loading}
          className="rounded-md border border-zinc-200 px-2.5 py-1 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
        >
          {loading ? "Checking..." : "Refresh"}
        </button>
      </div>

      <dl className="mt-4 space-y-2 text-sm">
        <div className="flex justify-between">
          <dt className="text-zinc-500 dark:text-zinc-400">PostgreSQL</dt>
          <dd className="font-mono text-zinc-900 dark:text-zinc-100">
            {loading ? "..." : (health?.db ?? "unknown")}
          </dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-zinc-500 dark:text-zinc-400">pgvector</dt>
          <dd className="font-mono text-zinc-900 dark:text-zinc-100">
            {loading ? "..." : health?.pgvector ? "enabled" : "unavailable"}
          </dd>
        </div>
        {health?.timestamp && (
          <div className="flex justify-between">
            <dt className="text-zinc-500 dark:text-zinc-400">Checked</dt>
            <dd className="font-mono text-xs text-zinc-600 dark:text-zinc-400">
              {new Date(health.timestamp).toLocaleTimeString()}
            </dd>
          </div>
        )}
      </dl>

      {health?.error && !loading && (
        <p className="mt-3 rounded-md bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
          {health.error}
        </p>
      )}
    </div>
  );
}
