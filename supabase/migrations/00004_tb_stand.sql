CREATE TABLE TB_STAND (
	id 				UUID PRIMARY KEY DEFAULT gen_random_uuid(),
	standort_id		UUID NOT NULL REFERENCES tb_standort(id) ON DELETE RESTRICT,
	bezeichnung 	TEXT NOT NULL
);

-- Gäste lesen, nur Admins und Mitarbeitende schreiben (fn_darf_aendern()).
ALTER TABLE TB_STAND ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Stände lesen für Angemeldete" ON TB_STAND
	FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "Stände anlegen für Mitarbeitende und Admins" ON TB_STAND
	FOR INSERT WITH CHECK (fn_darf_aendern());
CREATE POLICY "Stände ändern für Mitarbeitende und Admins" ON TB_STAND
	FOR UPDATE USING (fn_darf_aendern()) WITH CHECK (fn_darf_aendern());
CREATE POLICY "Stände löschen für Mitarbeitende und Admins" ON TB_STAND
	FOR DELETE USING (fn_darf_aendern());
