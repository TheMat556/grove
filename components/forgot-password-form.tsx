"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

/**
 * Fordert die Passwort-zurücksetzen-Mail an (6-stelliger Code) und wechselt
 * danach auf die Code-/Passwort-Seite. Ob die Adresse existiert, verrät die
 * Antwort bewusst nicht.
 */
export function ForgotPasswordForm({
	className,
	...props
}: React.ComponentPropsWithoutRef<"div">) {
	const [email, setEmail] = useState("");
	const [error, setError] = useState<string | null>(null);
	const [isLoading, setIsLoading] = useState(false);
	const router = useRouter();

	const handleForgotPassword = async (e: React.FormEvent) => {
		e.preventDefault();
		const supabase = createClient();
		setIsLoading(true);
		setError(null);

		try {
			const { error } = await supabase.auth.resetPasswordForEmail(email, {
				// Link im Mail-Template; muss in den Redirect-URLs erlaubt sein.
				redirectTo: `${window.location.origin}/auth/update-password`,
			});
			if (error) throw error;
			// Weiter zur Code-Eingabe; die E-Mail wird dort mitgegeben.
			router.push(`/auth/update-password?email=${encodeURIComponent(email)}`);
		} catch (error: unknown) {
			setError(error instanceof Error ? error.message : "An error occurred");
		} finally {
			setIsLoading(false);
		}
	};

	return (
		<div className={cn("flex flex-col gap-6", className)} {...props}>
			<Card>
				<CardHeader>
					<CardTitle className="text-2xl">Passwort zurücksetzen</CardTitle>
					<CardDescription>
						Gib deine E-Mail-Adresse ein – wir schicken dir einen Code.
					</CardDescription>
				</CardHeader>
				<CardContent>
					<form onSubmit={handleForgotPassword}>
						<div className="flex flex-col gap-6">
							<div className="grid gap-2">
								<Label htmlFor="email">E-Mail</Label>
								<Input
									id="email"
									type="email"
									placeholder="m@example.com"
									required
									value={email}
									onChange={(e) => setEmail(e.target.value)}
								/>
							</div>
							{error && <p className="text-sm text-red-500">{error}</p>}
							<Button type="submit" className="w-full" disabled={isLoading}>
								{isLoading ? "Wird gesendet…" : "Code senden"}
							</Button>
						</div>
						<div className="mt-4 text-center text-sm">
							Doch wieder eingefallen?{" "}
							<Link href="/auth/login" className="underline underline-offset-4">
								Anmelden
							</Link>
						</div>
					</form>
				</CardContent>
			</Card>
		</div>
	);
}
