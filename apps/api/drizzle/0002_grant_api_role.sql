GRANT USAGE ON SCHEMA public TO kala_app;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON users, sessions, accounts, verifications, businesses, memberships, invitations TO kala_app;--> statement-breakpoint
-- La API no puede cambiar precios ni darse planes o extras: eso lo hacen los comandos.
GRANT SELECT ON catalog_items, catalog_prices, business_addons TO kala_app;--> statement-breakpoint
GRANT SELECT, INSERT ON subscriptions TO kala_app;
