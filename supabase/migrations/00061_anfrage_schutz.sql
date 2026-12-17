-- Idempotenz und Versionsschutz liegen am Datensatz statt in einer separaten
-- Vorab-Beanspruchung. Schreiben und Idempotenz-Nachweis committen damit in
-- derselben Anweisung; ein abgebrochener Request hinterlässt keinen offenen
-- Claim. Idempotente Creates werden über erstellt_schluessel erkannt, Updates
-- über anfrage_schluessel und die erwartete Version.
CREATE OR REPLACE FUNCTION public.fn_version_erhoehen() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
	NEW.version := OLD.version + 1;
	RETURN NEW;
END;
$$;

DO $$
DECLARE
	t text;
	tabellen text[] := ARRAY[
		'tb_kunde', 'tb_produkt', 'tb_stand', 'tb_standort', 'tb_saison',
		'tb_preisempfehlung', 'tb_reservierung', 'tb_verkauf',
		'tb_einstellungen', 'tb_profil'
	];
BEGIN
	FOREACH t IN ARRAY tabellen LOOP
		EXECUTE format(
			'ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS erstellt_schluessel text',
			t);
		EXECUTE format(
			'ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS anfrage_schluessel text',
			t);
		EXECUTE format(
			'ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS version bigint NOT NULL DEFAULT 1',
			t);
		EXECUTE format(
			'CREATE UNIQUE INDEX IF NOT EXISTS %I ON public.%I (erstellt_schluessel) WHERE erstellt_schluessel IS NOT NULL',
			t || '_erstellt_schluessel_key', t);
		EXECUTE format(
			'CREATE UNIQUE INDEX IF NOT EXISTS %I ON public.%I (anfrage_schluessel) WHERE anfrage_schluessel IS NOT NULL',
			t || '_anfrage_schluessel_key', t);
		EXECUTE format(
			'DROP TRIGGER IF EXISTS trg_version_erhoehen ON public.%I', t);
		EXECUTE format(
			'CREATE TRIGGER trg_version_erhoehen BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.fn_version_erhoehen()',
			t);
	END LOOP;
END $$;

-- Alte Vorab-Beanspruchung: wird nicht mehr gelesen oder geschrieben.
DROP TABLE IF EXISTS public.tb_anfrage_journal;

DROP FUNCTION IF EXISTS public.create_verkauf_mit_positionen(jsonb, jsonb);
CREATE FUNCTION public.create_verkauf_mit_positionen(
	p_verkauf jsonb,
	p_positionen jsonb,
	p_schluessel text DEFAULT NULL
)
RETURNS tb_verkauf
LANGUAGE plpgsql
AS $$
DECLARE
	v_verkauf tb_verkauf;
	v_pos jsonb;
BEGIN
	IF p_schluessel IS NOT NULL THEN
		SELECT * INTO v_verkauf FROM tb_verkauf
		WHERE erstellt_schluessel = p_schluessel;
		IF FOUND THEN
			RETURN v_verkauf;
		END IF;
	END IF;

	INSERT INTO tb_verkauf (
		saison_id, stand_id, profil_id, reservierung_id, aktion_bz,
		preis_gesamt, anmerkung, erstellt_schluessel
	)
	SELECT
		(p_verkauf->>'saison_id')::uuid,
		(p_verkauf->>'stand_id')::uuid,
		(p_verkauf->>'profil_id')::uuid,
		(p_verkauf->>'reservierung_id')::uuid,
		(p_verkauf->>'aktion_bz')::text,
		(p_verkauf->>'preis_gesamt')::numeric,
		(p_verkauf->>'anmerkung')::text,
		p_schluessel
	RETURNING * INTO v_verkauf;

	FOR v_pos IN SELECT * FROM jsonb_array_elements(p_positionen)
	LOOP
		INSERT INTO tb_position (
			verkauf_id, produkt_id, menge, einzelpreis,
			kreuz_montiert, hoehe_cm
		)
		VALUES (
			v_verkauf.id,
			(v_pos->>'produkt_id')::uuid,
			(v_pos->>'menge')::int,
			(v_pos->>'einzelpreis')::numeric,
			COALESCE((v_pos->>'kreuz_montiert')::boolean, false),
			(v_pos->>'hoehe_cm')::int
		);
	END LOOP;

	RETURN v_verkauf;
END;
$$;

DROP FUNCTION IF EXISTS public.update_verkauf_mit_positionen(uuid, jsonb, jsonb);
CREATE FUNCTION public.update_verkauf_mit_positionen(
	p_verkauf_id uuid,
	p_kopf jsonb,
	p_positionen jsonb,
	p_schluessel text DEFAULT NULL,
	p_version bigint DEFAULT NULL
)
RETURNS tb_verkauf
LANGUAGE plpgsql
AS $$
DECLARE
	v_verkauf tb_verkauf;
	v_pos jsonb;
BEGIN
	IF p_schluessel IS NOT NULL THEN
		SELECT * INTO v_verkauf FROM tb_verkauf
		WHERE id = p_verkauf_id AND anfrage_schluessel = p_schluessel;
		IF FOUND THEN
			RETURN v_verkauf;
		END IF;
	END IF;

	UPDATE tb_verkauf
	SET
		stand_id = (p_kopf->>'stand_id')::uuid,
		aktion_bz = (p_kopf->>'aktion_bz')::text,
		anmerkung = (p_kopf->>'anmerkung')::text,
		preis_gesamt = (p_kopf->>'preis_gesamt')::numeric,
		anfrage_schluessel = COALESCE(p_schluessel, anfrage_schluessel)
	WHERE id = p_verkauf_id
		AND (p_version IS NULL OR version = p_version)
	RETURNING * INTO v_verkauf;

	IF NOT FOUND THEN
		IF p_schluessel IS NOT NULL THEN
			SELECT * INTO v_verkauf FROM tb_verkauf
			WHERE id = p_verkauf_id AND anfrage_schluessel = p_schluessel;
			IF FOUND THEN
				RETURN v_verkauf;
			END IF;
		END IF;
		RAISE EXCEPTION 'Verkauf wurde inzwischen geändert. Bitte neu laden.';
	END IF;

	DELETE FROM tb_position WHERE verkauf_id = p_verkauf_id;

	FOR v_pos IN SELECT * FROM jsonb_array_elements(p_positionen)
	LOOP
		INSERT INTO tb_position (
			verkauf_id, produkt_id, menge, einzelpreis,
			kreuz_montiert, hoehe_cm
		)
		VALUES (
			p_verkauf_id,
			(v_pos->>'produkt_id')::uuid,
			(v_pos->>'menge')::int,
			(v_pos->>'einzelpreis')::numeric,
			COALESCE((v_pos->>'kreuz_montiert')::boolean, false),
			(v_pos->>'hoehe_cm')::int
		);
	END LOOP;

	RETURN v_verkauf;
END;
$$;

DROP FUNCTION IF EXISTS public.create_reservierung_mit_verkauf(jsonb, uuid);
CREATE FUNCTION public.create_reservierung_mit_verkauf(
	p_reservierung jsonb,
	p_verkauf_id uuid DEFAULT NULL,
	p_schluessel text DEFAULT NULL
)
RETURNS tb_reservierung
LANGUAGE plpgsql
AS $$
DECLARE
	v_reservierung tb_reservierung;
BEGIN
	IF p_schluessel IS NOT NULL THEN
		SELECT * INTO v_reservierung FROM tb_reservierung
		WHERE erstellt_schluessel = p_schluessel;
		IF FOUND THEN
			RETURN v_reservierung;
		END IF;
	END IF;

	INSERT INTO tb_reservierung (
		saison_id, stand_id, profil_id, kunde_id, versandart,
		geplantes_datum, status, anzahlungsbetrag, anmerkung,
		erstellt_schluessel
	)
	SELECT
		(p_reservierung->>'saison_id')::uuid,
		(p_reservierung->>'stand_id')::uuid,
		(p_reservierung->>'profil_id')::uuid,
		(p_reservierung->>'kunde_id')::uuid,
		COALESCE((p_reservierung->>'versandart')::text, 'abholung'),
		(p_reservierung->>'geplantes_datum')::date,
		COALESCE((p_reservierung->>'status')::text, 'offen'),
		(p_reservierung->>'anzahlungsbetrag')::numeric,
		(p_reservierung->>'anmerkung')::text,
		p_schluessel
	RETURNING * INTO v_reservierung;

	IF p_verkauf_id IS NOT NULL THEN
		UPDATE tb_verkauf
		SET reservierung_id = v_reservierung.id
		WHERE id = p_verkauf_id
			AND reservierung_id IS NULL;

		IF NOT FOUND THEN
			RAISE EXCEPTION 'Der Verkauf ist bereits mit einer Reservierung verknüpft.';
		END IF;
	END IF;

	RETURN v_reservierung;
END;
$$;
