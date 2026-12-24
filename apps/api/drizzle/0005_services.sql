CREATE TABLE "services" (
	"business_id" text NOT NULL,
	"id" uuid NOT NULL,
	"name" text NOT NULL,
	"category" text,
	"duration_minutes" integer NOT NULL,
	"price" numeric(12, 2),
	"is_active" boolean NOT NULL,
	"is_bookable_online" boolean NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "services_business_id_id_pk" PRIMARY KEY("business_id","id"),
	CONSTRAINT "services_duration_minutes_check" CHECK ("services"."duration_minutes" > 0),
	CONSTRAINT "services_price_check" CHECK ("services"."price" >= 0)
);
--> statement-breakpoint
ALTER TABLE "services" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "services" ADD CONSTRAINT "services_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE POLICY "services_own_business" ON "services" AS PERMISSIVE FOR ALL TO "kala_app" USING (business_id = current_setting('app.business_id', true)) WITH CHECK (business_id = current_setting('app.business_id', true));--> statement-breakpoint
-- Sin DELETE: un servicio se desactiva, porque los turnos lo siguen usando.
GRANT SELECT, INSERT, UPDATE ON services TO kala_app;
