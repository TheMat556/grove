CREATE TABLE TB_STANDORT (
	id 				UUID PRIMARY KEY DEFAULT gen_random_uuid(),
	plz				INTEGER NOT NULL,
	ort				TEXT NOT NULL,
	adresse			TEXT NOT NULL
);

-- Gäste lesen, nur Admins und Mitarbeitende schreiben (fn_darf_aendern()).
ALTER TABLE TB_STANDORT ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Standorte lesen für Angemeldete" ON TB_STANDORT
	FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "Standorte anlegen für Mitarbeitende und Admins" ON TB_STANDORT
	FOR INSERT WITH CHECK (fn_darf_aendern());
CREATE POLICY "Standorte ändern für Mitarbeitende und Admins" ON TB_STANDORT
	FOR UPDATE USING (fn_darf_aendern()) WITH CHECK (fn_darf_aendern());
CREATE POLICY "Standorte löschen für Mitarbeitende und Admins" ON TB_STANDORT
	FOR DELETE USING (fn_darf_aendern());
