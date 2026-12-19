"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import {
  TONE_OF_VOICE_OPTIONS,
  type ToneOfVoice,
} from "@/modules/knowledge/business-profile.schema";

export interface BusinessProfileFormData {
  name: string;
  brandDescription: string | null;
  location: string | null;
  toneOfVoice: string;
  primaryCtaUrl: string | null;
  escalationContact: string | null;
  aiEnabled: boolean;
}

interface BusinessProfileFormProps {
  initialBusiness: BusinessProfileFormData;
}

interface ApiResponse {
  business?: BusinessProfileFormData;
  error?: string;
}

function normalizeTone(value: string): ToneOfVoice {
  return (TONE_OF_VOICE_OPTIONS as readonly string[]).includes(value)
    ? (value as ToneOfVoice)
    : "friendly";
}

export function BusinessProfileForm({
  initialBusiness,
}: BusinessProfileFormProps) {
  const router = useRouter();
  const [name, setName] = useState(initialBusiness.name);
  const [brandDescription, setBrandDescription] = useState(
    initialBusiness.brandDescription ?? ""
  );
  const [location, setLocation] = useState(initialBusiness.location ?? "");
  const [toneOfVoice, setToneOfVoice] = useState<ToneOfVoice>(
    normalizeTone(initialBusiness.toneOfVoice)
  );
  const [primaryCtaUrl, setPrimaryCtaUrl] = useState(
    initialBusiness.primaryCtaUrl ?? ""
  );
  const [escalationContact, setEscalationContact] = useState(
    initialBusiness.escalationContact ?? ""
  );
  const [aiEnabled, setAiEnabled] = useState(initialBusiness.aiEnabled);
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setStatusMessage(null);

    try {
      const response = await fetch("/api/business", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          brandDescription: brandDescription || null,
          location: location || null,
          toneOfVoice,
          primaryCtaUrl: primaryCtaUrl || null,
          escalationContact: escalationContact || null,
          aiEnabled,
        }),
      });

      const data = (await response.json()) as ApiResponse;

      if (!response.ok) {
        setStatusMessage({
          type: "error",
          text: data.error ?? "Failed to save business profile",
        });
        setSaving(false);
        return;
      }

      setStatusMessage({
        type: "success",
        text: "Brand & agent settings saved.",
      });
      setSaving(false);
      router.refresh();
    } catch {
      setStatusMessage({
        type: "error",
        text: "Network error while saving settings.",
      });
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      className="space-y-6 rounded-xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
    >
      <div className="flex flex-col gap-4 border-b border-zinc-100 pb-5 sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800">
        <div>
          <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">
            Brand &amp; AI Agent Settings
          </h2>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Configure how DMly represents your brand and when the AI replies.
          </p>
        </div>

        <label className="flex cursor-pointer items-center gap-3 self-start rounded-lg border border-zinc-200 bg-zinc-50 px-3.5 py-2 dark:border-zinc-700 dark:bg-zinc-950">
          <input
            type="checkbox"
            checked={aiEnabled}
            onChange={(e) => setAiEnabled(e.target.checked)}
            className="h-4 w-4 rounded border-zinc-300 text-zinc-900 accent-zinc-900 dark:accent-zinc-100"
          />
          <span className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
            AI Agent {aiEnabled ? "Enabled" : "Paused"}
          </span>
        </label>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label
            htmlFor="business-name"
            className="block text-sm font-medium text-zinc-700 dark:text-zinc-300"
          >
            Business Name
          </label>
          <input
            id="business-name"
            type="text"
            required
            minLength={2}
            maxLength={100}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Glow Botanics"
            className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-zinc-400"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="tone-of-voice"
            className="block text-sm font-medium text-zinc-700 dark:text-zinc-300"
          >
            Tone of Voice
          </label>
          <select
            id="tone-of-voice"
            value={toneOfVoice}
            onChange={(e) => setToneOfVoice(normalizeTone(e.target.value))}
            className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm capitalize text-zinc-900 outline-none focus:border-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-zinc-400"
          >
            {TONE_OF_VOICE_OPTIONS.map((tone) => (
              <option key={tone} value={tone} className="capitalize">
                {tone}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="brand-description"
          className="block text-sm font-medium text-zinc-700 dark:text-zinc-300"
        >
          Brand Description
        </label>
        <textarea
          id="brand-description"
          rows={4}
          maxLength={2000}
          value={brandDescription}
          onChange={(e) => setBrandDescription(e.target.value)}
          placeholder="Homemade small-batch mango & garlic pickles crafted with cold-pressed mustard oil. Ships pan-India in 3-5 business days."
          className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-zinc-400"
        />
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          {brandDescription.length}/2000 characters
        </p>
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="business-location"
          className="block text-sm font-medium text-zinc-700 dark:text-zinc-300"
        >
          Business Location
        </label>
        <input
          id="business-location"
          type="text"
          maxLength={200}
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          placeholder="Hyderabad, Telangana, India (pickup available)"
          className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-zinc-400"
        />
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label
            htmlFor="primary-cta-url"
            className="block text-sm font-medium text-zinc-700 dark:text-zinc-300"
          >
            Primary CTA / Checkout URL
          </label>
          <input
            id="primary-cta-url"
            type="url"
            value={primaryCtaUrl}
            onChange={(e) => setPrimaryCtaUrl(e.target.value)}
            placeholder="https://yourbrand.com/shop"
            className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-zinc-400"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="escalation-contact"
            className="block text-sm font-medium text-zinc-700 dark:text-zinc-300"
          >
            Escalation Contact
          </label>
          <input
            id="escalation-contact"
            type="text"
            maxLength={200}
            value={escalationContact}
            onChange={(e) => setEscalationContact(e.target.value)}
            placeholder="WhatsApp +91 98765 43210 or support@brand.com"
            className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-zinc-400"
          />
        </div>
      </div>

      {statusMessage && (
        <div
          role="status"
          className={`rounded-lg px-4 py-3 text-sm ${
            statusMessage.type === "success"
              ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"
              : "bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300"
          }`}
        >
          {statusMessage.text}
        </div>
      )}

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-zinc-900 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-zinc-800 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
        >
          {saving ? "Saving..." : "Save Settings"}
        </button>
      </div>
    </form>
  );
}
