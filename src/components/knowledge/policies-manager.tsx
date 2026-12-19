"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import {
  POLICY_TYPES,
  type PolicyTypeValue,
} from "@/modules/knowledge/policy.schema";

export interface PolicyItem {
  id: string;
  type: PolicyTypeValue;
  title: string;
  content: string;
  isActive: boolean;
}

interface PoliciesManagerProps {
  initialPolicies: PolicyItem[];
}

interface PolicyApiResponse {
  policy?: PolicyItem;
  error?: string;
}

const POLICY_TYPE_META: Record<
  PolicyTypeValue,
  {
    label: string;
    titlePlaceholder: string;
    contentPlaceholder: string;
    badgeClass: string;
  }
> = {
  shipping: {
    label: "Shipping",
    titlePlaceholder: "Pan-India Shipping",
    contentPlaceholder:
      "Free shipping above ₹499; ₹60 flat rate below. Delivery in 3–5 business days.",
    badgeClass:
      "border border-[#BFE2CE] bg-[#E8F5EE] text-[#16794C]",
  },
  refund: {
    label: "Refund",
    titlePlaceholder: "7-Day Replacement Policy",
    contentPlaceholder:
      "Damaged or leaking jars are replaced free within 7 days of delivery with an unboxing photo.",
    badgeClass:
      "border border-[#F3D8A6] bg-[#FEF6E6] text-[#9A5B13]",
  },
  promo: {
    label: "Promo",
    titlePlaceholder: "FESTIVE10 Promo",
    contentPlaceholder:
      "Use code FESTIVE10 for 10% off orders above ₹799. Valid until Sunday.",
    badgeClass:
      "border border-[#DCE5DD] bg-[#F1F5F2] text-[#17221B]",
  },
  guardrail: {
    label: "Guardrail",
    titlePlaceholder: "No Medical Claims",
    contentPlaceholder:
      "Never make medical or health cure claims. Only share verified ingredients and nutrition facts.",
    badgeClass:
      "border border-[#F2C9C5] bg-[#FDF1F0] text-[#B42318]",
  },
};

function normalizePolicyType(value: string): PolicyTypeValue {
  return (POLICY_TYPES as readonly string[]).includes(value)
    ? (value as PolicyTypeValue)
    : "shipping";
}

export function PoliciesManager({ initialPolicies }: PoliciesManagerProps) {
  const router = useRouter();
  const [policies, setPolicies] = useState<PolicyItem[]>(initialPolicies);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [type, setType] = useState<PolicyTypeValue>("shipping");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [isActive, setIsActive] = useState(true);

  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  function resetForm() {
    setEditingId(null);
    setType("shipping");
    setTitle("");
    setContent("");
    setIsActive(true);
  }

  function startEditing(policy: PolicyItem) {
    setEditingId(policy.id);
    setType(normalizePolicyType(policy.type));
    setTitle(policy.title);
    setContent(policy.content);
    setIsActive(policy.isActive);
    setFeedback(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback(null);
    setSubmitting(true);

    try {
      const endpoint = editingId
        ? `/api/policies/${editingId}`
        : "/api/policies";
      const method = editingId ? "PATCH" : "POST";

      const response = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type,
          title,
          content,
          isActive,
        }),
      });

      const data = (await response.json()) as PolicyApiResponse;
      if (!response.ok || !data.policy) {
        setFeedback({
          type: "error",
          text: data.error ?? "Failed to save policy.",
        });
        setSubmitting(false);
        return;
      }

      const savedPolicy = data.policy;
      if (editingId) {
        setPolicies((prev) =>
          prev.map((item) => (item.id === editingId ? savedPolicy : item))
        );
        setFeedback({ type: "success", text: `Updated "${savedPolicy.title}".` });
      } else {
        setPolicies((prev) => [savedPolicy, ...prev]);
        setFeedback({ type: "success", text: `Added "${savedPolicy.title}".` });
      }

      resetForm();
      setSubmitting(false);
      router.refresh();
    } catch {
      setFeedback({
        type: "error",
        text: "Network error while saving policy.",
      });
      setSubmitting(false);
    }
  }

  async function handleToggleActive(policy: PolicyItem) {
    setBusyId(policy.id);
    setFeedback(null);

    try {
      const response = await fetch(`/api/policies/${policy.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !policy.isActive }),
      });

      const data = (await response.json()) as PolicyApiResponse;
      if (!response.ok || !data.policy) {
        setFeedback({
          type: "error",
          text: data.error ?? "Failed to update policy status.",
        });
        setBusyId(null);
        return;
      }

      const updated = data.policy;
      setPolicies((prev) =>
        prev.map((item) => (item.id === policy.id ? updated : item))
      );
      setBusyId(null);
      router.refresh();
    } catch {
      setFeedback({
        type: "error",
        text: "Network error while updating policy status.",
      });
      setBusyId(null);
    }
  }

  async function handleDelete(policy: PolicyItem) {
    setBusyId(policy.id);
    setFeedback(null);

    try {
      const response = await fetch(`/api/policies/${policy.id}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        const data = (await response.json()) as PolicyApiResponse;
        setFeedback({
          type: "error",
          text: data.error ?? "Failed to delete policy.",
        });
        setBusyId(null);
        return;
      }

      setPolicies((prev) => prev.filter((item) => item.id !== policy.id));
      if (editingId === policy.id) {
        resetForm();
      }
      setFeedback({ type: "success", text: `Deleted "${policy.title}".` });
      setBusyId(null);
      router.refresh();
    } catch {
      setFeedback({
        type: "error",
        text: "Network error while deleting policy.",
      });
      setBusyId(null);
    }
  }

  const currentMeta = POLICY_TYPE_META[type];

  return (
    <div className="space-y-6">
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="space-y-5 rounded-2xl border border-[#DCE5DD] bg-white p-6 shadow-sm"
      >
        <div className="flex items-center justify-between border-b border-[#DCE5DD] pb-4">
          <div>
            <h2 className="text-lg font-semibold text-[#17221B]">
              {editingId ? "Edit Policy or Rule" : "Add Policy, Promo, or Guardrail"}
            </h2>
            <p className="mt-1 text-sm text-[#5A6B60]">
              Define exact shipping, refund, promo, and AI guardrail rules.
            </p>
          </div>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="rounded-xl border border-[#DCE5DD] bg-white px-3 py-1.5 text-xs font-medium text-[#17221B] hover:bg-[#EDF2EE]"
            >
              Cancel Edit
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor="policy-type"
              className="block text-sm font-medium text-[#17221B]"
            >
              Type
            </label>
            <select
              id="policy-type"
              value={type}
              onChange={(e) => setType(normalizePolicyType(e.target.value))}
              className="w-full rounded-xl border border-[#DCE5DD] bg-[#F9FBF9] px-3 py-2 text-sm text-[#17221B] focus:border-[#16794C] focus:ring-2 focus:ring-[#16794C]/15 focus:outline-none"
            >
              {POLICY_TYPES.map((policyType) => (
                <option key={policyType} value={policyType}>
                  {POLICY_TYPE_META[policyType].label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="policy-title"
              className="block text-sm font-medium text-[#17221B]"
            >
              Title
            </label>
            <input
              id="policy-title"
              type="text"
              required
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={currentMeta.titlePlaceholder}
              className="w-full rounded-xl border border-[#DCE5DD] bg-[#F9FBF9] px-3 py-2 text-sm text-[#17221B] placeholder:text-[#7A8C80] focus:border-[#16794C] focus:ring-2 focus:ring-[#16794C]/15 focus:outline-none"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="policy-content"
            className="block text-sm font-medium text-[#17221B]"
          >
            Rule / Policy Details
          </label>
          <textarea
            id="policy-content"
            rows={3}
            required
            maxLength={2000}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder={currentMeta.contentPlaceholder}
            className="w-full rounded-xl border border-[#DCE5DD] bg-[#F9FBF9] px-3 py-2 text-sm text-[#17221B] placeholder:text-[#7A8C80] focus:border-[#16794C] focus:ring-2 focus:ring-[#16794C]/15 focus:outline-none"
          />
          <p className="text-xs text-[#5A6B60]">
            {content.length}/2000 characters
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <label className="flex cursor-pointer items-center gap-2.5">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 rounded border-[#DCE5DD] accent-[#16794C]"
            />
            <span className="text-sm font-medium text-[#17221B]">
              Active (visible to AI agent)
            </span>
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="rounded-xl bg-[#16794C] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#12623D] disabled:opacity-50"
          >
            {submitting
              ? "Saving..."
              : editingId
                ? "Update Policy"
                : "Add Policy"}
          </button>
        </div>

        {feedback && (
          <div
            role="status"
            className={`rounded-xl px-4 py-3 text-sm ${
              feedback.type === "success"
                ? "border border-[#BFE2CE] bg-[#E8F5EE] text-[#12623D]"
                : "border border-[#F2C9C5] bg-[#FDF1F0] text-[#B42318]"
            }`}
          >
            {feedback.text}
          </div>
        )}
      </form>

      <section className="space-y-3">
        <h3 className="text-base font-semibold text-[#17221B]">
          Configured Policies &amp; Rules ({policies.length})
        </h3>

        {policies.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#DCE5DD] bg-white p-8 text-center text-sm text-[#5A6B60]">
            No policies or promos configured yet. Add your first rule above.
          </div>
        ) : (
          <div className="space-y-3">
            {policies.map((policy) => {
              const isBusy = busyId === policy.id;
              const meta = POLICY_TYPE_META[normalizePolicyType(policy.type)];

              return (
                <article
                  key={policy.id}
                  className="rounded-2xl border border-[#DCE5DD] bg-white p-5 shadow-sm"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${meta.badgeClass}`}
                        >
                          {meta.label}
                        </span>
                        <h4 className="text-base font-semibold text-[#17221B]">
                          {policy.title}
                        </h4>
                        <span
                          className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                            policy.isActive
                              ? "border border-[#BFE2CE] bg-[#E8F5EE] text-[#16794C]"
                              : "border border-[#DCE5DD] bg-[#F1F5F2] text-[#5A6B60]"
                          }`}
                        >
                          {policy.isActive ? "Active" : "Inactive"}
                        </span>
                      </div>

                      <p className="text-sm text-[#5A6B60]">
                        {policy.content}
                      </p>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleToggleActive(policy)}
                        className="rounded-xl border border-[#DCE5DD] bg-white px-2.5 py-1.5 text-xs font-medium text-[#17221B] transition-colors hover:bg-[#EDF2EE] disabled:opacity-50"
                      >
                        {policy.isActive ? "Deactivate" : "Activate"}
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => startEditing(policy)}
                        className="rounded-xl border border-[#DCE5DD] bg-white px-2.5 py-1.5 text-xs font-medium text-[#17221B] transition-colors hover:bg-[#EDF2EE] disabled:opacity-50"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleDelete(policy)}
                        className="rounded-xl border border-[#F2C9C5] bg-[#FDF1F0] px-2.5 py-1.5 text-xs font-medium text-[#B42318] transition-colors hover:bg-[#FADBD8] disabled:opacity-50"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
