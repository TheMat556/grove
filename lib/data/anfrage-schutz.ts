import "server-only";

/** Zusatzfelder eines Formular-Submits für Idempotenz und Versionsschutz. */
export type SchreibOptionen = {
	/** Schlüssel dieses Submits; ein Replay desselben Requests findet sein Ergebnis. */
	schluessel?: string;
	/** Version, die beim Öffnen des Formulars gelesen wurde. */
	version?: number;
};

/** Liest den Idempotenz-Schlüssel aus dem FormData. */
export function anfrageSchluessel(formData: FormData): string | undefined {
	const wert = formData.get("$schluessel");
	return typeof wert === "string" && wert ? wert : undefined;
}

/** Liest die erwartete Version aus dem FormData. */
export function anfrageVersion(formData: FormData): number | undefined {
	const wert = formData.get("$version");
	if (typeof wert !== "string" || !wert) return undefined;
	const version = Number(wert);
	return Number.isSafeInteger(version) && version > 0 ? version : undefined;
}

/** Der Datensatz wurde seit dem Laden des Formulars von jemand anderem geändert. */
export class AnfrageKonfliktError extends Error {
	constructor(message: string) {
		super(message);
		this.name = "AnfrageKonfliktError";
	}
}

export function istAnfrageKonflikt(error: unknown): boolean {
	return (
		error instanceof AnfrageKonfliktError ||
		(error instanceof Error && error.name === "AnfrageKonfliktError")
	);
}
