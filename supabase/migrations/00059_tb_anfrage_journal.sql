-- Ein Schlüssel wird vor dem Write beansprucht (abgeschlossen = false) und
-- erst nach Erfolg abgeschlossen. So unterscheidet ein Replay "läuft" von
-- "erledigt". Bei Fehlern wird er wieder gelöscht, damit ein Retry möglich ist;
-- dasselbe Löschen räumt gelegentlich Schlüssel ab, die älter als 30 Tage sind.
CREATE TABLE TB_ANFRAGE_JOURNAL (
	schluessel		TEXT PRIMARY KEY,
	erstellt_am		TIMESTAMPTZ NOT NULL DEFAULT now(),
	abgeschlossen	BOOLEAN NOT NULL DEFAULT false
);

-- Zugriff nur über den Service-Role-Client (Server Actions, lib/supabase/admin).
-- RLS ohne Policies sperrt anon/authenticated über die API vollständig aus.
-- Der Grant ist explizit, weil neuere Supabase-Projekte Tabellen nicht mehr
-- automatisch exponieren (always-revoked default).
ALTER TABLE TB_ANFRAGE_JOURNAL ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.tb_anfrage_journal TO service_role;
