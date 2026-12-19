import { and, desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  businesses,
  conversations,
  escalations,
  messages,
  products,
  type ConversationStatus,
  type EscalationStatus,
  type MessageSender,
} from "@/lib/db/schema";
import { withTenant } from "@/lib/db/tenant";
import {
  getKnowledgeReadiness,
  type ReadinessReport,
} from "@/modules/knowledge/readiness";

export interface RecentEscalationItem {
  id: string;
  conversationId: string;
  customerHandle: string;
  reason: string;
  status: EscalationStatus;
  createdAt: string;
}

export interface LatestThreadPreview {
  conversationId: string;
  customerHandle: string;
  status: ConversationStatus;
  messages: {
    id: string;
    sender: MessageSender;
    content: string;
    createdAt: string;
  }[];
}

export interface DashboardOverviewData {
  business: {
    name: string;
    slug: string;
    brandDescription: string | null;
    location: string | null;
    toneOfVoice: string;
    primaryCtaUrl: string | null;
    escalationContact: string | null;
    aiEnabled: boolean;
  };
  totalConversations: number;
  aiResolutionRate: number;
  openEscalationsCount: number;
  productsCount: number;
  readiness: ReadinessReport;
  recentEscalations: RecentEscalationItem[];
  latestThread: LatestThreadPreview | null;
}

export async function getDashboardOverview(
  businessId: string
): Promise<DashboardOverviewData | null> {
  const [business] = await db
    .select({
      name: businesses.name,
      slug: businesses.slug,
      brandDescription: businesses.brandDescription,
      location: businesses.location,
      toneOfVoice: businesses.toneOfVoice,
      primaryCtaUrl: businesses.primaryCtaUrl,
      escalationContact: businesses.escalationContact,
      aiEnabled: businesses.aiEnabled,
    })
    .from(businesses)
    .where(eq(businesses.id, businessId))
    .limit(1);

  if (!business) {
    return null;
  }

  const [readiness, tenantStats] = await Promise.all([
    getKnowledgeReadiness(businessId),
    withTenant(businessId, async (tx) => {
      const [convRows, escRows, productRows] = await Promise.all([
        tx
          .select({
            id: conversations.id,
            customerIgId: conversations.customerIgId,
            customerUsername: conversations.customerUsername,
            status: conversations.status,
            updatedAt: conversations.updatedAt,
          })
          .from(conversations)
          .where(eq(conversations.businessId, businessId))
          .orderBy(desc(conversations.updatedAt)),
        tx
          .select({
            id: escalations.id,
            conversationId: escalations.conversationId,
            reason: escalations.reason,
            status: escalations.status,
            createdAt: escalations.createdAt,
          })
          .from(escalations)
          .where(eq(escalations.businessId, businessId))
          .orderBy(desc(escalations.createdAt)),
        tx
          .select({ id: products.id })
          .from(products)
          .where(eq(products.businessId, businessId)),
      ]);

      const latestConv = convRows[0] ?? null;
      const latestMsgs = latestConv
        ? await tx
            .select({
              id: messages.id,
              sender: messages.sender,
              content: messages.content,
              createdAt: messages.createdAt,
            })
            .from(messages)
            .where(
              and(
                eq(messages.conversationId, latestConv.id),
                eq(messages.businessId, businessId)
              )
            )
            .orderBy(desc(messages.createdAt))
            .limit(4)
        : [];

      return {
        convRows,
        escRows,
        productsCount: productRows.length,
        latestConv,
        latestMsgs: latestMsgs.reverse(),
      };
    }),
  ]);

  const totalConversations = tenantStats.convRows.length;
  const escalatedConvIds = new Set(
    tenantStats.escRows.map((item) => item.conversationId)
  );
  const aiResolutionRate =
    totalConversations === 0
      ? 100
      : Math.round(
          ((totalConversations - escalatedConvIds.size) / totalConversations) *
            100
        );

  const openEscalationsCount = tenantStats.escRows.filter(
    (item) => item.status === "open"
  ).length;

  const convHandleMap = new Map<string, string>();
  for (const conv of tenantStats.convRows) {
    convHandleMap.set(conv.id, conv.customerUsername ?? conv.customerIgId);
  }

  const recentEscalations: RecentEscalationItem[] = tenantStats.escRows
    .slice(0, 5)
    .map((esc) => ({
      id: esc.id,
      conversationId: esc.conversationId,
      customerHandle: convHandleMap.get(esc.conversationId) ?? "customer",
      reason: esc.reason,
      status: esc.status,
      createdAt: esc.createdAt.toISOString(),
    }));

  const latestThread: LatestThreadPreview | null = tenantStats.latestConv
    ? {
        conversationId: tenantStats.latestConv.id,
        customerHandle:
          tenantStats.latestConv.customerUsername ??
          tenantStats.latestConv.customerIgId,
        status: tenantStats.latestConv.status,
        messages: tenantStats.latestMsgs.map((msg) => ({
          id: msg.id,
          sender: msg.sender,
          content: msg.content,
          createdAt: msg.createdAt.toISOString(),
        })),
      }
    : null;

  return {
    business,
    totalConversations,
    aiResolutionRate,
    openEscalationsCount,
    productsCount: tenantStats.productsCount,
    readiness,
    recentEscalations,
    latestThread,
  };
}
