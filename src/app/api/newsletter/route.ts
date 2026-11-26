import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const schema = z.object({
  email: z.string().email(),
});

export async function POST(req: NextRequest) {
  try {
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
