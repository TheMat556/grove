CREATE TABLE TB_PRODUKT (
	id				UUID PRIMARY KEY DEFAULT gen_random_uuid(),
	art				TEXT NOT NULL DEFAULT 'Baum' CHECK (art IN ('Baum', 'Kreuz')),
	bezeichnung		TEXT NOT NULL,
	von_cm			INT NOT NULL,
	bis_cm			INT NOT NULL,
	CONSTRAINT produkt_cm_bereich_gueltig CHECK (bis_cm >= von_cm)
);

-- Gäste lesen, nur Admins und Mitarbeitende schreiben (fn_darf_aendern()).
ALTER TABLE TB_PRODUKT ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Produkte lesen für Angemeldete" ON TB_PRODUKT
	FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "Produkte anlegen für Mitarbeitende und Admins" ON TB_PRODUKT
	FOR INSERT WITH CHECK (fn_darf_aendern());
CREATE POLICY "Produkte ändern für Mitarbeitende und Admins" ON TB_PRODUKT
	FOR UPDATE USING (fn_darf_aendern()) WITH CHECK (fn_darf_aendern());
CREATE POLICY "Produkte löschen für Mitarbeitende und Admins" ON TB_PRODUKT
	FOR DELETE USING (fn_darf_aendern());
