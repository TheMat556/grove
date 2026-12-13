-- Abschluss-Markierung für das Anfrage-Journal: Ein Schlüssel wird vor dem
-- Write beansprucht (abgeschlossen = false) und erst danach abgeschlossen.
-- Ein zweiter Aufruf mit demselben Schlüssel kann so "läuft noch" von
-- "bereits ausgeführt" unterscheiden – vorher meldete er fälschlich Erfolg,
-- auch wenn der erste Write noch lief oder vor dem Schreiben abbrach.
ALTER TABLE TB_ANFRAGE_JOURNAL
	ADD COLUMN IF NOT EXISTS abgeschlossen BOOLEAN NOT NULL DEFAULT false;

-- 00059 gab nur SELECT, INSERT, DELETE: Das Abschließen ist ein UPDATE und
-- lief sonst stillschweigend ins Leere (Schlüssel bliebe ewig "läuft").
GRANT UPDATE ON public.tb_anfrage_journal TO service_role;
