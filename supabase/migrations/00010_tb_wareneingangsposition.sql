CREATE TABLE TB_WARENEINGANGSPOSITION (
	id					UUID PRIMARY KEY DEFAULT gen_random_uuid(),
	wareneingang_id		UUID NOT NULL REFERENCES tb_wareneingang(id),
	produkt_id			UUID NOT NULL REFERENCES tb_produkt(id),
	menge				INT NOT NULL CHECK (menge > 0)
);

-- Gäste lesen, nur Admins und Mitarbeitende schreiben (fn_darf_aendern()).
ALTER TABLE TB_WARENEINGANGSPOSITION ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Wareneingangspositionen lesen für Angemeldete" ON TB_WARENEINGANGSPOSITION
	FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "Wareneingangspositionen anlegen für Mitarbeitende und Admins" ON TB_WARENEINGANGSPOSITION
	FOR INSERT WITH CHECK (fn_darf_aendern());
CREATE POLICY "Wareneingangspositionen ändern für Mitarbeitende und Admins" ON TB_WARENEINGANGSPOSITION
	FOR UPDATE USING (fn_darf_aendern()) WITH CHECK (fn_darf_aendern());
CREATE POLICY "Wareneingangspositionen löschen für Mitarbeitende und Admins" ON TB_WARENEINGANGSPOSITION
	FOR DELETE USING (fn_darf_aendern());
