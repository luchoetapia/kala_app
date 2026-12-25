CREATE TABLE "professional_schedules" (
	"business_id" text NOT NULL,
	"id" uuid DEFAULT gen_random_uuid() NOT NULL,
	"professional_id" uuid NOT NULL,
	"weekday" smallint NOT NULL,
	"start_time" time NOT NULL,
	"end_time" time NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "professional_schedules_business_id_id_pk" PRIMARY KEY("business_id","id"),
	CONSTRAINT "professional_schedules_weekday_check" CHECK ("professional_schedules"."weekday" between 1 and 7),
	CONSTRAINT "professional_schedules_time_check" CHECK ("professional_schedules"."end_time" > "professional_schedules"."start_time")
);
--> statement-breakpoint
ALTER TABLE "professional_schedules" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "time_off" (
	"business_id" text NOT NULL,
	"id" uuid NOT NULL,
	"professional_id" uuid,
	"start_at" timestamp with time zone NOT NULL,
	"end_at" timestamp with time zone NOT NULL,
	"reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "time_off_business_id_id_pk" PRIMARY KEY("business_id","id"),
	CONSTRAINT "time_off_dates_check" CHECK ("time_off"."end_at" > "time_off"."start_at")
);
--> statement-breakpoint
ALTER TABLE "time_off" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "professional_schedules" ADD CONSTRAINT "professional_schedules_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "professional_schedules" ADD CONSTRAINT "professional_schedules_professional_fk" FOREIGN KEY ("business_id","professional_id") REFERENCES "public"."professionals"("business_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "time_off" ADD CONSTRAINT "time_off_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "time_off" ADD CONSTRAINT "time_off_professional_fk" FOREIGN KEY ("business_id","professional_id") REFERENCES "public"."professionals"("business_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "professional_schedules_business_id_professional_id_idx" ON "professional_schedules" USING btree ("business_id","professional_id");--> statement-breakpoint
CREATE INDEX "time_off_business_id_start_at_idx" ON "time_off" USING btree ("business_id","start_at");--> statement-breakpoint
CREATE POLICY "professional_schedules_own_business" ON "professional_schedules" AS PERMISSIVE FOR ALL TO "kala_app" USING (business_id = current_setting('app.business_id', true)) WITH CHECK (business_id = current_setting('app.business_id', true));--> statement-breakpoint
CREATE POLICY "time_off_own_business" ON "time_off" AS PERMISSIVE FOR ALL TO "kala_app" USING (business_id = current_setting('app.business_id', true)) WITH CHECK (business_id = current_setting('app.business_id', true));--> statement-breakpoint
-- El horario se reemplaza entero y una ausencia se puede suspender, por eso llevan DELETE.
GRANT SELECT, INSERT, DELETE ON professional_schedules TO kala_app;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON time_off TO kala_app;
