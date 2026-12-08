CREATE TABLE TB_INVENTUR (
	id				UUID PRIMARY KEY DEFAULT gen_random_uuid(),
	saison_id		UUID NOT NULL REFERENCES tb_saison(id),
	stand_id		UUID NOT NULL REFERENCES tb_stand(id),
	produkt_id		UUID NOT NULL REFERENCES tb_produkt(id),
	profil_id		UUID NOT NULL REFERENCES tb_profil(id),
	datum			DATE NOT NULL,
	differenz		INT NOT NULL,
	grund			TEXT
);

-- Gäste lesen, nur Admins und Mitarbeitende schreiben (fn_darf_aendern()).
ALTER TABLE TB_INVENTUR ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Inventuren lesen für Angemeldete" ON TB_INVENTUR
	FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "Inventuren anlegen für Mitarbeitende und Admins" ON TB_INVENTUR
	FOR INSERT WITH CHECK (fn_darf_aendern());
CREATE POLICY "Inventuren ändern für Mitarbeitende und Admins" ON TB_INVENTUR
	FOR UPDATE USING (fn_darf_aendern()) WITH CHECK (fn_darf_aendern());
CREATE POLICY "Inventuren löschen für Mitarbeitende und Admins" ON TB_INVENTUR
	FOR DELETE USING (fn_darf_aendern());
