CREATE TABLE TB_WARENEINGANG (
	id 				UUID PRIMARY KEY DEFAULT gen_random_uuid(),
	saison_id		UUID NOT NULL REFERENCES tb_saison(id),
	stand_id		UUID NOT NULL REFERENCES tb_stand(id),
	datum			DATE NOT NULL DEFAULT now(),
	erfasst_von		UUID NOT NULL REFERENCES tb_profil(id)
);

-- Gäste lesen, nur Admins und Mitarbeitende schreiben (fn_darf_aendern()).
ALTER TABLE TB_WARENEINGANG ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Wareneingänge lesen für Angemeldete" ON TB_WARENEINGANG
	FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "Wareneingänge anlegen für Mitarbeitende und Admins" ON TB_WARENEINGANG
	FOR INSERT WITH CHECK (fn_darf_aendern());
CREATE POLICY "Wareneingänge ändern für Mitarbeitende und Admins" ON TB_WARENEINGANG
	FOR UPDATE USING (fn_darf_aendern()) WITH CHECK (fn_darf_aendern());
CREATE POLICY "Wareneingänge löschen für Mitarbeitende und Admins" ON TB_WARENEINGANG
	FOR DELETE USING (fn_darf_aendern());
