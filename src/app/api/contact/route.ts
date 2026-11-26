import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { z } from "zod";
import nodemailer from "nodemailer";

const contactSchema = z.object({
  name: z.string().min(1),
  email: z.string().email(),
  message: z.string().min(1),
});

async function sendNotificationEmail(data: z.infer<typeof contactSchema>) {
  if (!process.env.SMTP_HOST || !process.env.CONTACT_TO_EMAIL) return;

  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    auth: process.env.SMTP_USER
      ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
      : undefined,
  });

  await transporter.sendMail({
    from: process.env.SMTP_USER || process.env.CONTACT_TO_EMAIL,
    to: process.env.CONTACT_TO_EMAIL,
    replyTo: data.email,
    subject: `New contact message from ${data.name}`,
    text: `${data.message}\n\nFrom: ${data.name} <${data.email}>`,
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const data = contactSchema.parse(body);

    // The DB write is the source of truth — must succeed for this request to succeed.
    await prisma.contactMessage.create({ data });

    // Email is a best-effort notification on top; never let it fail the request.
    try {
      await sendNotificationEmail(data);
    } catch (emailErr) {
      console.error("Contact form notification email failed:", emailErr);
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: err.issues }, { status: 400 });
    }
    return NextResponse.json({ error: "Failed to send message" }, { status: 500 });
  }
}
