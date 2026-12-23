import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  businesses,
  conversations,
  escalations,
  messages,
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

interface OverviewAggregateRow {
  total_conversations: number | string;
  escalated_conversations: number | string;
  open_escalations_count: number | string;
  products_count: number | string;
  latest_conv_id: string | null;
  latest_customer_ig_id: string | null;
  latest_customer_username: string | null;
  latest_conv_status: ConversationStatus | null;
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
      const aggResult = await tx.execute(sql`
        SELECT
          (SELECT count(*)::int FROM conversations WHERE business_id = ${businessId}::uuid) AS total_conversations,
          (SELECT count(DISTINCT conversation_id)::int FROM escalations WHERE business_id = ${businessId}::uuid) AS escalated_conversations,
          (SELECT count(*)::int FROM escalations WHERE business_id = ${businessId}::uuid AND status = 'open') AS open_escalations_count,
          (SELECT count(*)::int FROM products WHERE business_id = ${businessId}::uuid) AS products_count,
          lc.id AS latest_conv_id,
          lc.customer_ig_id AS latest_customer_ig_id,
          lc.customer_username AS latest_customer_username,
          lc.status AS latest_conv_status
        FROM (SELECT 1) AS dummy
        LEFT JOIN LATERAL (
          SELECT id, customer_ig_id, customer_username, status
          FROM conversations
          WHERE business_id = ${businessId}::uuid
          ORDER BY updated_at DESC
          LIMIT 1
        ) AS lc ON true
      `);

      const agg = (aggResult.rows[0] ?? {}) as Partial<OverviewAggregateRow>;

      const recentEscRows = await tx
        .select({
          id: escalations.id,
          conversationId: escalations.conversationId,
          customerUsername: conversations.customerUsername,
          customerIgId: conversations.customerIgId,
          reason: escalations.reason,
          status: escalations.status,
          createdAt: escalations.createdAt,
        })
        .from(escalations)
        .innerJoin(
          conversations,
          eq(escalations.conversationId, conversations.id)
        )
        .where(eq(escalations.businessId, businessId))
        .orderBy(desc(escalations.createdAt))
        .limit(5);

      const latestMsgs = agg.latest_conv_id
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
                eq(messages.conversationId, agg.latest_conv_id),
                eq(messages.businessId, businessId)
              )
            )
            .orderBy(desc(messages.createdAt))
            .limit(4)
        : [];

      return {
        totalConversations: Number(agg.total_conversations ?? 0),
        escalatedConversations: Number(agg.escalated_conversations ?? 0),
        openEscalationsCount: Number(agg.open_escalations_count ?? 0),
        productsCount: Number(agg.products_count ?? 0),
        latestConv: agg.latest_conv_id
          ? {
              id: agg.latest_conv_id,
              customerIgId: agg.latest_customer_ig_id ?? "customer",
              customerUsername: agg.latest_customer_username ?? null,
              status: (agg.latest_conv_status ?? "ai_active") as ConversationStatus,
            }
          : null,
        recentEscRows,
        latestMsgs: latestMsgs.reverse(),
      };
    }),
  ]);

  const totalConversations = tenantStats.totalConversations;
  const aiResolutionRate =
    totalConversations === 0
      ? 100
      : Math.round(
          ((totalConversations - tenantStats.escalatedConversations) /
            totalConversations) *
            100
        );

  const openEscalationsCount = tenantStats.openEscalationsCount;

  const recentEscalations: RecentEscalationItem[] = tenantStats.recentEscRows.map(
    (esc) => ({
      id: esc.id,
      conversationId: esc.conversationId,
      customerHandle: esc.customerUsername ?? esc.customerIgId ?? "customer",
      reason: esc.reason,
      status: esc.status,
      createdAt: esc.createdAt.toISOString(),
    })
  );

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
