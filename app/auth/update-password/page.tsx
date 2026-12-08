import { Suspense } from "react";
import { UpdatePasswordForm } from "@/components/update-password-form";

async function Inhalt({
	searchParams,
}: {
	searchParams: Promise<{ email?: string }>;
}) {
	const { email } = await searchParams;
	return <UpdatePasswordForm email={email} />;
}

export default function Page({
	searchParams,
}: {
	searchParams: Promise<{ email?: string }>;
}) {
	return (
		<div className="flex min-h-svh w-full items-center justify-center p-6 md:p-10">
			<div className="w-full max-w-sm">
				<Suspense fallback={null}>
					<Inhalt searchParams={searchParams} />
				</Suspense>
			</div>
		</div>
	);
}
