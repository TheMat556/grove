-- Einsatz je Profil, abgeleitet aus den Verkäufen: je Tag der Stand mit den
-- meisten Verkäufen (Gleichstand: der zuletzt erfasste). Aufeinanderfolgende
-- Tage am selben Stand (und in derselben Saison) werden zu einem Zeitraum
-- von..bis zusammengefasst. Ein Trigger auf tb_verkauf leitet die Einsätze
-- auf allen Wegen neu! ab – App, Seed, direktes SQL. Der Verkauf-Dialog
-- befüllt damit das Stand-Select vor. Tage zählen in Europe/Berlin, wie
-- toIsoDate() in lib/saison.ts.

CREATE UNIQUE INDEX einsatz_profil_tag
	ON tb_einsatz (profil_id, von);

-- Leitet alle Einsätze eines Profils aus dessen Verkäufen vollständig neu ab
-- (löscht und schreibt die Zeilen des Profils). Läuft im Trigger als die
-- einfügende Rolle; Verkäufe darf ohnehin nur anlegen, wer fn_darf_aendern()
-- besteht.
CREATE OR REPLACE FUNCTION fn_einsatz_aktualisieren(p_profil uuid)
RETURNS void
LANGUAGE sql
AS $$
	-- Nebenläufige Verkäufe desselben Profils: Neuableitungen desselben
	-- Profils serialisieren, damit jede den Stand der vorherigen Transaktion
	-- sieht, statt ihre Zeilen zu übersehen. Transaktionsbezogen, also
	-- ab Transactionsende wieder frei.
	SELECT pg_advisory_xact_lock(hashtextextended(p_profil::text, 0));

	DELETE FROM tb_einsatz WHERE profil_id = p_profil;

	WITH tage AS (
		SELECT (verkauft_am AT TIME ZONE 'Europe/Berlin')::date AS tag,
			stand_id, saison_id,
			count(*) AS anzahl,
			max(verkauft_am) AS zuletzt
		FROM tb_verkauf
		WHERE profil_id = p_profil
		GROUP BY 1, 2, 3
	),
	pro_tag AS (
		-- Häufigster Stand des Tages; Gleichstand gewinnt der zuletzt
		-- erfasste Verkauf.
		SELECT DISTINCT ON (tag) tag, stand_id, saison_id
		FROM tage
		ORDER BY tag, anzahl DESC, zuletzt DESC
	),
	zeitraeume AS (
		-- Lücken-und-Inseln: tag - row_number() ist innerhalb einer Folge
		-- aufeinanderfolgender Tage konstant, eine Lücke verschiebt ihn.
		SELECT stand_id, saison_id, min(tag) AS von, max(tag) AS bis
		FROM (
			SELECT tag, stand_id, saison_id,
				tag - row_number() OVER (
					PARTITION BY stand_id, saison_id ORDER BY tag
				)::int AS gruppe
			FROM pro_tag
		) mit_gruppe
		GROUP BY stand_id, saison_id, gruppe
	)
	INSERT INTO tb_einsatz (saison_id, stand_id, profil_id, von, bis)
	SELECT saison_id, stand_id, p_profil, von, bis
	FROM zeitraeume;
$$;

CREATE OR REPLACE FUNCTION fn_verkauf_einsatz() RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
	IF TG_OP = 'DELETE' THEN
		PERFORM fn_einsatz_aktualisieren(OLD.profil_id);
		RETURN OLD;
	END IF;

	PERFORM fn_einsatz_aktualisieren(NEW.profil_id);
	-- Profil-Wechsel beim Bearbeiten: auch die alten Einsätze neu ableiten.
	IF TG_OP = 'UPDATE' AND OLD.profil_id <> NEW.profil_id THEN
		PERFORM fn_einsatz_aktualisieren(OLD.profil_id);
	END IF;
	RETURN NEW;
END $$;

CREATE TRIGGER trg_verkauf_einsatz
	AFTER INSERT OR UPDATE OR DELETE ON tb_verkauf
	FOR EACH ROW EXECUTE FUNCTION fn_verkauf_einsatz();

-- Backfill: Zeiträume auch für Profile ableiten, deren Verkäufe vor dem
-- Trigger liegen – sonst erschiene der Einsatz erst beim nächsten Verkauf.
-- Frische Umgebungen ohne Verkäufe: no-op.
SELECT fn_einsatz_aktualisieren(profil_id)
FROM (SELECT DISTINCT profil_id FROM tb_verkauf) p;
