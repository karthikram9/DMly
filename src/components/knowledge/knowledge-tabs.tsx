"use client";

import { useState } from "react";
import type { ReadinessReport } from "@/modules/knowledge/readiness";
import {
  BusinessProfileForm,
  type BusinessProfileFormData,
} from "./business-profile-form";
import { FaqsManager, type KnowledgeChunkItem } from "./faqs-manager";
import { PoliciesManager, type PolicyItem } from "./policies-manager";
import { ProductsManager, type ProductItem } from "./products-manager";
import { QuickImportPanel } from "./quick-import-panel";
import { ReadinessBanner } from "./readiness-banner";

type KnowledgeTabId = "brand" | "products" | "policies" | "faqs";

const TABS: { id: KnowledgeTabId; label: string }[] = [
  { id: "brand", label: "Brand & Agent" },
  { id: "products", label: "Products" },
  { id: "policies", label: "Policies & Promos" },
  { id: "faqs", label: "FAQs & Quick Import" },
];

interface KnowledgeTabsProps {
  business: BusinessProfileFormData;
  initialProducts: ProductItem[];
  initialPolicies: PolicyItem[];
  initialChunks: KnowledgeChunkItem[];
  readiness: ReadinessReport;
}

export function KnowledgeTabs({
  business,
  initialProducts,
  initialPolicies,
  initialChunks,
  readiness,
}: KnowledgeTabsProps) {
  const [activeTab, setActiveTab] = useState<KnowledgeTabId>("brand");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-[28px] font-semibold leading-[34px] tracking-[-0.25px] text-[#202923] md:text-[36px] md:leading-[42px] md:tracking-[-0.5px]">
          Knowledge base
        </h1>
        <p className="mt-1 text-[14px] leading-[20px] text-[#566158]">
          Train your AI Agent with your brand identity, catalog, policies, and
          FAQs.
        </p>
      </div>

      <ReadinessBanner readiness={readiness} />

      <div
        role="tablist"
        aria-label="Knowledge and setup sections"
        className="flex flex-wrap gap-2 border-b border-[#D3DDD5] pb-3"
      >
        {TABS.map((tab) => {
          const isActive = tab.id === activeTab;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id)}
              className={`rounded-[10px] px-3.5 py-2 text-[14px] font-medium transition-colors duration-100 ease-out ${
                isActive
                  ? "bg-[#16794C] text-white"
                  : "text-[#566158] hover:bg-[#EEF2EB] hover:text-[#202923]"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {activeTab === "brand" && (
        <BusinessProfileForm initialBusiness={business} />
      )}

      {activeTab === "products" && (
        <ProductsManager initialProducts={initialProducts} />
      )}

      {activeTab === "policies" && (
        <PoliciesManager initialPolicies={initialPolicies} />
      )}

      {activeTab === "faqs" && (
        <div className="space-y-6">
          <QuickImportPanel />
          <FaqsManager initialChunks={initialChunks} />
        </div>
      )}
    </div>
  );
}
