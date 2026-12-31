ALTER TABLE "appointments" DROP CONSTRAINT "appointments_source_check";--> statement-breakpoint
ALTER TABLE "appointments" DROP CONSTRAINT "appointments_client_check";--> statement-breakpoint
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_source_check" CHECK ("appointments"."source" in ('panel', 'online', 'ai', 'walk_in', 'past'));--> statement-breakpoint
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_client_check" CHECK ("appointments"."client_id" is not null or "appointments"."source" in ('walk_in', 'past'));