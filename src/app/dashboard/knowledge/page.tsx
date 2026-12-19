import { redirect } from "next/navigation";
import { Suspense } from "react";
import { KnowledgeTabs } from "@/components/knowledge/knowledge-tabs";
import { getSession } from "@/modules/auth/session";
import { getBusinessProfile } from "@/modules/knowledge/business-profile";
import { listKnowledgeChunks } from "@/modules/knowledge/knowledge";
import { listPolicies } from "@/modules/knowledge/policy";
import { listProducts } from "@/modules/knowledge/product";
import { getKnowledgeReadiness } from "@/modules/knowledge/readiness";

async function KnowledgeContent() {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }

  const [business, productList, policyList, chunkList, readiness] =
    await Promise.all([
      getBusinessProfile(session.businessId),
      listProducts(session.businessId),
      listPolicies(session.businessId),
      listKnowledgeChunks(session.businessId),
      getKnowledgeReadiness(session.businessId),
    ]);

  if (!business) {
    redirect("/login");
  }

  return (
    <KnowledgeTabs
      business={{
        name: business.name,
        brandDescription: business.brandDescription,
        location: business.location,
        toneOfVoice: business.toneOfVoice,
        primaryCtaUrl: business.primaryCtaUrl,
        escalationContact: business.escalationContact,
        aiEnabled: business.aiEnabled,
      }}
      initialProducts={productList.map((product) => ({
        id: product.id,
        name: product.name,
        description: product.description,
        priceCents: product.priceCents,
        currency: product.currency,
        variants: product.variants,
        ingredientsOrSpecs: product.ingredientsOrSpecs,
        checkoutUrl: product.checkoutUrl,
        inStock: product.inStock,
      }))}
      initialPolicies={policyList.map((policy) => ({
        id: policy.id,
        type: policy.type,
        title: policy.title,
        content: policy.content,
        isActive: policy.isActive,
      }))}
      initialChunks={chunkList.map((chunk) => ({
        id: chunk.id,
        sourceType: chunk.sourceType,
        title: chunk.title,
        content: chunk.content,
        updatedAt: chunk.updatedAt.toISOString(),
      }))}
      readiness={readiness}
    />
  );
}

export default function KnowledgePage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-xl border border-zinc-200 bg-white p-6 text-sm text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
          Loading knowledge &amp; setup...
        </div>
      }
    >
      <KnowledgeContent />
    </Suspense>
  );
}
