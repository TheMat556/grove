CREATE TABLE TB_PROFIL (
	id				UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
	name			TEXT NOT NULL,
	-- 'gast': Selbst-Registrierte bis zur Beförderung durch einen Admin (nur lesend).
	rolle			TEXT NOT NULL DEFAULT 'gast' CHECK (rolle IN ('admin', 'mitarbeiter', 'gast')),
	telefon			TEXT,
	aktiv			BOOLEAN NOT NULL DEFAULT true,
	erstellt_am		TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Schreib-Helfer für alle RLS-Policies: angemeldet und keine Gast-Rolle.
-- SECURITY DEFINER, damit der Check auf tb_profil nicht rekursiv die eigenen
-- Policies triggert (Muster wie fn_ist_admin in 00052).
CREATE OR REPLACE FUNCTION fn_darf_aendern() RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
	SELECT EXISTS (
		SELECT 1 FROM tb_profil
		WHERE id = auth.uid() AND rolle IN ('admin', 'mitarbeiter')
	);
$$;
