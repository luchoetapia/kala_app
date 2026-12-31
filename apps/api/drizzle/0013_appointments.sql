CREATE TABLE "appointment_items" (
	"business_id" text NOT NULL,
	"id" uuid NOT NULL,
	"appointment_id" uuid NOT NULL,
	"service_id" uuid NOT NULL,
	"professional_id" uuid NOT NULL,
	"start_at" timestamp with time zone NOT NULL,
	"end_at" timestamp with time zone NOT NULL,
	"price" numeric(12, 2),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "appointment_items_business_id_id_pk" PRIMARY KEY("business_id","id"),
	CONSTRAINT "appointment_items_dates_check" CHECK ("appointment_items"."end_at" > "appointment_items"."start_at"),
	CONSTRAINT "appointment_items_price_check" CHECK ("appointment_items"."price" >= 0)
);
--> statement-breakpoint
ALTER TABLE "appointment_items" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "appointments" (
	"business_id" text NOT NULL,
	"id" uuid NOT NULL,
	"client_id" uuid,
	"start_at" timestamp with time zone NOT NULL,
	"end_at" timestamp with time zone NOT NULL,
	"status" text NOT NULL,
	"source" text NOT NULL,
	"notes" text,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "appointments_business_id_id_pk" PRIMARY KEY("business_id","id"),
	CONSTRAINT "appointments_dates_check" CHECK ("appointments"."end_at" > "appointments"."start_at"),
	CONSTRAINT "appointments_status_check" CHECK ("appointments"."status" in ('pending', 'confirmed', 'completed', 'cancelled', 'absent')),
	CONSTRAINT "appointments_source_check" CHECK ("appointments"."source" in ('panel', 'online', 'ai', 'walk_in')),
	CONSTRAINT "appointments_client_check" CHECK ("appointments"."client_id" is not null or "appointments"."source" = 'walk_in')
);
--> statement-breakpoint
ALTER TABLE "appointments" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "appointment_items" ADD CONSTRAINT "appointment_items_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "appointment_items" ADD CONSTRAINT "appointment_items_appointment_fk" FOREIGN KEY ("business_id","appointment_id") REFERENCES "public"."appointments"("business_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "appointment_items" ADD CONSTRAINT "appointment_items_service_fk" FOREIGN KEY ("business_id","service_id") REFERENCES "public"."services"("business_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "appointment_items" ADD CONSTRAINT "appointment_items_professional_fk" FOREIGN KEY ("business_id","professional_id") REFERENCES "public"."professionals"("business_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_client_fk" FOREIGN KEY ("business_id","client_id") REFERENCES "public"."clients"("business_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "appointment_items_business_id_professional_id_start_at_idx" ON "appointment_items" USING btree ("business_id","professional_id","start_at");--> statement-breakpoint
CREATE INDEX "appointment_items_business_id_appointment_id_idx" ON "appointment_items" USING btree ("business_id","appointment_id");--> statement-breakpoint
CREATE INDEX "appointments_business_id_start_at_idx" ON "appointments" USING btree ("business_id","start_at");--> statement-breakpoint
CREATE INDEX "appointments_business_id_client_id_idx" ON "appointments" USING btree ("business_id","client_id");--> statement-breakpoint
CREATE POLICY "appointment_items_own_business" ON "appointment_items" AS PERMISSIVE FOR ALL TO "kala_app" USING (business_id = current_setting('app.business_id', true)) WITH CHECK (business_id = current_setting('app.business_id', true));--> statement-breakpoint
CREATE POLICY "appointments_own_business" ON "appointments" AS PERMISSIVE FOR ALL TO "kala_app" USING (business_id = current_setting('app.business_id', true)) WITH CHECK (business_id = current_setting('app.business_id', true));--> statement-breakpoint
-- Sin DELETE en turnos: se cancelan. Los servicios de un turno sí se quitan al editarlo.
GRANT SELECT, INSERT, UPDATE ON appointments TO kala_app;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON appointment_items TO kala_app;
