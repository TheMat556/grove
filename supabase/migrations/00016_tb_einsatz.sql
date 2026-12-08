CREATE TABLE TB_EINSATZ (
	id				UUID PRIMARY KEY DEFAULT gen_random_uuid(),
	saison_id		UUID NOT NULL REFERENCES tb_saison(id),
	stand_id		UUID NOT NULL REFERENCES tb_stand(id),
	profil_id		UUID NOT NULL REFERENCES tb_profil(id),
	von				DATE NOT NULL,
	bis				DATE,
	CONSTRAINT einsatz_zeitraum_gueltig CHECK (bis IS NULL OR bis >= von)
);

-- Gäste lesen, nur Admins und Mitarbeitende schreiben (fn_darf_aendern()).
ALTER TABLE TB_EINSATZ ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Einsätze lesen für Angemeldete" ON TB_EINSATZ
	FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "Einsätze anlegen für Mitarbeitende und Admins" ON TB_EINSATZ
	FOR INSERT WITH CHECK (fn_darf_aendern());
CREATE POLICY "Einsätze ändern für Mitarbeitende und Admins" ON TB_EINSATZ
	FOR UPDATE USING (fn_darf_aendern()) WITH CHECK (fn_darf_aendern());
CREATE POLICY "Einsätze löschen für Mitarbeitende und Admins" ON TB_EINSATZ
	FOR DELETE USING (fn_darf_aendern());
