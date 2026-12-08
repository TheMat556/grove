import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * Rückkehr von Google (OAuth): tauscht den Code gegen eine Session-Cookie und
 * leitet ins Protected-Layout. Neue Konten legt der DB-Trigger als Gast an.
 */
export async function GET(request: NextRequest) {
	const { searchParams } = new URL(request.url);
	const code = searchParams.get("code");

	if (!code) {
		redirect("/auth/error?error=OAuth-Code fehlt");
	}

	const supabase = await createClient();
	const { error } = await supabase.auth.exchangeCodeForSession(code);

	if (error) {
		redirect(`/auth/error?error=${encodeURIComponent(error.message)}`);
	}

	redirect("/protected");
}
