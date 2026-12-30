CREATE TABLE "clients" (
	"business_id" text NOT NULL,
	"id" uuid NOT NULL,
	"name" text NOT NULL,
	"phone" text,
	"email" text,
	"birth_day" smallint,
	"birth_month" smallint,
	"notes" text,
	"custom_values" jsonb NOT NULL,
	"accepts_reminders" boolean NOT NULL,
	"is_archived" boolean NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "clients_business_id_id_pk" PRIMARY KEY("business_id","id"),
	CONSTRAINT "clients_birthday_check" CHECK (("clients"."birth_day" is null) = ("clients"."birth_month" is null))
);
--> statement-breakpoint
ALTER TABLE "clients" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "custom_fields" (
	"business_id" text NOT NULL,
	"id" uuid NOT NULL,
	"applies_to" text NOT NULL,
	"label" text NOT NULL,
	"type" text NOT NULL,
	"options" jsonb NOT NULL,
	"unit" text,
	"position" integer NOT NULL,
	"is_sensitive" boolean NOT NULL,
	"is_active" boolean NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "custom_fields_business_id_id_pk" PRIMARY KEY("business_id","id"),
	CONSTRAINT "custom_fields_applies_to_check" CHECK ("custom_fields"."applies_to" in ('client', 'work'))
);
--> statement-breakpoint
ALTER TABLE "custom_fields" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "clients" ADD CONSTRAINT "clients_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "custom_fields" ADD CONSTRAINT "custom_fields_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "clients_business_id_created_at_idx" ON "clients" USING btree ("business_id","created_at");--> statement-breakpoint
CREATE POLICY "clients_own_business" ON "clients" AS PERMISSIVE FOR ALL TO "kala_app" USING (business_id = current_setting('app.business_id', true)) WITH CHECK (business_id = current_setting('app.business_id', true));--> statement-breakpoint
CREATE POLICY "custom_fields_own_business" ON "custom_fields" AS PERMISSIVE FOR ALL TO "kala_app" USING (business_id = current_setting('app.business_id', true)) WITH CHECK (business_id = current_setting('app.business_id', true));--> statement-breakpoint
-- Con DELETE: un campo sin usar y un cliente sin historial se pueden borrar.
GRANT SELECT, INSERT, UPDATE, DELETE ON custom_fields, clients TO kala_app;
