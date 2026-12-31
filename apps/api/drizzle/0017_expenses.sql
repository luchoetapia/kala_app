CREATE TABLE "expense_categories" (
	"business_id" text NOT NULL,
	"id" uuid NOT NULL,
	"name" text NOT NULL,
	"position" integer NOT NULL,
	"is_system" boolean NOT NULL,
	"is_active" boolean NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "expense_categories_business_id_id_pk" PRIMARY KEY("business_id","id")
);
--> statement-breakpoint
ALTER TABLE "expense_categories" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "expenses" (
	"business_id" text NOT NULL,
	"id" uuid NOT NULL,
	"category_id" uuid NOT NULL,
	"recurring_expense_id" uuid,
	"period" text,
	"description" text NOT NULL,
	"amount" numeric(12, 2) NOT NULL,
	"status" text NOT NULL,
	"due_on" date,
	"paid_on" date,
	"method" text,
	"source" text NOT NULL,
	"created_by" text,
	"voided_at" timestamp with time zone,
	"voided_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "expenses_business_id_id_pk" PRIMARY KEY("business_id","id"),
	CONSTRAINT "expenses_recurring_expense_period_key" UNIQUE("business_id","recurring_expense_id","period"),
	CONSTRAINT "expenses_amount_check" CHECK ("expenses"."amount" > 0),
	CONSTRAINT "expenses_status_check" CHECK (("expenses"."status" = 'pending' and "expenses"."due_on" is not null and "expenses"."paid_on" is null and "expenses"."method" is null) or ("expenses"."status" = 'paid' and "expenses"."paid_on" is not null and "expenses"."method" is not null))
);
--> statement-breakpoint
ALTER TABLE "expenses" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "recurring_expenses" (
	"business_id" text NOT NULL,
	"id" uuid NOT NULL,
	"category_id" uuid NOT NULL,
	"description" text NOT NULL,
	"estimated_amount" numeric(12, 2) NOT NULL,
	"day_of_month" smallint NOT NULL,
	"is_active" boolean NOT NULL,
	"next_month" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "recurring_expenses_business_id_id_pk" PRIMARY KEY("business_id","id"),
	CONSTRAINT "recurring_expenses_amount_check" CHECK ("recurring_expenses"."estimated_amount" > 0),
	CONSTRAINT "recurring_expenses_day_check" CHECK ("recurring_expenses"."day_of_month" between 1 and 31)
);
--> statement-breakpoint
ALTER TABLE "recurring_expenses" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "expense_categories" ADD CONSTRAINT "expense_categories_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_voided_by_users_id_fk" FOREIGN KEY ("voided_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_category_fk" FOREIGN KEY ("business_id","category_id") REFERENCES "public"."expense_categories"("business_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_recurring_expense_fk" FOREIGN KEY ("business_id","recurring_expense_id") REFERENCES "public"."recurring_expenses"("business_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recurring_expenses" ADD CONSTRAINT "recurring_expenses_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recurring_expenses" ADD CONSTRAINT "recurring_expenses_category_fk" FOREIGN KEY ("business_id","category_id") REFERENCES "public"."expense_categories"("business_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "expenses_business_id_paid_on_idx" ON "expenses" USING btree ("business_id","paid_on");--> statement-breakpoint
CREATE INDEX "expenses_business_id_due_on_idx" ON "expenses" USING btree ("business_id","due_on");--> statement-breakpoint
CREATE POLICY "expense_categories_own_business" ON "expense_categories" AS PERMISSIVE FOR ALL TO "kala_app" USING (business_id = current_setting('app.business_id', true)) WITH CHECK (business_id = current_setting('app.business_id', true));--> statement-breakpoint
CREATE POLICY "expenses_own_business" ON "expenses" AS PERMISSIVE FOR ALL TO "kala_app" USING (business_id = current_setting('app.business_id', true)) WITH CHECK (business_id = current_setting('app.business_id', true));--> statement-breakpoint
CREATE POLICY "recurring_expenses_own_business" ON "recurring_expenses" AS PERMISSIVE FOR ALL TO "kala_app" USING (business_id = current_setting('app.business_id', true)) WITH CHECK (business_id = current_setting('app.business_id', true));--> statement-breakpoint
-- Sin DELETE: los gastos se anulan; las categorías y los gastos fijos se desactivan.
GRANT SELECT, INSERT, UPDATE ON expense_categories, recurring_expenses, expenses TO kala_app;--> statement-breakpoint
-- Las categorías iniciales de los negocios que ya existen. Los nuevos las reciben al crearse.
INSERT INTO expense_categories (business_id, id, name, position, is_system, is_active)
SELECT businesses.id, gen_random_uuid(), initial.name, initial.position, initial.name = 'Insumos', true
FROM businesses
CROSS JOIN (VALUES
	(1, 'Alquiler'), (2, 'Servicios (luz, gas, internet)'), (3, 'Sueldos'), (4, 'Insumos'), (5, 'Herramientas'), (6, 'Otros')
) AS initial (position, name);
