-- RLS für alle fachlichen Tabellen nach demselben Muster: Angemeldete lesen,
-- nur Admins und Mitarbeitende schreiben (fn_darf_aendern aus 00001). Eine
-- Stelle statt 15 identischer Blöcke; die Policy-Namen bleiben je Tabelle
-- sprechend. tb_profil regelt seine Policies selbst (00052).
DO $$
DECLARE
	eintrag RECORD;
BEGIN
	FOR eintrag IN
		SELECT *
		FROM (VALUES
			('tb_saison', 'Saisons'),
			('tb_standort', 'Standorte'),
			('tb_stand', 'Stände'),
			('tb_produkt', 'Produkte'),
			('tb_preisempfehlung', 'Preisempfehlungen'),
			('tb_kunde', 'Kunden'),
			('tb_wareneingang', 'Wareneingänge'),
			('tb_wareneingangsposition', 'Wareneingangspositionen'),
			('tb_reservierung', 'Reservierungen'),
			('tb_verkauf', 'Verkäufe'),
			('tb_position', 'Positionen'),
			('tb_inventur', 'Inventuren'),
			('tb_stand_saison', 'Stand-Saison-Zuordnungen'),
			('tb_einsatz', 'Einsätze'),
			('tb_einstellungen', 'Einstellungen')
		) AS tabelle(name, label)
	LOOP
		EXECUTE format(
			'ALTER TABLE %I ENABLE ROW LEVEL SECURITY', eintrag.name);
		EXECUTE format(
			'CREATE POLICY %I ON %I FOR SELECT USING (auth.role() = ''authenticated'')',
			eintrag.label || ' lesen für Angemeldete', eintrag.name);
		EXECUTE format(
			'CREATE POLICY %I ON %I FOR INSERT WITH CHECK (fn_darf_aendern())',
			eintrag.label || ' anlegen für Mitarbeitende und Admins', eintrag.name);
		EXECUTE format(
			'CREATE POLICY %I ON %I FOR UPDATE USING (fn_darf_aendern()) WITH CHECK (fn_darf_aendern())',
			eintrag.label || ' ändern für Mitarbeitende und Admins', eintrag.name);
		EXECUTE format(
			'CREATE POLICY %I ON %I FOR DELETE USING (fn_darf_aendern())',
			eintrag.label || ' löschen für Mitarbeitende und Admins', eintrag.name);
	END LOOP;
END $$;
