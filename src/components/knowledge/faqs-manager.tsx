"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import {
  KNOWLEDGE_SOURCE_TYPES,
  type KnowledgeSourceTypeValue,
} from "@/modules/knowledge/knowledge.schema";

export interface KnowledgeChunkItem {
  id: string;
  sourceType: string;
  title: string;
  content: string;
  updatedAt: string;
}

interface FaqsManagerProps {
  initialChunks: KnowledgeChunkItem[];
}

interface KnowledgeApiResponse {
  chunks?: KnowledgeChunkItem[];
  error?: string;
}

const SOURCE_TYPE_META: Record<
  KnowledgeSourceTypeValue,
  {
    label: string;
    titlePlaceholder: string;
    contentPlaceholder: string;
    badgeClass: string;
  }
> = {
  faq: {
    label: "FAQ",
    titlePlaceholder: "How long do the pickles stay fresh?",
    contentPlaceholder:
      "Unopened jars stay fresh for 6 months at room temperature. Once opened, refrigerate or use a dry spoon and consume within 3 months.",
    badgeClass:
      "border border-[#BFE2CE] bg-[#E8F5EE] text-[#16794C]",
  },
  brand: {
    label: "Brand Info",
    titlePlaceholder: "Our Story & Sourcing",
    contentPlaceholder:
      "Every batch is sun-cured on our terrace in small quantities using heirloom raw mangoes and cold-pressed mustard oil.",
    badgeClass:
      "border border-[#DCE5DD] bg-[#F1F5F2] text-[#5A6B60]",
  },
};

function normalizeSourceType(value: string): KnowledgeSourceTypeValue {
  return (KNOWLEDGE_SOURCE_TYPES as readonly string[]).includes(value)
    ? (value as KnowledgeSourceTypeValue)
    : "faq";
}

export function FaqsManager({ initialChunks }: FaqsManagerProps) {
  const router = useRouter();
  const [chunks, setChunks] = useState<KnowledgeChunkItem[]>(initialChunks);
  const [sourceType, setSourceType] = useState<KnowledgeSourceTypeValue>("faq");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [indexing, setIndexing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback(null);
    setIndexing(true);

    try {
      const response = await fetch("/api/knowledge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceType,
          title,
          content,
        }),
      });

      const data = (await response.json()) as KnowledgeApiResponse;
      if (!response.ok || !data.chunks) {
        setFeedback({
          type: "error",
          text: data.error ?? "Failed to index knowledge.",
        });
        setIndexing(false);
        return;
      }

      const createdChunks = data.chunks;
      setChunks((prev) => [...createdChunks, ...prev]);
      setTitle("");
      setContent("");
      setFeedback({
        type: "success",
        text: `Indexed ${createdChunks.length} knowledge chunk${createdChunks.length === 1 ? "" : "s"}.`,
      });
      setIndexing(false);
      router.refresh();
    } catch {
      setFeedback({
        type: "error",
        text: "Network error while indexing knowledge.",
      });
      setIndexing(false);
    }
  }

  async function handleDelete(chunk: KnowledgeChunkItem) {
    setBusyId(chunk.id);
    setFeedback(null);

    try {
      const response = await fetch(`/api/knowledge/${chunk.id}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        const data = (await response.json()) as KnowledgeApiResponse;
        setFeedback({
          type: "error",
          text: data.error ?? "Failed to delete knowledge chunk.",
        });
        setBusyId(null);
        return;
      }

      setChunks((prev) => prev.filter((item) => item.id !== chunk.id));
      setFeedback({ type: "success", text: `Deleted "${chunk.title}".` });
      setBusyId(null);
      router.refresh();
    } catch {
      setFeedback({
        type: "error",
        text: "Network error while deleting knowledge chunk.",
      });
      setBusyId(null);
    }
  }

  const currentMeta = SOURCE_TYPE_META[sourceType];

  return (
    <div className="space-y-6">
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="space-y-5 rounded-2xl border border-[#DCE5DD] bg-white p-6 shadow-sm"
      >
        <div className="border-b border-[#DCE5DD] pb-4">
          <h2 className="text-lg font-semibold text-[#17221B]">
            Add FAQ or Brand Knowledge
          </h2>
          <p className="mt-1 text-sm text-[#5A6B60]">
            Content is automatically chunked and embedded into your tenant
            pgvector index for semantic retrieval.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor="knowledge-source-type"
              className="block text-sm font-medium text-[#17221B]"
            >
              Source Type
            </label>
            <select
              id="knowledge-source-type"
              value={sourceType}
              onChange={(e) =>
                setSourceType(normalizeSourceType(e.target.value))
              }
              className="w-full rounded-xl border border-[#DCE5DD] bg-[#F9FBF9] px-3 py-2 text-sm text-[#17221B] focus:border-[#16794C] focus:ring-2 focus:ring-[#16794C]/15 focus:outline-none"
            >
              {KNOWLEDGE_SOURCE_TYPES.map((item) => (
                <option key={item} value={item}>
                  {SOURCE_TYPE_META[item].label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="knowledge-title"
              className="block text-sm font-medium text-[#17221B]"
            >
              Question / Title
            </label>
            <input
              id="knowledge-title"
              type="text"
              required
              maxLength={160}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={currentMeta.titlePlaceholder}
              className="w-full rounded-xl border border-[#DCE5DD] bg-[#F9FBF9] px-3 py-2 text-sm text-[#17221B] placeholder:text-[#7A8C80] focus:border-[#16794C] focus:ring-2 focus:ring-[#16794C]/15 focus:outline-none"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="knowledge-content"
            className="block text-sm font-medium text-[#17221B]"
          >
            Answer / Knowledge Content
          </label>
          <textarea
            id="knowledge-content"
            rows={4}
            required
            maxLength={4000}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder={currentMeta.contentPlaceholder}
            className="w-full rounded-xl border border-[#DCE5DD] bg-[#F9FBF9] px-3 py-2 text-sm text-[#17221B] placeholder:text-[#7A8C80] focus:border-[#16794C] focus:ring-2 focus:ring-[#16794C]/15 focus:outline-none"
          />
          <p className="text-xs text-[#5A6B60]">
            {content.length}/4000 characters
          </p>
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

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={indexing}
            className="rounded-xl bg-[#16794C] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#12623D] disabled:opacity-50"
          >
            {indexing ? "Indexing..." : "Index Knowledge"}
          </button>
        </div>
      </form>

      <section className="space-y-3">
        <h3 className="text-base font-semibold text-[#17221B]">
          Indexed Knowledge Chunks ({chunks.length})
        </h3>

        {chunks.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#DCE5DD] bg-white p-8 text-center text-sm text-[#5A6B60]">
            No FAQs or brand knowledge indexed yet. Add your first entry above.
          </div>
        ) : (
          <div className="space-y-3">
            {chunks.map((chunk) => {
              const isBusy = busyId === chunk.id;
              const normalized = normalizeSourceType(chunk.sourceType);
              const meta = SOURCE_TYPE_META[normalized];

              return (
                <article
                  key={chunk.id}
                  className="rounded-2xl border border-[#DCE5DD] bg-white p-5 shadow-sm"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${meta.badgeClass}`}
                        >
                          {chunk.sourceType.toUpperCase()}
                        </span>
                        <h4 className="text-base font-semibold text-[#17221B]">
                          {chunk.title}
                        </h4>
                      </div>

                      <p className="text-sm text-[#5A6B60]">
                        {chunk.content}
                      </p>

                      <p className="text-xs text-[#7A8C80]">
                        Updated {new Date(chunk.updatedAt).toLocaleString()}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleDelete(chunk)}
                      className="self-start rounded-xl border border-[#F2C9C5] bg-[#FDF1F0] px-2.5 py-1.5 text-xs font-medium text-[#B42318] transition-colors hover:bg-[#FADBD8] disabled:opacity-50"
                    >
                      Delete
                    </button>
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
