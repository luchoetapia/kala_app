CREATE TABLE "work_photos" (
	"business_id" text NOT NULL,
	"id" uuid NOT NULL,
	"work_id" uuid NOT NULL,
	"path" text NOT NULL,
	"kind" text NOT NULL,
	"position" smallint NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "work_photos_business_id_id_pk" PRIMARY KEY("business_id","id"),
	CONSTRAINT "work_photos_kind_check" CHECK ("work_photos"."kind" in ('before', 'after', 'other'))
);
--> statement-breakpoint
ALTER TABLE "work_photos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "works" (
	"business_id" text NOT NULL,
	"id" uuid NOT NULL,
	"appointment_id" uuid NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "works_business_id_id_pk" PRIMARY KEY("business_id","id")
);
--> statement-breakpoint
ALTER TABLE "works" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "appointment_items" ADD COLUMN "work_id" uuid;--> statement-breakpoint
ALTER TABLE "appointment_items" ADD COLUMN "commission_pct" numeric(5, 2);--> statement-breakpoint
ALTER TABLE "appointment_items" ADD COLUMN "commission_amount" numeric(12, 2);--> statement-breakpoint
ALTER TABLE "work_photos" ADD CONSTRAINT "work_photos_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "work_photos" ADD CONSTRAINT "work_photos_work_fk" FOREIGN KEY ("business_id","work_id") REFERENCES "public"."works"("business_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "works" ADD CONSTRAINT "works_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "works" ADD CONSTRAINT "works_appointment_fk" FOREIGN KEY ("business_id","appointment_id") REFERENCES "public"."appointments"("business_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "work_photos_business_id_work_id_idx" ON "work_photos" USING btree ("business_id","work_id");--> statement-breakpoint
CREATE INDEX "works_business_id_appointment_id_idx" ON "works" USING btree ("business_id","appointment_id");--> statement-breakpoint
ALTER TABLE "appointment_items" ADD CONSTRAINT "appointment_items_work_fk" FOREIGN KEY ("business_id","work_id") REFERENCES "public"."works"("business_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "appointment_items" ADD CONSTRAINT "appointment_items_commission_check" CHECK ("appointment_items"."commission_pct" between 0 and 100 and "appointment_items"."commission_amount" >= 0);--> statement-breakpoint
CREATE POLICY "work_photos_own_business" ON "work_photos" AS PERMISSIVE FOR ALL TO "kala_app" USING (business_id = current_setting('app.business_id', true)) WITH CHECK (business_id = current_setting('app.business_id', true));--> statement-breakpoint
CREATE POLICY "works_own_business" ON "works" AS PERMISSIVE FOR ALL TO "kala_app" USING (business_id = current_setting('app.business_id', true)) WITH CHECK (business_id = current_setting('app.business_id', true));--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON works, work_photos TO kala_app;
