import { NextResponse } from "next/server";
import { detectProvider, getProviderLabel } from "@/lib/ai";

export async function GET() {
  const provider = detectProvider();
  return NextResponse.json({
    configured: provider !== "none",
    provider,
    label: getProviderLabel(provider),
  });
}
