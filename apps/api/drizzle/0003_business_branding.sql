ALTER TABLE "businesses" ADD COLUMN "industries" text[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE "businesses" ADD COLUMN "primary_color" text;--> statement-breakpoint
ALTER TABLE "businesses" ADD COLUMN "secondary_color" text;--> statement-breakpoint
ALTER TABLE "businesses" DROP COLUMN "industry";