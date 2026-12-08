CREATE TABLE tb_stand_saison (
	stand_id UUID NOT NULL REFERENCES tb_stand(id),
	saison_id UUID NOT NULL REFERENCES tb_saison(id),
	PRIMARY KEY (stand_id, saison_id)
);

-- Gäste lesen, nur Admins und Mitarbeitende schreiben (fn_darf_aendern()).
ALTER TABLE tb_stand_saison ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Stand-Saison-Zuordnungen lesen für Angemeldete" ON tb_stand_saison
	FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "Stand-Saison-Zuordnungen anlegen für Mitarbeitende und Admins" ON tb_stand_saison
	FOR INSERT WITH CHECK (fn_darf_aendern());
CREATE POLICY "Stand-Saison-Zuordnungen ändern für Mitarbeitende und Admins" ON tb_stand_saison
	FOR UPDATE USING (fn_darf_aendern()) WITH CHECK (fn_darf_aendern());
CREATE POLICY "Stand-Saison-Zuordnungen löschen für Mitarbeitende und Admins" ON tb_stand_saison
	FOR DELETE USING (fn_darf_aendern());
