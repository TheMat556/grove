"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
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

type UpdatePasswordFormProps = React.ComponentPropsWithoutRef<"div"> & {
	/**
	 * Aus der Forgot-Password-Seite: dann wird zuerst der 6-stellige
	 * Recovery-Code geprüft. Ohne E-Mail (Klick auf den Mail-Link) besteht
	 * bereits eine Session und nur das neue Passwort wird gesetzt.
	 */
	email?: string;
};

export function UpdatePasswordForm({
	email,
	className,
	...props
}: UpdatePasswordFormProps) {
	const [code, setCode] = useState("");
	const [password, setPassword] = useState("");
	const [error, setError] = useState<string | null>(null);
	const [isLoading, setIsLoading] = useState(false);
	// Recovery-Code ist nach erfolgreicher Prüfung verbraucht; ein zweiter
	// Passwort-Versuch darf ihn nicht erneut einlösen.
	const [codeGeprueft, setCodeGeprueft] = useState(false);
	const router = useRouter();

	const handleUpdatePassword = async (e: FormEvent) => {
		e.preventDefault();
		const supabase = createClient();
		setIsLoading(true);
		setError(null);

		try {
			if (email && !codeGeprueft) {
				const { error } = await supabase.auth.verifyOtp({
					email,
					token: code.trim(),
					type: "recovery",
				});
				if (error) throw error;
				setCodeGeprueft(true);
			}

			const { error } = await supabase.auth.updateUser({ password });
			if (error) throw error;

			router.push("/protected");
			router.refresh();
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
					<CardTitle className="text-2xl">Neues Passwort setzen</CardTitle>
					<CardDescription>
						{email
							? `Code aus der E-Mail an ${email} eingeben und ein neues Passwort wählen.`
							: "Bitte gib dein neues Passwort ein."}
					</CardDescription>
				</CardHeader>
				<CardContent>
					<form onSubmit={handleUpdatePassword}>
						<div className="flex flex-col gap-6">
							{email && (
								<div className="grid gap-2">
									<Label htmlFor="code">Code aus der E-Mail</Label>
									<Input
										id="code"
										name="code"
										inputMode="numeric"
										autoComplete="one-time-code"
										placeholder="123456"
										maxLength={6}
										required
										value={code}
										onChange={(e) => setCode(e.target.value)}
									/>
								</div>
							)}

							<div className="grid gap-2">
								<Label htmlFor="password">Neues Passwort</Label>
								<Input
									id="password"
									type="password"
									autoComplete="new-password"
									required
									value={password}
									onChange={(e) => setPassword(e.target.value)}
								/>
							</div>

							{error && <p className="text-sm text-red-500">{error}</p>}

							<Button type="submit" className="w-full" disabled={isLoading}>
								{isLoading ? "Wird gespeichert…" : "Passwort speichern"}
							</Button>
						</div>
					</form>
				</CardContent>
			</Card>
		</div>
	);
}
