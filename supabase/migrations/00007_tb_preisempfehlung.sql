CREATE TABLE TB_PREISEMPFEHLUNG (
	id				UUID PRIMARY KEY DEFAULT gen_random_uuid(),
	saison_id		UUID NOT NULL REFERENCES tb_saison(id),
	produkt_id		UUID NOT NULL REFERENCES tb_produkt(id),
	preis			NUMERIC(10, 2) NOT NULL,
	CONSTRAINT preisempfehlung_saison_produkt_uniq UNIQUE (saison_id, produkt_id)
);

-- Gäste lesen, nur Admins und Mitarbeitende schreiben (fn_darf_aendern()).
ALTER TABLE TB_PREISEMPFEHLUNG ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Preisempfehlungen lesen für Angemeldete" ON TB_PREISEMPFEHLUNG
	FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "Preisempfehlungen anlegen für Mitarbeitende und Admins" ON TB_PREISEMPFEHLUNG
	FOR INSERT WITH CHECK (fn_darf_aendern());
CREATE POLICY "Preisempfehlungen ändern für Mitarbeitende und Admins" ON TB_PREISEMPFEHLUNG
	FOR UPDATE USING (fn_darf_aendern()) WITH CHECK (fn_darf_aendern());
CREATE POLICY "Preisempfehlungen löschen für Mitarbeitende und Admins" ON TB_PREISEMPFEHLUNG
	FOR DELETE USING (fn_darf_aendern());
