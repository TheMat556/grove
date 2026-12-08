CREATE TABLE TB_VERKAUF (
	id 					UUID PRIMARY KEY DEFAULT gen_random_uuid(),
	saison_id			UUID NOT NULL REFERENCES tb_saison(id),
	stand_id			UUID NOT NULL REFERENCES tb_stand(id),
	profil_id			UUID NOT NULL REFERENCES tb_profil(id),
	reservierung_id		UUID REFERENCES tb_reservierung(id),
	aktion_bz			TEXT,
	preis_gesamt		NUMERIC(10, 2) NOT NULL,
	anmerkung			TEXT,
    verkauft_am			TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Gäste lesen, nur Admins und Mitarbeitende schreiben (fn_darf_aendern()).
ALTER TABLE TB_VERKAUF ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Verkäufe lesen für Angemeldete" ON TB_VERKAUF
	FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "Verkäufe anlegen für Mitarbeitende und Admins" ON TB_VERKAUF
	FOR INSERT WITH CHECK (fn_darf_aendern());
CREATE POLICY "Verkäufe ändern für Mitarbeitende und Admins" ON TB_VERKAUF
	FOR UPDATE USING (fn_darf_aendern()) WITH CHECK (fn_darf_aendern());
CREATE POLICY "Verkäufe löschen für Mitarbeitende und Admins" ON TB_VERKAUF
	FOR DELETE USING (fn_darf_aendern());
