import type { EmailOtpType } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";

import { claimInvites } from "@/features/auth/claim";
import { safeNext } from "@/features/auth/redirect";
import { createClient } from "@/lib/supabase/server";

// Landing page for the links in Supabase emails (confirm signup, reset password).
// Supports both formats: ?code=... (PKCE) and ?token_hash=...&type=... (custom email template).
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const next = safeNext(searchParams.get("next"));

  const supabase = await createClient();
  let failed = true;

  if (tokenHash && type) {
    const { data, error } = await supabase.auth.verifyOtp({
      type,
      token_hash: tokenHash,
    });
    if (!error) {
      failed = false;
      if (data.user) await claimInvites(data.user);
    }
  } else if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      failed = false;
      if (data.user) await claimInvites(data.user);
    }
  }

  // redirect() throws, so it stays outside any try/catch.
  redirect(failed ? "/login?error=link" : next);
}
