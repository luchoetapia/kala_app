ALTER TABLE "stock_movements" ADD COLUMN "work_id" uuid;--> statement-breakpoint
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_work_fk" FOREIGN KEY ("business_id","work_id") REFERENCES "public"."works"("business_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "stock_movements_business_id_work_id_idx" ON "stock_movements" USING btree ("business_id","work_id");--> statement-breakpoint
-- De un movimiento se cambia solo su trabajo, cuando se reagrupan los servicios del turno.
GRANT UPDATE (work_id) ON stock_movements TO kala_app;
