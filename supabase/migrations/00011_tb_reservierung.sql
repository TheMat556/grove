CREATE TABLE TB_RESERVIERUNG (
	id					UUID PRIMARY KEY DEFAULT gen_random_uuid(),
	saison_id			UUID NOT NULL REFERENCES tb_saison(id),
	stand_id			UUID NOT NULL REFERENCES tb_stand(id),
	profil_id			UUID NOT NULL REFERENCES tb_profil(id),
	kunde_id			UUID NOT NULL REFERENCES tb_kunde(id),
	versandart			TEXT NOT NULL DEFAULT 'abholung' CHECK (versandart IN ('abholung', 'lieferung')),
	geplantes_datum		DATE NOT NULL,
	status				TEXT NOT NULL DEFAULT 'offen' CHECK (status IN ('offen', 'erfuellt', 'storniert')),
	anzahlungsbetrag	NUMERIC(10, 2) CHECK (anzahlungsbetrag >= 0), /* TODO: Checkn wie wir offenen Preis berechnen: Gesamtpreis - anzahlungsbetrag?*/
	reserviert_am		TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Gäste lesen, nur Admins und Mitarbeitende schreiben (fn_darf_aendern()).
ALTER TABLE TB_RESERVIERUNG ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Reservierungen lesen für Angemeldete" ON TB_RESERVIERUNG
	FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "Reservierungen anlegen für Mitarbeitende und Admins" ON TB_RESERVIERUNG
	FOR INSERT WITH CHECK (fn_darf_aendern());
CREATE POLICY "Reservierungen ändern für Mitarbeitende und Admins" ON TB_RESERVIERUNG
	FOR UPDATE USING (fn_darf_aendern()) WITH CHECK (fn_darf_aendern());
CREATE POLICY "Reservierungen löschen für Mitarbeitende und Admins" ON TB_RESERVIERUNG
	FOR DELETE USING (fn_darf_aendern());
