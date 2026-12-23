import { cache } from "react";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { businesses, type Business } from "@/lib/db/schema";
import {
  TONE_OF_VOICE_OPTIONS,
  updateBusinessSchema,
  type ToneOfVoice,
  type UpdateBusinessInput,
} from "./business-profile.schema";

export { TONE_OF_VOICE_OPTIONS, updateBusinessSchema };
export type { ToneOfVoice, UpdateBusinessInput };

const businessIdSchema = z.string().uuid("businessId must be a valid UUID");

export const getBusinessProfile = cache(
  async (businessId: string): Promise<Business | null> => {
    const validId = businessIdSchema.parse(businessId);

    const [business] = await db
      .select()
      .from(businesses)
      .where(eq(businesses.id, validId))
      .limit(1);

    return business ?? null;
  }
);

export async function updateBusinessProfile(
  businessId: string,
  data: UpdateBusinessInput
): Promise<Business | null> {
  const validId = businessIdSchema.parse(businessId);

  const [updated] = await db
    .update(businesses)
    .set({
      name: data.name,
      brandDescription: data.brandDescription,
      location: data.location,
      toneOfVoice: data.toneOfVoice,
      primaryCtaUrl: data.primaryCtaUrl,
      escalationContact: data.escalationContact,
      aiEnabled: data.aiEnabled,
      updatedAt: new Date(),
    })
    .where(eq(businesses.id, validId))
    .returning();

  return updated ?? null;
}
