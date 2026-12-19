"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";
import { AuthSplitShell } from "@/components/auth/auth-split-shell";
import { GoogleAuthButton } from "@/components/auth/google-auth-button";

interface ErrorResponse {
  error?: string;
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const oauthError = searchParams.get("error");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const displayedError = error ?? oauthError;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      if (!response.ok) {
        const data = (await response.json()) as ErrorResponse;
        setError(data.error ?? "Invalid email or password");
        setSubmitting(false);
        return;
      }

      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Network error while signing in");
      setSubmitting(false);
    }
  }

  return (
    <AuthSplitShell>
      <div className="mb-6 space-y-1.5">
        <h1 className="font-serif text-[32px] font-semibold leading-[38px] tracking-[-0.35px] text-[#202923]">
          Welcome back
        </h1>
        <p className="text-[14px] text-[#566158]">
          Sign in to manage your Instagram AI agent and inbox.
        </p>
      </div>

      <GoogleAuthButton />

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <div className="space-y-1.5">
          <label
            htmlFor="email"
            className="block text-[13px] font-medium text-[#202923]"
          >
            Work email
          </label>
          <input
            id="email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@brand.com"
            className="w-full rounded-[10px] border border-[#D3DDD5] bg-white px-3.5 py-2.5 text-[14px] text-[#202923] outline-none transition-colors focus:border-[#16794C]"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="password"
            className="block text-[13px] font-medium text-[#202923]"
          >
            Password
          </label>
          <input
            id="password"
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter your password"
            className="w-full rounded-[10px] border border-[#D3DDD5] bg-white px-3.5 py-2.5 text-[14px] text-[#202923] outline-none transition-colors focus:border-[#16794C]"
          />
        </div>

        {displayedError && (
          <p className="rounded-[10px] bg-[#FFEDEA] px-3.5 py-2.5 text-[13px] text-[#BA1A1A]">
            {displayedError}
          </p>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-[10px] bg-[#16794C] px-4 py-2.5 text-[14px] font-medium text-white transition-opacity duration-100 hover:opacity-95 disabled:opacity-50"
        >
          {submitting ? "Signing in..." : "Sign In"}
        </button>
      </form>

      <p className="mt-6 text-center text-[13px] text-[#566158]">
        Don&apos;t have an account?{" "}
        <Link
          href="/signup"
          className="font-medium text-[#16794C] underline-offset-4 hover:underline"
        >
          Create account
        </Link>
      </p>
    </AuthSplitShell>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}
