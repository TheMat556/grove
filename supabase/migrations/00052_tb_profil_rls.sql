-- Row Level Security für tb_profil. Bislang verließ sich die App auf die
-- Server-Action-Guards (profile/actions.ts) – jeder mit gültigem JWT konnte
-- aber direkt via Supabase-API tb_profil schreiben (z. B. rolle='admin').
-- Die Policies spiegeln genau die App-Regel: jederzeit lesbar für
-- angemeldete Nutzer, ändern darf man nur das eigene Profil oder als Admin.
-- Andere Tabellen folgen (das Muster hier gilt entsprechend).

ALTER TABLE tb_profil ENABLE ROW LEVEL SECURITY;

-- Admin-Prüfung als SECURITY DEFINER, damit der EXISTS-Check auf tb_profil
-- selbst nicht rekursiv die eigene Policy triggert.
CREATE OR REPLACE FUNCTION fn_ist_admin() RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
    SELECT EXISTS (
        SELECT 1 FROM tb_profil
        WHERE id = auth.uid() AND rolle = 'admin'
    );
$$;

CREATE POLICY "Profile lesen für Authentifizierte" ON tb_profil
    FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "Profil anlegen nur selbst oder Admin" ON tb_profil
    FOR INSERT WITH CHECK (id = auth.uid() OR fn_ist_admin());

CREATE POLICY "Profil ändern nur selbst oder Admin" ON tb_profil
    FOR UPDATE USING (id = auth.uid() OR fn_ist_admin())
    WITH CHECK (id = auth.uid() OR fn_ist_admin());

-- Rollenwechsel nur als Admin: die Policy oben erlaubt jedem das Aktualisieren
-- der eigenen Zeile – ohne diesen Guard könnte sich jeder per API selbst
-- befördern. auth.uid() IS NULL gilt für den Service-Role-Client (Profil-
-- Anlegen in lib/data/profil.ts setzt die Rolle nach dem Auth-Insert); anon
-- kommt über RLS gar nicht erst zum UPDATE.
CREATE OR REPLACE FUNCTION fn_rolle_nur_admin() RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
	IF NEW.rolle <> OLD.rolle
		AND auth.uid() IS NOT NULL
		AND NOT fn_ist_admin() THEN
		RAISE EXCEPTION 'Rolle darf nur von einem Admin geändert werden.';
	END IF;
	RETURN NEW;
END;
$$;

CREATE TRIGGER trg_rolle_nur_admin
	BEFORE UPDATE ON tb_profil
	FOR EACH ROW
	EXECUTE FUNCTION fn_rolle_nur_admin();
