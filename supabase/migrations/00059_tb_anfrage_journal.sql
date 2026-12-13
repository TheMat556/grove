-- freigebenAnfrage() löscht den Schlüssel wieder, wenn der Write nach dem
-- Beanspruchen fehlschlägt – ein Retry ist dann wieder möglich. Dasselbe
-- Löschen räumt gelegentlich auch Schlüssel ab, die älter als 30 Tage sind
-- (jede Client-Sitzung ist dann längst vorbei) – service_role umgeht RLS.
CREATE TABLE TB_ANFRAGE_JOURNAL (
	schluessel		TEXT PRIMARY KEY,
	erstellt_am		TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Zugriff nur über den Service-Role-Client (Server Actions, lib/supabase/admin).
-- RLS ohne Policies sperrt anon/authenticated über die API vollständig aus.
-- Der Grant ist explizit, weil neuere Supabase-Projekte Tabellen nicht mehr
-- automatisch exponieren (always-revoked default).
ALTER TABLE TB_ANFRAGE_JOURNAL ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, DELETE ON public.tb_anfrage_journal TO service_role;
