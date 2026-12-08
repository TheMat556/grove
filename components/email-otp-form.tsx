"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";

type EmailOtpFormProps = {
	email: string;
};

/**
 * Bestätigung der Registrierung mit dem 6-stelligen Code aus der E-Mail.
 * Erfolg legt die Session-Cookies an und leitet ins Protected-Layout.
 */
export function EmailOtpForm({ email }: EmailOtpFormProps) {
	const router = useRouter();
	const [code, setCode] = useState("");
	const [fehler, setFehler] = useState<string | null>(null);
	const [hinweis, setHinweis] = useState<string | null>(null);
	const [laeuft, setLaeuft] = useState(false);
	const [sendet, setSendet] = useState(false);

	const bestaetigen = async (event: FormEvent) => {
		event.preventDefault();
		setLaeuft(true);
		setFehler(null);
		setHinweis(null);

		const supabase = createClient();
		const { error } = await supabase.auth.verifyOtp({
			email,
			token: code.trim(),
			type: "signup",
		});

		if (error) {
			setFehler(error.message);
			setLaeuft(false);
			return;
		}

		router.push("/protected");
		router.refresh();
	};

	const erneutSenden = async () => {
		setSendet(true);
		setFehler(null);
		setHinweis(null);

		try {
			const supabase = createClient();
			const { error } = await supabase.auth.resend({
				type: "signup",
				email,
			});

			if (error) {
				setFehler(error.message);
				return;
			}

			setHinweis("Neuer Code unterwegs – bitte E-Mail prüfen.");
		} finally {
			setSendet(false);
		}
	};

	return (
		<form onSubmit={bestaetigen} className="flex flex-col gap-4">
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
					onChange={(event) => setCode(event.target.value)}
				/>
			</div>

			{fehler && <p className="text-sm text-red-500">{fehler}</p>}
			{hinweis && <p className="text-sm text-muted-foreground">{hinweis}</p>}

			<Button type="submit" className="w-full" disabled={laeuft}>
				{laeuft ? "Wird geprüft…" : "Bestätigen"}
			</Button>

			<Button
				type="button"
				variant="link"
				className="self-center text-sm"
				onClick={erneutSenden}
				disabled={sendet}
			>
				{sendet ? "Wird gesendet…" : "Code erneut senden"}
			</Button>
		</form>
	);
}
