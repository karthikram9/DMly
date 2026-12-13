"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import type { ProductVariantInput } from "@/modules/knowledge/product.schema";

export interface ProductItem {
  id: string;
  name: string;
  description: string | null;
  priceCents: number;
  currency: string;
  variants: ProductVariantInput[] | null;
  ingredientsOrSpecs: string | null;
  checkoutUrl: string | null;
  inStock: boolean;
}

interface ProductsManagerProps {
  initialProducts: ProductItem[];
}

interface ProductApiResponse {
  product?: ProductItem;
  error?: string;
}

function formatPrice(priceCents: number, currency: string): string {
  const amount = priceCents / 100;
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency,
      maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

function formatVariantLabel(variant: ProductVariantInput): string {
  if (typeof variant === "string") {
    return variant;
  }
  return variant.priceCents !== undefined
    ? `${variant.label} (${(variant.priceCents / 100).toFixed(2)})`
    : variant.label;
}

function variantsToInput(variants: ProductVariantInput[] | null): string {
  if (!variants || variants.length === 0) {
    return "";
  }
  return variants
    .map((variant) => (typeof variant === "string" ? variant : variant.label))
    .join(", ");
}

export function ProductsManager({ initialProducts }: ProductsManagerProps) {
  const router = useRouter();
  const [products, setProducts] = useState<ProductItem[]>(initialProducts);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [priceInput, setPriceInput] = useState("");
  const [currency, setCurrency] = useState("INR");
  const [variantsInput, setVariantsInput] = useState("");
  const [ingredientsOrSpecs, setIngredientsOrSpecs] = useState("");
  const [checkoutUrl, setCheckoutUrl] = useState("");
  const [description, setDescription] = useState("");
  const [inStock, setInStock] = useState(true);

  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  function resetForm() {
    setEditingId(null);
    setName("");
    setPriceInput("");
    setCurrency("INR");
    setVariantsInput("");
    setIngredientsOrSpecs("");
    setCheckoutUrl("");
    setDescription("");
    setInStock(true);
  }

  function startEditing(product: ProductItem) {
    setEditingId(product.id);
    setName(product.name);
    setPriceInput((product.priceCents / 100).toString());
    setCurrency(product.currency);
    setVariantsInput(variantsToInput(product.variants));
    setIngredientsOrSpecs(product.ingredientsOrSpecs ?? "");
    setCheckoutUrl(product.checkoutUrl ?? "");
    setDescription(product.description ?? "");
    setInStock(product.inStock);
    setFeedback(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback(null);

    const numericPrice = Number(priceInput);
    if (!Number.isFinite(numericPrice) || numericPrice < 0) {
      setFeedback({
        type: "error",
        text: "Please enter a valid non-negative price.",
      });
      return;
    }

    const priceCents = Math.round(numericPrice * 100);
    const variants = variantsInput
      .split(",")
      .map((item) => item.trim())
      .filter((item) => item.length > 0);

    setSubmitting(true);

    try {
      const endpoint = editingId
        ? `/api/products/${editingId}`
        : "/api/products";
      const method = editingId ? "PATCH" : "POST";

      const response = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          description: description || null,
          priceCents,
          currency: currency || "INR",
          variants,
          ingredientsOrSpecs: ingredientsOrSpecs || null,
          checkoutUrl: checkoutUrl || null,
          inStock,
        }),
      });

      const data = (await response.json()) as ProductApiResponse;
      if (!response.ok || !data.product) {
        setFeedback({
          type: "error",
          text: data.error ?? "Failed to save product.",
        });
        setSubmitting(false);
        return;
      }

      const savedProduct = data.product;
      if (editingId) {
        setProducts((prev) =>
          prev.map((item) => (item.id === editingId ? savedProduct : item))
        );
        setFeedback({ type: "success", text: `Updated "${savedProduct.name}".` });
      } else {
        setProducts((prev) => [savedProduct, ...prev]);
        setFeedback({ type: "success", text: `Added "${savedProduct.name}".` });
      }

      resetForm();
      setSubmitting(false);
      router.refresh();
    } catch {
      setFeedback({
        type: "error",
        text: "Network error while saving product.",
      });
      setSubmitting(false);
    }
  }

  async function handleToggleStock(product: ProductItem) {
    setBusyId(product.id);
    setFeedback(null);

    try {
      const response = await fetch(`/api/products/${product.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ inStock: !product.inStock }),
      });

      const data = (await response.json()) as ProductApiResponse;
      if (!response.ok || !data.product) {
        setFeedback({
          type: "error",
          text: data.error ?? "Failed to update stock status.",
        });
        setBusyId(null);
        return;
      }

      const updated = data.product;
      setProducts((prev) =>
        prev.map((item) => (item.id === product.id ? updated : item))
      );
      setBusyId(null);
      router.refresh();
    } catch {
      setFeedback({
        type: "error",
        text: "Network error while updating stock status.",
      });
      setBusyId(null);
    }
  }

  async function handleDelete(product: ProductItem) {
    setBusyId(product.id);
    setFeedback(null);

    try {
      const response = await fetch(`/api/products/${product.id}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        const data = (await response.json()) as ProductApiResponse;
        setFeedback({
          type: "error",
          text: data.error ?? "Failed to delete product.",
        });
        setBusyId(null);
        return;
      }

      setProducts((prev) => prev.filter((item) => item.id !== product.id));
      if (editingId === product.id) {
        resetForm();
      }
      setFeedback({ type: "success", text: `Deleted "${product.name}".` });
      setBusyId(null);
      router.refresh();
    } catch {
      setFeedback({
        type: "error",
        text: "Network error while deleting product.",
      });
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="space-y-5 rounded-xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
      >
        <div className="flex items-center justify-between border-b border-zinc-100 pb-4 dark:border-zinc-800">
          <div>
            <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">
              {editingId ? "Edit Product" : "Add Product"}
            </h2>
            <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
              Structured catalog used by the AI agent for accurate pricing,
              stock, and checkout links.
            </p>
          </div>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              Cancel Edit
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="space-y-1.5 sm:col-span-1">
            <label
              htmlFor="product-name"
              className="block text-sm font-medium text-zinc-700 dark:text-zinc-300"
            >
              Product Name
            </label>
            <input
              id="product-name"
              type="text"
              required
              maxLength={120}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Grandma's Mango Pickle"
              className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-zinc-400"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="product-price"
              className="block text-sm font-medium text-zinc-700 dark:text-zinc-300"
            >
              Price
            </label>
            <input
              id="product-price"
              type="number"
              required
              min="0"
              step="0.01"
              value={priceInput}
              onChange={(e) => setPriceInput(e.target.value)}
              placeholder="299"
              className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-zinc-400"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="product-currency"
              className="block text-sm font-medium text-zinc-700 dark:text-zinc-300"
            >
              Currency
            </label>
            <input
              id="product-currency"
              type="text"
              required
              maxLength={10}
              value={currency}
              onChange={(e) => setCurrency(e.target.value.toUpperCase())}
              placeholder="INR"
              className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm uppercase text-zinc-900 outline-none focus:border-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-zinc-400"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor="product-variants"
              className="block text-sm font-medium text-zinc-700 dark:text-zinc-300"
            >
              Variants (comma-separated)
            </label>
            <input
              id="product-variants"
              type="text"
              value={variantsInput}
              onChange={(e) => setVariantsInput(e.target.value)}
              placeholder="250g, 500g, 1kg"
              className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-zinc-400"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="product-checkout-url"
              className="block text-sm font-medium text-zinc-700 dark:text-zinc-300"
            >
              Checkout URL
            </label>
            <input
              id="product-checkout-url"
              type="url"
              value={checkoutUrl}
              onChange={(e) => setCheckoutUrl(e.target.value)}
              placeholder="https://yourbrand.com/products/mango-pickle"
              className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-zinc-400"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="product-ingredients"
            className="block text-sm font-medium text-zinc-700 dark:text-zinc-300"
          >
            Ingredients / Specs
          </label>
          <input
            id="product-ingredients"
            type="text"
            maxLength={1000}
            value={ingredientsOrSpecs}
            onChange={(e) => setIngredientsOrSpecs(e.target.value)}
            placeholder="Raw mango, cold-pressed mustard oil, fenugreek, no preservatives"
            className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-zinc-400"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="product-description"
            className="block text-sm font-medium text-zinc-700 dark:text-zinc-300"
          >
            Description
          </label>
          <textarea
            id="product-description"
            rows={2}
            maxLength={1000}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Sun-cured traditional mango pickle in small batches."
            className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-zinc-400"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <label className="flex cursor-pointer items-center gap-2.5">
            <input
              type="checkbox"
              checked={inStock}
              onChange={(e) => setInStock(e.target.checked)}
              className="h-4 w-4 rounded border-zinc-300 accent-zinc-900 dark:accent-zinc-100"
            />
            <span className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
              In Stock
            </span>
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-zinc-900 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-zinc-800 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            {submitting
              ? "Saving..."
              : editingId
                ? "Update Product"
                : "Add Product"}
          </button>
        </div>

        {feedback && (
          <div
            role="status"
            className={`rounded-lg px-4 py-3 text-sm ${
              feedback.type === "success"
                ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"
                : "bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300"
            }`}
          >
            {feedback.text}
          </div>
        )}
      </form>

      <section className="space-y-3">
        <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
          Catalog ({products.length})
        </h3>

        {products.length === 0 ? (
          <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-8 text-center text-sm text-zinc-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400">
            No products added yet. Add your first product above.
          </div>
        ) : (
          <div className="space-y-3">
            {products.map((product) => {
              const isBusy = busyId === product.id;
              return (
                <article
                  key={product.id}
                  className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h4 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
                          {product.name}
                        </h4>
                        <span className="rounded-md bg-zinc-100 px-2 py-0.5 font-mono text-xs font-medium text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200">
                          {formatPrice(product.priceCents, product.currency)}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            product.inStock
                              ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                              : "bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
                          }`}
                        >
                          {product.inStock ? "In Stock" : "Out of Stock"}
                        </span>
                      </div>

                      {product.description && (
                        <p className="text-sm text-zinc-600 dark:text-zinc-400">
                          {product.description}
                        </p>
                      )}

                      {product.ingredientsOrSpecs && (
                        <p className="text-xs text-zinc-500 dark:text-zinc-400">
                          <span className="font-medium text-zinc-700 dark:text-zinc-300">
                            Specs:
                          </span>{" "}
                          {product.ingredientsOrSpecs}
                        </p>
                      )}

                      {product.variants && product.variants.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {product.variants.map((variant, index) => (
                            <span
                              key={`${product.id}-variant-${index}`}
                              className="rounded-md border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-xs text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
                            >
                              {formatVariantLabel(variant)}
                            </span>
                          ))}
                        </div>
                      )}

                      {product.checkoutUrl && (
                        <p className="pt-1 text-xs">
                          <a
                            href={product.checkoutUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="text-zinc-700 underline underline-offset-2 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-zinc-100"
                          >
                            {product.checkoutUrl}
                          </a>
                        </p>
                      )}
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleToggleStock(product)}
                        className="rounded-lg border border-zinc-300 px-2.5 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                      >
                        {product.inStock ? "Mark Out of Stock" : "Mark In Stock"}
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => startEditing(product)}
                        className="rounded-lg border border-zinc-300 px-2.5 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleDelete(product)}
                        className="rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-medium text-rose-700 transition-colors hover:bg-rose-50 disabled:opacity-50 dark:border-rose-900 dark:text-rose-300 dark:hover:bg-rose-950/40"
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
