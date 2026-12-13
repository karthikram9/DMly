import { and, desc, eq, isNotNull, sql } from "drizzle-orm";
import { knowledgeChunks, type KnowledgeSourceType } from "@/lib/db/schema";
import { withTenant } from "@/lib/db/tenant";
import { generateEmbedding } from "@/modules/knowledge/embeddings";

export interface RetrievedKnowledgeChunk {
  id: string;
  sourceType: KnowledgeSourceType;
  title: string;
  content: string;
  similarity: number;
}

/**
 * Performs a tenant-isolated pgvector cosine similarity search over
 * `knowledge_chunks` for the given `businessId`.
 * Never accept `businessId` from LLM tool arguments; always inject from server TenantContext.
 */
export async function retrieveKnowledge(
  businessId: string,
  query: string,
  limit = 4
): Promise<RetrievedKnowledgeChunk[]> {
  const trimmed = query.trim();
  if (!trimmed) {
    return [];
  }

  const embedding = await generateEmbedding(trimmed);
  const vectorLiteral = `[${embedding.join(",")}]`;
  const cappedLimit = Math.max(1, Math.min(limit, 20));

  return withTenant(businessId, async (tx) => {
    const similarityExpr = sql<number>`1 - (${knowledgeChunks.embedding} <=> ${vectorLiteral}::vector)`;

    const rows = await tx
      .select({
        id: knowledgeChunks.id,
        sourceType: knowledgeChunks.sourceType,
        title: knowledgeChunks.title,
        content: knowledgeChunks.content,
        similarity: similarityExpr,
      })
      .from(knowledgeChunks)
      .where(
        and(
          eq(knowledgeChunks.businessId, businessId),
          isNotNull(knowledgeChunks.embedding)
        )
      )
      .orderBy(desc(similarityExpr))
      .limit(cappedLimit);

    return rows.map((row) => ({
      ...row,
      similarity: Number(row.similarity),
    }));
  });
}
