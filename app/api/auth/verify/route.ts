import { NextResponse } from "next/server";
import { consumeEmailVerification } from "@/lib/email-verification";
import { getAuthBaseUrl } from "@/lib/oauth-auth";

const tokenPattern = /^[A-Za-z0-9_-]{20,200}$/;
const htmlHeaders = {
  "Cache-Control": "no-store",
  "Content-Type": "text/html; charset=utf-8",
  "Referrer-Policy": "no-referrer",
};

export async function GET(request: Request) {
  const token = new URL(request.url).searchParams.get("token");
  if (!token || !tokenPattern.test(token)) {
    return NextResponse.redirect(new URL("/login?auth=verification-invalid", getAuthBaseUrl()));
  }

  return new Response(
    `<!doctype html>
<html lang="en">
  <head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Verify your email</title></head>
  <body>
    <main>
      <h1>Verify your email</h1>
      <p>Confirm your address to finish setting up your account.</p>
      <form method="post" action="/api/auth/verify">
        <input type="hidden" name="token" value="${token}">
        <button type="submit">Confirm email</button>
      </form>
    </main>
  </body>
</html>`,
    { headers: htmlHeaders }
  );
}

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const token = formData.get("token");
    if (typeof token !== "string" || !tokenPattern.test(token)) {
      return new Response(
        "<!doctype html><html lang=\"en\"><title>Verification failed</title><body><p>This verification link is invalid or expired.</p></body></html>",
        { status: 400, headers: htmlHeaders }
      );
    }

    const verified = await consumeEmailVerification(token);
    const destination = verified ? "/login?auth=verified" : "/login?auth=verification-invalid";
    return new Response(
      `<!doctype html><html lang="en"><title>${verified ? "Email verified" : "Verification failed"}</title><body><main><p>${verified ? "Your email is verified." : "This verification link is invalid or expired."}</p><a href="${destination}">Continue to sign in</a></main></body></html>`,
      { status: verified ? 200 : 400, headers: htmlHeaders }
    );
  } catch (error) {
    console.error("Email verification failed:", error);
    return new Response(
      "<!doctype html><html lang=\"en\"><title>Verification unavailable</title><body><p>We could not verify your email right now. Please try again later.</p></body></html>",
      { status: 503, headers: htmlHeaders }
    );
  }
}
