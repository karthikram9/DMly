import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  businesses,
  conversations,
  escalations,
  knowledgeChunks,
  messages,
  policies,
  products,
} from "@/lib/db/schema";
import { withTenant } from "@/lib/db/tenant";
import { generateEmbedding } from "@/modules/knowledge/embeddings";

export interface DemoSeedResult {
  productsSeeded: number;
  policiesSeeded: number;
  faqsSeeded: number;
  conversationsSeeded: number;
}

const DEMO_PRODUCTS = [
  {
    name: "Grandma's Mango Pickle",
    description:
      "Sun-cured heirloom raw mango pickle crafted in small batches.",
    priceCents: 29900,
    currency: "INR",
    variants: ["250g", "500g", "1kg"],
    ingredientsOrSpecs:
      "Raw mango, cold-pressed mustard oil, fenugreek, turmeric, rock salt, no preservatives",
    checkoutUrl: "https://grandmaspickles.example.com/products/mango-pickle",
    inStock: true,
  },
  {
    name: "Roasted Garlic & Chili Pickle",
    description: "Bold, smoky roasted garlic cloves in spicy chili oil.",
    priceCents: 34900,
    currency: "INR",
    variants: ["250g", "500g"],
    ingredientsOrSpecs:
      "Whole garlic, Guntur chili, cold-pressed sesame oil, mustard seeds",
    checkoutUrl: "https://grandmaspickles.example.com/products/garlic-pickle",
    inStock: true,
  },
  {
    name: "Sweet & Tangy Lemon Pickle",
    description: "Zero-oil aged Kagzi lime pickle sweetened with organic jaggery.",
    priceCents: 27900,
    currency: "INR",
    variants: ["250g", "500g"],
    ingredientsOrSpecs:
      "Kagzi lime, organic jaggery, black salt, roasted cumin, zero oil",
    checkoutUrl: "https://grandmaspickles.example.com/products/lemon-pickle",
    inStock: true,
  },
  {
    name: "Tasting Trio Gift Box",
    description: "Curated 3-jar sampler featuring Mango, Garlic, and Lemon pickles.",
    priceCents: 79900,
    currency: "INR",
    variants: ["3 x 200g Gift Box"],
    ingredientsOrSpecs:
      "Includes Mango, Roasted Garlic, and Sweet Lemon pickles in glass jars",
    checkoutUrl: "https://grandmaspickles.example.com/products/tasting-trio",
    inStock: true,
  },
];

const DEMO_POLICIES = [
  {
    type: "shipping" as const,
    title: "Pan-India Shipping",
    content:
      "Free shipping on orders above ₹499; ₹60 flat rate below. Dispatched within 24 hours and delivered in 3–5 business days.",
  },
  {
    type: "refund" as const,
    title: "7-Day Jar Replacement",
    content:
      "If a glass jar arrives damaged or leaking, share an unboxing photo within 7 days for a free replacement or full refund.",
  },
  {
    type: "promo" as const,
    title: "FESTIVE10 Promo",
    content:
      "Use code FESTIVE10 at checkout for 10% off orders above ₹799.",
  },
];

const DEMO_FAQS = [
  {
    title: "How long do the pickles stay fresh?",
    content:
      "Unopened jars stay fresh for 6 months at room temperature. Once opened, always use a clean dry spoon and consume within 3 months.",
  },
  {
    title: "Are your pickles vegan and preservative-free?",
    content:
      "Yes, all our pickles are 100% vegan, sun-cured in small batches, and contain zero artificial preservatives or vinegar.",
  },
  {
    title: "Do you offer Cash on Delivery (COD)?",
    content:
      "Yes, COD is available across India for orders up to ₹2,500 with a ₹30 COD handling fee.",
  },
];

export async function seedDemoData(
  businessId: string
): Promise<DemoSeedResult> {
  const [business] = await db
    .select({
      brandDescription: businesses.brandDescription,
      primaryCtaUrl: businesses.primaryCtaUrl,
      escalationContact: businesses.escalationContact,
    })
    .from(businesses)
    .where(eq(businesses.id, businessId))
    .limit(1);

  if (business && !business.brandDescription) {
    await db
      .update(businesses)
      .set({
        brandDescription:
          "Grandma's Artisan Pickles — Homemade small-batch Indian pickles crafted with cold-pressed oils and zero preservatives.",
        toneOfVoice: "friendly",
        primaryCtaUrl:
          business.primaryCtaUrl ??
          "https://grandmaspickles.example.com/shop",
        escalationContact:
          business.escalationContact ?? "WhatsApp +91 98765 43210",
        updatedAt: new Date(),
      })
      .where(eq(businesses.id, businessId));
  }

  // Pre-compute FAQ embeddings outside the DB transaction if needed
  const existingChunksCount = await withTenant(businessId, async (tx) => {
    const rows = await tx
      .select({ id: knowledgeChunks.id })
      .from(knowledgeChunks)
      .where(eq(knowledgeChunks.businessId, businessId))
      .limit(1);
    return rows.length;
  });

  const preparedFaqs: { title: string; content: string; embedding: number[] }[] =
    [];
  if (existingChunksCount === 0) {
    for (const faq of DEMO_FAQS) {
      let embedding: number[];
      try {
        embedding = await generateEmbedding(`${faq.title}\n\n${faq.content}`);
      } catch {
        // Fallback unit vector when LLM_API_KEY is not yet configured so demo seeding always succeeds.
        embedding = Array.from({ length: 768 }, (_, i) => (i === 0 ? 1 : 0));
      }
      preparedFaqs.push({
        title: faq.title,
        content: faq.content,
        embedding,
      });
    }
  }

  return withTenant(businessId, async (tx) => {
    let productsSeeded = 0;
    let policiesSeeded = 0;
    let faqsSeeded = 0;
    let conversationsSeeded = 0;

    const existingProducts = await tx
      .select({ id: products.id })
      .from(products)
      .where(eq(products.businessId, businessId))
      .limit(1);

    if (existingProducts.length === 0) {
      await tx.insert(products).values(
        DEMO_PRODUCTS.map((product) => ({
          businessId,
          ...product,
        }))
      );
      productsSeeded = DEMO_PRODUCTS.length;
    }

    const existingPolicies = await tx
      .select({ id: policies.id })
      .from(policies)
      .where(eq(policies.businessId, businessId))
      .limit(1);

    if (existingPolicies.length === 0) {
      await tx.insert(policies).values(
        DEMO_POLICIES.map((policy) => ({
          businessId,
          type: policy.type,
          title: policy.title,
          content: policy.content,
          isActive: true,
        }))
      );
      policiesSeeded = DEMO_POLICIES.length;
    }

    if (preparedFaqs.length > 0) {
      await tx.insert(knowledgeChunks).values(
        preparedFaqs.map((faq) => ({
          businessId,
          sourceType: "faq" as const,
          title: faq.title,
          content: faq.content,
          embedding: faq.embedding,
        }))
      );
      faqsSeeded = preparedFaqs.length;
    }

    const existingConversations = await tx
      .select({ id: conversations.id })
      .from(conversations)
      .where(eq(conversations.businessId, businessId))
      .limit(1);

    if (existingConversations.length === 0) {
      const [demoConv] = await tx
        .insert(conversations)
        .values({
          businessId,
          igThreadId: `dm_demo_${businessId}_aarav`,
          customerIgId: "sim_demo_aarav",
          customerUsername: "aarav_foodie",
          status: "human_paused",
          lastCustomerMessageAt: new Date(),
        })
        .returning();

      await tx.insert(messages).values([
        {
          conversationId: demoConv.id,
          businessId,
          sender: "customer",
          content:
            "Hi! Can you do 50 custom-labeled jars of Mango Pickle for a wedding next week?",
        },
        {
          conversationId: demoConv.id,
          businessId,
          sender: "ai",
          content:
            "Great question! Let me check with the team and get back to you shortly.",
          confidenceScore: 0.42,
          trace: {
            usedSources: ["product:Grandma's Mango Pickle"],
            shouldEscalate: true,
            escalationReason: "Custom bulk wedding order inquiry",
          },
        },
      ]);

      await tx.insert(escalations).values({
        businessId,
        conversationId: demoConv.id,
        reason: "Custom bulk wedding order inquiry",
        status: "open",
      });

      conversationsSeeded = 1;
    }

    return {
      productsSeeded,
      policiesSeeded,
      faqsSeeded,
      conversationsSeeded,
    };
  });
}
