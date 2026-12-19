"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { AuthSplitShell } from "@/components/auth/auth-split-shell";
import { GoogleAuthButton } from "@/components/auth/google-auth-button";

interface ErrorResponse {
  error?: string;
}

export default function SignupPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    if (!acceptedTerms) {
      setError("Please accept the terms to create your account.");
      return;
    }

    setSubmitting(true);

    try {
      const response = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, businessName, email, password }),
      });

      if (!response.ok) {
        const data = (await response.json()) as ErrorResponse;
        setError(data.error ?? "Unable to create account");
        setSubmitting(false);
        return;
      }

      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Network error while creating account");
      setSubmitting(false);
    }
  }

  return (
    <AuthSplitShell>
      <div className="mb-6 space-y-1.5">
        <h1 className="font-serif text-[32px] font-semibold leading-[38px] tracking-[-0.35px] text-[#202923]">
          Create your account
        </h1>
        <p className="text-[14px] text-[#566158]">
          Set up your DMly workspace to automate Instagram buyer DMs.
        </p>
      </div>

      <GoogleAuthButton />

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <div className="space-y-1.5">
          <label
            htmlFor="name"
            className="block text-[13px] font-medium text-[#202923]"
          >
            Full name
          </label>
          <input
            id="name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Aarav Mehta"
            className="w-full rounded-[10px] border border-[#D3DDD5] bg-white px-3.5 py-2.5 text-[14px] text-[#202923] outline-none transition-colors focus:border-[#16794C]"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="businessName"
            className="block text-[13px] font-medium text-[#202923]"
          >
            Business name
          </label>
          <input
            id="businessName"
            type="text"
            required
            value={businessName}
            onChange={(e) => setBusinessName(e.target.value)}
            placeholder="Glow Botanics"
            className="w-full rounded-[10px] border border-[#D3DDD5] bg-white px-3.5 py-2.5 text-[14px] text-[#202923] outline-none transition-colors focus:border-[#16794C]"
          />
        </div>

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

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Min. 8 characters"
              className="w-full rounded-[10px] border border-[#D3DDD5] bg-white px-3.5 py-2.5 text-[14px] text-[#202923] outline-none transition-colors focus:border-[#16794C]"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="confirmPassword"
              className="block text-[13px] font-medium text-[#202923]"
            >
              Confirm password
            </label>
            <input
              id="confirmPassword"
              type="password"
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Repeat password"
              className="w-full rounded-[10px] border border-[#D3DDD5] bg-white px-3.5 py-2.5 text-[14px] text-[#202923] outline-none transition-colors focus:border-[#16794C]"
            />
          </div>
        </div>

        <label className="flex cursor-pointer items-start gap-2.5 pt-1">
          <input
            type="checkbox"
            required
            checked={acceptedTerms}
            onChange={(e) => setAcceptedTerms(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-[#D3DDD5] accent-[#16794C]"
          />
          <span className="text-[12px] leading-[18px] text-[#566158]">
            I agree to the DMly Terms of Service and Privacy Policy.
          </span>
        </label>

        {error && (
          <p className="rounded-[10px] bg-[#FFEDEA] px-3.5 py-2.5 text-[13px] text-[#BA1A1A]">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-[10px] bg-[#16794C] px-4 py-2.5 text-[14px] font-medium text-white transition-opacity duration-100 hover:opacity-95 disabled:opacity-50"
        >
          {submitting ? "Creating account..." : "Create Account"}
        </button>
      </form>

      <p className="mt-6 text-center text-[13px] text-[#566158]">
        Already have an account?{" "}
        <Link
          href="/login"
          className="font-medium text-[#16794C] underline-offset-4 hover:underline"
        >
          Sign in
        </Link>
      </p>
    </AuthSplitShell>
  );
}
