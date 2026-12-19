export interface CommentFilterResult {
  trigger: boolean;
  reason: string;
}

const INQUIRY_KEYWORDS = [
  "price",
  "cost",
  "how much",
  "link",
  "order",
  "buy",
  "available",
  "availability",
  "shipping",
  "ship",
  "deliver",
  "delivery",
  "ingredients",
  "specs",
  "dm",
  "details",
  "detail",
  "info",
  "rate",
  "stock",
  "shop",
  "website",
  "checkout",
  "pack",
  "size",
  "weight",
  // Location / store
  "address",
  "location",
  "where",
  "store",
  "pickup",
  "branch",
  "city",
  "area",
  "near",
  // Contact / hours
  "contact",
  "whatsapp",
  "phone",
  "number",
  "call",
  "email",
  "timing",
  "timings",
  "hours",
  "open",
  // Product / offers / IG shorthand
  "pp",
  "mrp",
  "menu",
  "catalog",
  "catalogue",
  "offer",
  "discount",
  "promo",
  "coupon",
  "code",
  "vegan",
  "veg",
  "eggless",
  "gluten",
  "spicy",
  "sweet",
  "fresh",
  "expiry",
  "shelf",
  "refund",
  "return",
  "cod",
  "book",
  "booking",
  "combo",
  "bulk",
  "wholesale",
] as const;

const CURRENCY_OR_SYMBOL_REGEX = /[₹$€£]/;

/**
 * Determines whether a public Instagram comment expresses buying or product
 * inquiry intent worthy of a Comment-to-DM reply, while ignoring empty,
 * emoji-only, or generic compliment comments.
 */
export function shouldTriggerCommentDM(text: string): CommentFilterResult {
  const trimmed = text.trim();
  if (!trimmed) {
    return { trigger: false, reason: "empty_comment" };
  }

  // Strip emojis, punctuation, and whitespace to check if any alphanumeric text exists.
  const alphanumericOnly = trimmed.replace(/[^\p{L}\p{N}]/gu, "");
  if (alphanumericOnly.length === 0) {
    return { trigger: false, reason: "emoji_or_punctuation_only" };
  }

  if (trimmed.includes("?")) {
    return { trigger: true, reason: "contains_question_mark" };
  }

  if (CURRENCY_OR_SYMBOL_REGEX.test(trimmed)) {
    return { trigger: true, reason: "contains_currency_symbol" };
  }

  const lower = trimmed.toLowerCase();
  for (const keyword of INQUIRY_KEYWORDS) {
    const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const pattern = new RegExp(`\\b${escaped}\\b`, "i");
    if (pattern.test(lower)) {
      return { trigger: true, reason: `matched_keyword:${keyword}` };
    }
  }

  return { trigger: false, reason: "no_inquiry_signal" };
}
