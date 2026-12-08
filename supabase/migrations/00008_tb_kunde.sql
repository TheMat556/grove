CREATE TABLE TB_KUNDE (
	id 				UUID PRIMARY KEY DEFAULT gen_random_uuid(),
	name			TEXT NOT NULL,
	telefon			TEXT NOT NULL,
	adresse			TEXT NOT NULL,
	ist_firma		BOOLEAN NOT NULL
);

-- Gäste lesen, nur Admins und Mitarbeitende schreiben (fn_darf_aendern()).
ALTER TABLE TB_KUNDE ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Kunden lesen für Angemeldete" ON TB_KUNDE
	FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "Kunden anlegen für Mitarbeitende und Admins" ON TB_KUNDE
	FOR INSERT WITH CHECK (fn_darf_aendern());
CREATE POLICY "Kunden ändern für Mitarbeitende und Admins" ON TB_KUNDE
	FOR UPDATE USING (fn_darf_aendern()) WITH CHECK (fn_darf_aendern());
CREATE POLICY "Kunden löschen für Mitarbeitende und Admins" ON TB_KUNDE
	FOR DELETE USING (fn_darf_aendern());
