-- La API usa este rol para que RLS se aplique. El login se habilita aparte, con db:role.
DO $$ BEGIN
	IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'kala_app') THEN
		CREATE ROLE kala_app;
	END IF;
END $$;
