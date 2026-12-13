import { NextResponse } from "next/server";
import { requireSession, UnauthorizedError } from "@/modules/auth/session";
import { createProduct, listProducts } from "@/modules/knowledge/product";
import { createProductSchema } from "@/modules/knowledge/product.schema";

export async function GET(): Promise<NextResponse> {
  let businessId: string;
  try {
    const ctx = await requireSession();
    businessId = ctx.businessId;
  } catch (error: unknown) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    throw error;
  }

  const products = await listProducts(businessId);
  return NextResponse.json({ products }, { status: 200 });
}

export async function POST(request: Request): Promise<NextResponse> {
  let businessId: string;
  try {
    const ctx = await requireSession();
    businessId = ctx.businessId;
  } catch (error: unknown) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    throw error;
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body" },
      { status: 400 }
    );
  }

  const parsed = createProductSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? "Invalid product data",
        issues: parsed.error.issues,
      },
      { status: 400 }
    );
  }

  const product = await createProduct(businessId, parsed.data);
  return NextResponse.json({ product }, { status: 201 });
}
