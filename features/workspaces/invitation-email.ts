import "server-only";

import { createClient as createSupabaseClient } from "@supabase/supabase-js";

import { getSupabaseEnv } from "@/lib/supabase/env";

export async function sendWorkspaceInvitationEmail(
  email: string,
  workspaceSlug: string,
): Promise<void> {
  const { url, key } = getSupabaseEnv();
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;
  if (!siteUrl) {
    throw new Error(
      "Missing NEXT_PUBLIC_SITE_URL. Add it to .env and restart the server.",
    );
  }

  const site = new URL(siteUrl);
  if (!["http:", "https:"].includes(site.protocol)) {
    throw new Error("NEXT_PUBLIC_SITE_URL must use HTTP or HTTPS.");
  }

  const emailRedirectTo = new URL("/auth/confirm", site);
  emailRedirectTo.searchParams.set("next", `/app/${workspaceSlug}/team`);

  const supabase = createSupabaseClient(url, key, {
    auth: {
      autoRefreshToken: false,
      detectSessionInUrl: false,
      persistSession: false,
    },
  });
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      emailRedirectTo: emailRedirectTo.toString(),
      shouldCreateUser: true,
    },
  });
  if (error) throw error;
}
