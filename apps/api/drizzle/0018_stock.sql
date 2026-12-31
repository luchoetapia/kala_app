CREATE TABLE "products" (
	"business_id" text NOT NULL,
	"id" uuid NOT NULL,
	"name" text NOT NULL,
	"tracking" text NOT NULL,
	"unit" text,
	"stock_actual" numeric(12, 2) NOT NULL,
	"open_count" integer NOT NULL,
	"stock_min" numeric(12, 2),
	"last_unit_cost" numeric(14, 4),
	"is_active" boolean NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "products_business_id_id_pk" PRIMARY KEY("business_id","id"),
	CONSTRAINT "products_unit_check" CHECK (("products"."tracking" = 'container') = ("products"."unit" is null)),
	CONSTRAINT "products_open_count_check" CHECK ("products"."tracking" = 'container' or "products"."open_count" = 0)
);
--> statement-breakpoint
ALTER TABLE "products" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "purchases" (
	"business_id" text NOT NULL,
	"id" uuid NOT NULL,
	"product_id" uuid NOT NULL,
	"supplier_id" uuid,
	"quantity" numeric(12, 2) NOT NULL,
	"total_cost" numeric(12, 2) NOT NULL,
	"purchased_on" date NOT NULL,
	"source" text NOT NULL,
	"created_by" text,
	"voided_at" timestamp with time zone,
	"voided_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "purchases_business_id_id_pk" PRIMARY KEY("business_id","id"),
	CONSTRAINT "purchases_amounts_check" CHECK ("purchases"."quantity" > 0 and "purchases"."total_cost" > 0)
);
--> statement-breakpoint
ALTER TABLE "purchases" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "stock_movements" (
	"business_id" text NOT NULL,
	"id" uuid NOT NULL,
	"product_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"quantity" numeric(12, 2) NOT NULL,
	"open_quantity" integer NOT NULL,
	"unit_cost" numeric(14, 4),
	"reason" text,
	"note" text,
	"purchase_id" uuid,
	"reverses_id" uuid,
	"occurred_on" date NOT NULL,
	"source" text NOT NULL,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "stock_movements_business_id_id_pk" PRIMARY KEY("business_id","id"),
	CONSTRAINT "stock_movements_reverses_key" UNIQUE("business_id","reverses_id")
);
--> statement-breakpoint
ALTER TABLE "stock_movements" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "suppliers" (
	"business_id" text NOT NULL,
	"id" uuid NOT NULL,
	"name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "suppliers_business_id_id_pk" PRIMARY KEY("business_id","id")
);
--> statement-breakpoint
ALTER TABLE "suppliers" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "expenses" ADD COLUMN "purchase_id" uuid;--> statement-breakpoint
ALTER TABLE "products" ADD CONSTRAINT "products_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchases" ADD CONSTRAINT "purchases_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchases" ADD CONSTRAINT "purchases_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchases" ADD CONSTRAINT "purchases_voided_by_users_id_fk" FOREIGN KEY ("voided_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchases" ADD CONSTRAINT "purchases_product_fk" FOREIGN KEY ("business_id","product_id") REFERENCES "public"."products"("business_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchases" ADD CONSTRAINT "purchases_supplier_fk" FOREIGN KEY ("business_id","supplier_id") REFERENCES "public"."suppliers"("business_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_product_fk" FOREIGN KEY ("business_id","product_id") REFERENCES "public"."products"("business_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_purchase_fk" FOREIGN KEY ("business_id","purchase_id") REFERENCES "public"."purchases"("business_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_reverses_fk" FOREIGN KEY ("business_id","reverses_id") REFERENCES "public"."stock_movements"("business_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "suppliers" ADD CONSTRAINT "suppliers_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "purchases_business_id_product_id_idx" ON "purchases" USING btree ("business_id","product_id","purchased_on");--> statement-breakpoint
CREATE INDEX "stock_movements_business_id_product_id_idx" ON "stock_movements" USING btree ("business_id","product_id","occurred_on");--> statement-breakpoint
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_purchase_fk" FOREIGN KEY ("business_id","purchase_id") REFERENCES "public"."purchases"("business_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_purchase_key" UNIQUE("business_id","purchase_id");--> statement-breakpoint
CREATE POLICY "products_own_business" ON "products" AS PERMISSIVE FOR ALL TO "kala_app" USING (business_id = current_setting('app.business_id', true)) WITH CHECK (business_id = current_setting('app.business_id', true));--> statement-breakpoint
CREATE POLICY "purchases_own_business" ON "purchases" AS PERMISSIVE FOR ALL TO "kala_app" USING (business_id = current_setting('app.business_id', true)) WITH CHECK (business_id = current_setting('app.business_id', true));--> statement-breakpoint
CREATE POLICY "stock_movements_own_business" ON "stock_movements" AS PERMISSIVE FOR ALL TO "kala_app" USING (business_id = current_setting('app.business_id', true)) WITH CHECK (business_id = current_setting('app.business_id', true));--> statement-breakpoint
CREATE POLICY "suppliers_own_business" ON "suppliers" AS PERMISSIVE FOR ALL TO "kala_app" USING (business_id = current_setting('app.business_id', true)) WITH CHECK (business_id = current_setting('app.business_id', true));--> statement-breakpoint
-- Los movimientos no se editan ni se borran. Un insumo sin uso sí se borra, y se lleva su carga inicial.
GRANT SELECT, INSERT, UPDATE ON products, suppliers, purchases TO kala_app;--> statement-breakpoint
GRANT DELETE ON products TO kala_app;--> statement-breakpoint
GRANT SELECT, INSERT ON stock_movements TO kala_app;
