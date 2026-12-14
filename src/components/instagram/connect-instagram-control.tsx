"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { InstagramConnectionStatus } from "@/modules/instagram/oauth";

interface ConnectInstagramControlProps {
  initialStatus: InstagramConnectionStatus;
}

export function ConnectInstagramControl({
  initialStatus,
}: ConnectInstagramControlProps) {
  const router = useRouter();
  const [status, setStatus] = useState<InstagramConnectionStatus>(initialStatus);
  const [disconnecting, setDisconnecting] = useState(false);

  async function handleDisconnect() {
    setDisconnecting(true);
    try {
      const response = await fetch("/api/instagram/disconnect", {
        method: "DELETE",
      });
      if (response.ok) {
        setStatus({ connected: false });
        router.refresh();
      }
    } finally {
      setDisconnecting(false);
    }
  }

  if (status.connected && status.username) {
    return (
      <div className="flex flex-col gap-1.5">
        <div className="inline-flex max-w-full items-center gap-2 rounded-full border border-[#D3DDD5] bg-white px-3 py-1 font-mono text-[12px] font-medium text-[#202923]">
          <span
            className="h-2 w-2 shrink-0 rounded-full bg-[#16794C]"
            aria-hidden="true"
          />
          <span className="truncate">@{status.username} connected</span>
        </div>
        <button
          type="button"
          disabled={disconnecting}
          onClick={() => void handleDisconnect()}
          className="self-start px-1 text-[11px] font-medium text-[#566158] underline-offset-2 hover:text-[#BA1A1A] hover:underline disabled:opacity-50"
        >
          {disconnecting ? "Disconnecting..." : "Disconnect"}
        </button>
      </div>
    );
  }

  return (
    <a
      href="/api/instagram/oauth/start"
      className="inline-flex w-full items-center justify-center gap-2 rounded-[10px] border border-[#16794C] bg-[#16794C] px-3 py-2 text-[12px] font-medium text-white transition-opacity duration-100 hover:opacity-95"
    >
      Connect Instagram
    </a>
  );
}
