import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { z } from "zod";
import { hitIp, tooManyRequests } from "@/lib/rate-limit";

const schema = z.object({
  email: z.string().email().max(254),
});

export async function POST(req: NextRequest) {
  try {
    // Flood guard: 10 sign-ups per IP per hour.
    if (!hitIp(req, "newsletter", 10, 60 * 60 * 1000)) return tooManyRequests();
    const body = await req.json();
    const { email } = schema.parse(body);

    try {
      await prisma.newsletterSubscriber.create({ data: { email } });
    } catch (err: any) {
      if (err?.code === "P2002") {
        // Already subscribed — not an error from the user's point of view.
        return NextResponse.json({ success: true, alreadySubscribed: true });
      }
      throw err;
    }

    return NextResponse.json({ success: true }, { status: 201 });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: "Please enter a valid email address" }, { status: 400 });
    }
    return NextResponse.json({ error: "Failed to subscribe" }, { status: 500 });
  }
}
