import { Suspense } from "react";
import { EmailOtpForm } from "@/components/email-otp-form";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";

/** E-Mail-Zustellung der Registrierung; Session entsteht erst nach dem Code. */
async function Inhalt({
	searchParams,
}: {
	searchParams: Promise<{ email?: string }>;
}) {
	const { email } = await searchParams;

	if (!email) {
		return (
			<p className="text-sm text-muted-foreground">
				Bitte registriere dich erneut – ohne E-Mail-Adresse kann kein Code
				geprüft werden.
			</p>
		);
	}

	return (
		<div className="flex flex-col gap-4">
			<p className="text-sm text-muted-foreground">
				Wir haben einen 6-stelligen Code an <strong>{email}</strong> geschickt.
			</p>
			<EmailOtpForm email={email} />
		</div>
	);
}

export default function Page({
	searchParams,
}: {
	searchParams: Promise<{ email?: string }>;
}) {
	return (
		<div className="flex min-h-svh w-full items-center justify-center p-6 md:p-10">
			<div className="w-full max-w-sm">
				<Card>
					<CardHeader>
						<CardTitle className="text-2xl">Fast geschafft!</CardTitle>
						<CardDescription>
							Bestätige deine E-Mail-Adresse mit dem Code
						</CardDescription>
					</CardHeader>
					<CardContent>
						<Suspense>
							<Inhalt searchParams={searchParams} />
						</Suspense>
					</CardContent>
				</Card>
			</div>
		</div>
	);
}
