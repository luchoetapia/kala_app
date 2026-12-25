CREATE TABLE "professionals" (
	"business_id" text NOT NULL,
	"id" uuid NOT NULL,
	"user_id" text,
	"name" text NOT NULL,
	"phone" text,
	"color" text NOT NULL,
	"commission_pct" numeric(5, 2),
	"is_active" boolean NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "professionals_business_id_id_pk" PRIMARY KEY("business_id","id"),
	CONSTRAINT "professionals_business_id_user_id_unique" UNIQUE("business_id","user_id"),
	CONSTRAINT "professionals_commission_pct_check" CHECK ("professionals"."commission_pct" between 0 and 100)
);
--> statement-breakpoint
ALTER TABLE "professionals" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "professionals" ADD CONSTRAINT "professionals_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "professionals" ADD CONSTRAINT "professionals_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE POLICY "professionals_own_business" ON "professionals" AS PERMISSIVE FOR ALL TO "kala_app" USING (business_id = current_setting('app.business_id', true)) WITH CHECK (business_id = current_setting('app.business_id', true));--> statement-breakpoint
-- Sin DELETE: una profesional se desactiva, porque los turnos la siguen usando.
GRANT SELECT, INSERT, UPDATE ON professionals TO kala_app;
