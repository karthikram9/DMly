import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { knowledgeChunks, type KnowledgeSourceType } from "@/lib/db/schema";
import { withTenant } from "@/lib/db/tenant";
import { chunkText, generateEmbedding } from "./embeddings";
import type { CreateKnowledgeInput } from "./knowledge.schema";

const uuidSchema = z.string().uuid("Invalid ID: must be a valid UUID");

export interface KnowledgeChunkSummary {
  id: string;
  sourceType: KnowledgeSourceType;
  title: string;
  content: string;
  updatedAt: Date;
}

export async function listKnowledgeChunks(
  businessId: string
): Promise<KnowledgeChunkSummary[]> {
  return withTenant(businessId, async (tx) =>
    tx
      .select({
        id: knowledgeChunks.id,
        sourceType: knowledgeChunks.sourceType,
        title: knowledgeChunks.title,
        content: knowledgeChunks.content,
        updatedAt: knowledgeChunks.updatedAt,
      })
      .from(knowledgeChunks)
      .where(eq(knowledgeChunks.businessId, businessId))
      .orderBy(desc(knowledgeChunks.updatedAt))
  );
}

export async function ingestKnowledge(
  businessId: string,
  data: CreateKnowledgeInput
): Promise<KnowledgeChunkSummary[]> {
  const textChunks = chunkText(data.content);
  if (textChunks.length === 0) {
    throw new Error("Knowledge content produced no indexable chunks.");
  }

  const embeddedChunks = await Promise.all(
    textChunks.map(async (chunkContent, index) => {
      const chunkTitle =
        textChunks.length > 1
          ? `${data.title} (Part ${index + 1}/${textChunks.length})`
          : data.title;
      const embedding = await generateEmbedding(`${chunkTitle}\n\n${chunkContent}`);
      return {
        title: chunkTitle,
        content: chunkContent,
        embedding,
      };
    })
  );

  return withTenant(businessId, async (tx) => {
    const inserted = await tx
      .insert(knowledgeChunks)
      .values(
        embeddedChunks.map((item) => ({
          businessId,
          sourceType: data.sourceType,
          title: item.title,
          content: item.content,
          embedding: item.embedding,
        }))
      )
      .returning({
        id: knowledgeChunks.id,
        sourceType: knowledgeChunks.sourceType,
        title: knowledgeChunks.title,
        content: knowledgeChunks.content,
        updatedAt: knowledgeChunks.updatedAt,
      });

    return inserted;
  });
}

export async function deleteKnowledgeChunk(
  businessId: string,
  chunkId: string
): Promise<{ id: string } | null> {
  const validChunkId = uuidSchema.parse(chunkId);

  return withTenant(businessId, async (tx) => {
    const [deleted] = await tx
      .delete(knowledgeChunks)
      .where(
        and(
          eq(knowledgeChunks.id, validChunkId),
          eq(knowledgeChunks.businessId, businessId)
        )
      )
      .returning({ id: knowledgeChunks.id });

    return deleted ?? null;
  });
}
