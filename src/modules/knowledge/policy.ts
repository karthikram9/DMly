import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { policies, type Policy } from "@/lib/db/schema";
import { withTenant } from "@/lib/db/tenant";
import type { CreatePolicyInput, UpdatePolicyInput } from "./policy.schema";

const uuidSchema = z.string().uuid("Invalid ID: must be a valid UUID");

export async function listPolicies(businessId: string): Promise<Policy[]> {
  return withTenant(businessId, async (tx) =>
    tx
      .select()
      .from(policies)
      .where(eq(policies.businessId, businessId))
      .orderBy(desc(policies.createdAt))
  );
}

export async function createPolicy(
  businessId: string,
  data: CreatePolicyInput
): Promise<Policy> {
  return withTenant(businessId, async (tx) => {
    const [created] = await tx
      .insert(policies)
      .values({
        businessId,
        type: data.type,
        title: data.title,
        content: data.content,
        isActive: data.isActive,
      })
      .returning();

    return created;
  });
}

export async function updatePolicy(
  businessId: string,
  policyId: string,
  data: UpdatePolicyInput
): Promise<Policy | null> {
  const validPolicyId = uuidSchema.parse(policyId);

  return withTenant(businessId, async (tx) => {
    const [updated] = await tx
      .update(policies)
      .set({
        ...(data.type !== undefined ? { type: data.type } : {}),
        ...(data.title !== undefined ? { title: data.title } : {}),
        ...(data.content !== undefined ? { content: data.content } : {}),
        ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
        updatedAt: new Date(),
      })
      .where(
        and(eq(policies.id, validPolicyId), eq(policies.businessId, businessId))
      )
      .returning();

    return updated ?? null;
  });
}

export async function deletePolicy(
  businessId: string,
  policyId: string
): Promise<Policy | null> {
  const validPolicyId = uuidSchema.parse(policyId);

  return withTenant(businessId, async (tx) => {
    const [deleted] = await tx
      .delete(policies)
      .where(
        and(eq(policies.id, validPolicyId), eq(policies.businessId, businessId))
      )
      .returning();

    return deleted ?? null;
  });
}
