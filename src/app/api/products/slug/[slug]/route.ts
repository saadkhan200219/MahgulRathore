import { NextRequest, NextResponse } from "next/server";
import { getProductBySlug } from "@/lib/catalog";

// Live catalog data — never serve a build-time snapshot.
export const dynamic = "force-dynamic";

interface RouteParams {
  params: Promise<{ slug: string }>;
}

// Public product by slug. Same query (and the same costPrice-free, numeric shape) as the
// server-rendered product page — see getProductBySlug in src/lib/catalog.ts.
export async function GET(req: NextRequest, { params }: RouteParams) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) {
    return NextResponse.json({ error: "Product not found" }, { status: 404 });
  }
  return NextResponse.json(product);
}
