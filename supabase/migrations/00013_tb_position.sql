CREATE TABLE TB_POSITION (
	id						UUID PRIMARY KEY DEFAULT gen_random_uuid(),
	verkauf_id				UUID NOT NULL REFERENCES tb_verkauf(id),
	produkt_id				UUID NOT NULL REFERENCES tb_produkt(id),
	menge					INT NOT NULL CHECK (menge > 0),
	einzelpreis				NUMERIC(10, 2) NOT NULL,
	kreuz_montiert			BOOLEAN NOT NULL DEFAULT false, /* TODO: Wie Preisempfehlung für Kreuz geben?)*/
	hoehe_cm				INT NOT NULL
);

-- Gäste lesen, nur Admins und Mitarbeitende schreiben (fn_darf_aendern()).
ALTER TABLE TB_POSITION ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Positionen lesen für Angemeldete" ON TB_POSITION
	FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "Positionen anlegen für Mitarbeitende und Admins" ON TB_POSITION
	FOR INSERT WITH CHECK (fn_darf_aendern());
CREATE POLICY "Positionen ändern für Mitarbeitende und Admins" ON TB_POSITION
	FOR UPDATE USING (fn_darf_aendern()) WITH CHECK (fn_darf_aendern());
CREATE POLICY "Positionen löschen für Mitarbeitende und Admins" ON TB_POSITION
	FOR DELETE USING (fn_darf_aendern());
