import { NextResponse } from "next/server";
import { consumeEmailVerification } from "@/lib/email-verification";
import { getAuthBaseUrl } from "@/lib/oauth-auth";

export async function GET(request: Request) {
  const token = new URL(request.url).searchParams.get("token");
  if (!token || token.length > 200) {
    return NextResponse.redirect(new URL("/login?auth=verification-invalid", getAuthBaseUrl()));
  }

  try {
    const verified = await consumeEmailVerification(token);
    return NextResponse.redirect(
      new URL(
        verified ? "/login?auth=verified" : "/login?auth=verification-invalid",
        getAuthBaseUrl()
      )
    );
  } catch (error) {
    console.error("Email verification failed:", error);
    return NextResponse.redirect(new URL("/login?auth=verification-invalid", getAuthBaseUrl()));
  }
}
