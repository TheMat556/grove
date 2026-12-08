CREATE TABLE TB_SAISON (
	id				UUID			PRIMARY KEY DEFAULT gen_random_uuid(),
	name 			TEXT NOT NULL,
	start_datum		DATE NOT NULL,
	end_datum		DATE NOT NULL,
	active			BOOLEAN NOT NULL DEFAULT FALSE
);

-- Gäste lesen, nur Admins und Mitarbeitende schreiben (fn_darf_aendern()).
ALTER TABLE TB_SAISON ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Saisons lesen für Angemeldete" ON TB_SAISON
	FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "Saisons anlegen für Mitarbeitende und Admins" ON TB_SAISON
	FOR INSERT WITH CHECK (fn_darf_aendern());
CREATE POLICY "Saisons ändern für Mitarbeitende und Admins" ON TB_SAISON
	FOR UPDATE USING (fn_darf_aendern()) WITH CHECK (fn_darf_aendern());
CREATE POLICY "Saisons löschen für Mitarbeitende und Admins" ON TB_SAISON
	FOR DELETE USING (fn_darf_aendern());
