import { createHmac } from "node:crypto";
import { NextResponse } from "next/server";

function createLicenseKey(paymentId, secret) {
  const id = createHmac("sha256", secret)
    .update(paymentId)
    .digest("hex")
    .slice(0, 6)
    .toUpperCase();
  const prefix = `HP-PRO-${id}`;
  const signature = createHmac("sha256", secret)
    .update(prefix)
    .digest("hex")
    .slice(0, 8)
    .toUpperCase();

  return `${prefix}-${signature}`;
}

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ valid: false, error: "Request body must be valid JSON." }, { status: 400 });
  }

  if (typeof body?.paymentId !== "string" || !body.paymentId.trim().startsWith("pay_")) {
    return NextResponse.json(
      { valid: false, error: "A valid Razorpay payment ID is required." },
      { status: 400 },
    );
  }

  const paymentId = body.paymentId.trim();
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  const licenseSecret = process.env.LICENSE_SECRET;

  if (!keyId || !keySecret || !licenseSecret) {
    return NextResponse.json(
      { valid: false, error: "Razorpay payment verification is not configured." },
      { status: 503 },
    );
  }

  try {
    const response = await fetch(
      `https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}`,
      {
        method: "GET",
        headers: {
          Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`,
        },
        cache: "no-store",
      },
    );

    if (!response.ok) {
      return NextResponse.json(
        { valid: false, error: "Payment not verified or still pending." },
        { status: 400 },
      );
    }

    const payment = await response.json();
    if (payment.status !== "captured" && payment.status !== "authorized") {
      return NextResponse.json(
        { valid: false, error: "Payment not verified or still pending." },
        { status: 400 },
      );
    }

    return NextResponse.json({
      valid: true,
      licenseKey: createLicenseKey(paymentId, licenseSecret),
      plan: "Pro Unlimited",
    });
  } catch (error) {
    console.error("HookPulse Razorpay payment verification failed:", error);
    return NextResponse.json(
      { valid: false, error: "Payment verification is temporarily unavailable. Please try again." },
      { status: 502 },
    );
  }
}
