import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";

const PLACEHOLDER_PRODUCT_ID = "optional_your_gumroad_product_id";

function isValidDirectKey(licenseKey, secret) {
  const parts = licenseKey.split("-");
  if (
    parts.length !== 4 ||
    parts[0] !== "HP" ||
    parts[1] !== "PRO" ||
    !/^[A-F0-9]{6}$/.test(parts[2]) ||
    !/^[A-F0-9]{8}$/.test(parts[3])
  ) {
    return false;
  }

  const signature = createHmac("sha256", secret)
    .update(`HP-PRO-${parts[2]}`)
    .digest()
    .subarray(0, 4);
  const suppliedSignature = Buffer.from(parts[3], "hex");
  return timingSafeEqual(signature, suppliedSignature);
}

async function isValidGumroadKey(licenseKey, productId) {
  const body = new URLSearchParams({
    product_id: productId,
    license_key: licenseKey,
  });
  const response = await fetch("https://api.gumroad.com/v2/licenses/verify", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`Gumroad license verification failed with status ${response.status}.`);
  }

  const data = await response.json();
  return Boolean(
    data.success &&
      data.purchase &&
      !data.purchase.refunded &&
      !data.purchase.chargebacked,
  );
}

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ valid: false, error: "Request body must be valid JSON." }, { status: 400 });
  }

  if (typeof body?.licenseKey !== "string" || !body.licenseKey.trim()) {
    return NextResponse.json({ valid: false, error: "Enter a license key." }, { status: 400 });
  }

  const licenseKey = body.licenseKey.trim().toUpperCase();
  const secret = process.env.LICENSE_SECRET;

  try {
    if (licenseKey.startsWith("HP-PRO-") && secret && isValidDirectKey(licenseKey, secret)) {
      return NextResponse.json({ valid: true, plan: "Pro Unlimited" });
    }

    const productId = process.env.GUMROAD_PRODUCT_ID;
    if (
      productId &&
      productId !== PLACEHOLDER_PRODUCT_ID &&
      (await isValidGumroadKey(licenseKey, productId))
    ) {
      return NextResponse.json({ valid: true, plan: "Pro Unlimited" });
    }

    return NextResponse.json(
      { valid: false, error: "Invalid or expired license key." },
      { status: 400 },
    );
  } catch (error) {
    console.error("HookPulse license verification failed:", error);
    return NextResponse.json(
      { valid: false, error: "License verification is temporarily unavailable. Please try again." },
      { status: 502 },
    );
  }
}
