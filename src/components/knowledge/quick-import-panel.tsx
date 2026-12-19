"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type {
  ExtractedFaq,
  ExtractedKnowledge,
  ExtractedPolicy,
  ExtractedProduct,
} from "@/modules/knowledge/quick-import.schema";

interface PreviewProductRow extends ExtractedProduct {
  selected: boolean;
}

interface PreviewPolicyRow extends ExtractedPolicy {
  selected: boolean;
}

interface PreviewFaqRow extends ExtractedFaq {
  selected: boolean;
}

interface PreviewState {
  products: PreviewProductRow[];
  policies: PreviewPolicyRow[];
  faqs: PreviewFaqRow[];
}

interface PreviewApiResponse {
  extracted?: ExtractedKnowledge;
  error?: string;
}

interface CommitApiResponse {
  result?: {
    productsImported: number;
    policiesImported: number;
    faqChunksImported: number;
  };
  error?: string;
}

export function QuickImportPanel() {
  const router = useRouter();
  const [rawText, setRawText] = useState("");
  const [extracting, setExtracting] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [preview, setPreview] = useState<PreviewState | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  async function handleExtract() {
    setFeedback(null);
    setExtracting(true);

    try {
      const response = await fetch("/api/knowledge/import/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rawText }),
      });

      const data = (await response.json()) as PreviewApiResponse;
      if (!response.ok || !data.extracted) {
        setFeedback({
          type: "error",
          text: data.error ?? "Failed to extract knowledge.",
        });
        setExtracting(false);
        return;
      }

      setPreview({
        products: data.extracted.products.map((p) => ({ ...p, selected: true })),
        policies: data.extracted.policies.map((p) => ({ ...p, selected: true })),
        faqs: data.extracted.faqs.map((f) => ({ ...f, selected: true })),
      });
      setExtracting(false);
    } catch {
      setFeedback({
        type: "error",
        text: "Network error while extracting knowledge.",
      });
      setExtracting(false);
    }
  }

  async function handleCommit() {
    if (!preview) return;
    setFeedback(null);
    setCommitting(true);

    const payload: ExtractedKnowledge = {
      products: preview.products
        .filter((p) => p.selected)
        .map(({ selected: _selected, ...rest }) => {
          void _selected;
          return rest;
        }),
      policies: preview.policies
        .filter((p) => p.selected)
        .map(({ selected: _selected, ...rest }) => {
          void _selected;
          return rest;
        }),
      faqs: preview.faqs
        .filter((f) => f.selected)
        .map(({ selected: _selected, ...rest }) => {
          void _selected;
          return rest;
        }),
    };

    try {
      const response = await fetch("/api/knowledge/import/commit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await response.json()) as CommitApiResponse;
      if (!response.ok || !data.result) {
        setFeedback({
          type: "error",
          text: data.error ?? "Failed to import selected items.",
        });
        setCommitting(false);
        return;
      }

      setFeedback({
        type: "success",
        text: `Imported ${data.result.productsImported} products, ${data.result.policiesImported} policies, and ${data.result.faqChunksImported} FAQ chunks.`,
      });
      setPreview(null);
      setRawText("");
      setCommitting(false);
      router.refresh();
    } catch {
      setFeedback({
        type: "error",
        text: "Network error while importing knowledge.",
      });
      setCommitting(false);
    }
  }

  return (
    <section className="space-y-4 rounded-2xl border border-[#DCE5DD] bg-white p-6 shadow-sm">
      <div className="border-b border-[#DCE5DD] pb-4">
        <h2 className="text-lg font-semibold text-[#17221B]">
          Quick Import with AI
        </h2>
        <p className="mt-1 text-sm text-[#5A6B60]">
          Paste your Instagram bio, WhatsApp catalog, menu, or website copy to
          extract products, policies, and FAQs for review.
        </p>
      </div>

      <div className="space-y-2">
        <label
          htmlFor="quick-import-text"
          className="block text-sm font-medium text-[#17221B]"
        >
          Raw Business Text
        </label>
        <textarea
          id="quick-import-text"
          rows={5}
          value={rawText}
          onChange={(e) => setRawText(e.target.value)}
          placeholder="Grandma's Mango Pickle - ₹299 (250g, 500g). Raw mango, cold-pressed mustard oil. Free shipping above ₹499, ₹60 below. FAQ: Unopened jars last 6 months."
          className="w-full rounded-xl border border-[#DCE5DD] bg-[#F9FBF9] px-3 py-2 text-sm text-[#17221B] placeholder:text-[#7A8C80] focus:border-[#16794C] focus:ring-2 focus:ring-[#16794C]/15 focus:outline-none"
        />
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          disabled={extracting || rawText.trim().length < 10}
          onClick={() => void handleExtract()}
          className="rounded-xl bg-[#16794C] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#12623D] disabled:opacity-50"
        >
          {extracting ? "Extracting..." : "Extract with AI"}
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

      {preview && (
        <div className="space-y-5 border-t border-[#DCE5DD] pt-5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#17221B]">
              Review Extracted Items
            </h3>
            <button
              type="button"
              onClick={() => setPreview(null)}
              className="text-xs font-medium text-[#5A6B60] hover:text-[#17221B]"
            >
              Discard Preview
            </button>
          </div>

          {preview.products.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#5A6B60]">
                Products ({preview.products.length})
              </p>
              {preview.products.map((product, index) => (
                <div
                  key={`preview-prod-${index}`}
                  className="flex flex-col gap-2 rounded-xl border border-[#DCE5DD] bg-[#F9FBF9] p-3 sm:flex-row sm:items-center"
                >
                  <input
                    type="checkbox"
                    checked={product.selected}
                    onChange={(e) =>
                      setPreview((prev) =>
                        prev
                          ? {
                              ...prev,
                              products: prev.products.map((item, idx) =>
                                idx === index
                                  ? { ...item, selected: e.target.checked }
                                  : item
                              ),
                            }
                          : null
                      )
                    }
                    className="h-4 w-4 accent-[#16794C]"
                  />
                  <input
                    type="text"
                    value={product.name}
                    onChange={(e) =>
                      setPreview((prev) =>
                        prev
                          ? {
                              ...prev,
                              products: prev.products.map((item, idx) =>
                                idx === index
                                  ? { ...item, name: e.target.value }
                                  : item
                              ),
                            }
                          : null
                      )
                    }
                    className="flex-1 rounded-lg border border-[#DCE5DD] bg-white px-2.5 py-1 text-sm text-[#17221B] focus:border-[#16794C] focus:outline-none"
                  />
                  <span className="font-mono text-xs text-[#5A6B60]">
                    {product.currency} {(product.priceCents / 100).toFixed(2)}
                  </span>
                </div>
              ))}
            </div>
          )}

          {preview.policies.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#5A6B60]">
                Policies ({preview.policies.length})
              </p>
              {preview.policies.map((policy, index) => (
                <div
                  key={`preview-pol-${index}`}
                  className="flex items-start gap-2 rounded-xl border border-[#DCE5DD] bg-[#F9FBF9] p-3"
                >
                  <input
                    type="checkbox"
                    checked={policy.selected}
                    onChange={(e) =>
                      setPreview((prev) =>
                        prev
                          ? {
                              ...prev,
                              policies: prev.policies.map((item, idx) =>
                                idx === index
                                  ? { ...item, selected: e.target.checked }
                                  : item
                              ),
                            }
                          : null
                      )
                    }
                    className="mt-1 h-4 w-4 accent-[#16794C]"
                  />
                  <div className="flex-1 space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="rounded-md border border-[#DCE5DD] bg-[#F1F5F2] px-2 py-0.5 text-xs font-medium uppercase text-[#5A6B60]">
                        {policy.type}
                      </span>
                      <input
                        type="text"
                        value={policy.title}
                        onChange={(e) =>
                          setPreview((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  policies: prev.policies.map((item, idx) =>
                                    idx === index
                                      ? { ...item, title: e.target.value }
                                      : item
                                  ),
                                }
                              : null
                          )
                        }
                        className="flex-1 rounded-lg border border-[#DCE5DD] bg-white px-2.5 py-1 text-sm text-[#17221B] focus:border-[#16794C] focus:outline-none"
                      />
                    </div>
                    <textarea
                      rows={2}
                      value={policy.content}
                      onChange={(e) =>
                        setPreview((prev) =>
                          prev
                            ? {
                                ...prev,
                                policies: prev.policies.map((item, idx) =>
                                  idx === index
                                    ? { ...item, content: e.target.value }
                                    : item
                                ),
                              }
                            : null
                        )
                      }
                      className="w-full rounded-lg border border-[#DCE5DD] bg-white px-2.5 py-1 text-xs text-[#17221B] focus:border-[#16794C] focus:outline-none"
                    />
                  </div>
                </div>
              ))}
            </div>
          )}

          {preview.faqs.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#5A6B60]">
                FAQs ({preview.faqs.length})
              </p>
              {preview.faqs.map((faq, index) => (
                <div
                  key={`preview-faq-${index}`}
                  className="flex items-start gap-2 rounded-xl border border-[#DCE5DD] bg-[#F9FBF9] p-3"
                >
                  <input
                    type="checkbox"
                    checked={faq.selected}
                    onChange={(e) =>
                      setPreview((prev) =>
                        prev
                          ? {
                              ...prev,
                              faqs: prev.faqs.map((item, idx) =>
                                idx === index
                                  ? { ...item, selected: e.target.checked }
                                  : item
                              ),
                            }
                          : null
                      )
                    }
                    className="mt-1 h-4 w-4 accent-[#16794C]"
                  />
                  <div className="flex-1 space-y-1">
                    <input
                      type="text"
                      value={faq.title}
                      onChange={(e) =>
                        setPreview((prev) =>
                          prev
                            ? {
                                ...prev,
                                faqs: prev.faqs.map((item, idx) =>
                                  idx === index
                                    ? { ...item, title: e.target.value }
                                    : item
                                ),
                              }
                            : null
                        )
                      }
                      className="w-full rounded-lg border border-[#DCE5DD] bg-white px-2.5 py-1 text-sm text-[#17221B] focus:border-[#16794C] focus:outline-none"
                    />
                    <textarea
                      rows={2}
                      value={faq.content}
                      onChange={(e) =>
                        setPreview((prev) =>
                          prev
                            ? {
                                ...prev,
                                faqs: prev.faqs.map((item, idx) =>
                                  idx === index
                                    ? { ...item, content: e.target.value }
                                    : item
                                ),
                              }
                            : null
                        )
                      }
                      className="w-full rounded-lg border border-[#DCE5DD] bg-white px-2.5 py-1 text-xs text-[#17221B] focus:border-[#16794C] focus:outline-none"
                    />
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="button"
              disabled={committing}
              onClick={() => void handleCommit()}
              className="rounded-xl bg-[#16794C] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#12623D] disabled:opacity-50"
            >
              {committing ? "Importing..." : "Import Selected"}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
