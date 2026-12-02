ALTER TABLE "dealers" DROP CONSTRAINT "dealers_name_city";--> statement-breakpoint
ALTER TABLE "dealers" ADD COLUMN "brand" text DEFAULT 'Tata' NOT NULL;--> statement-breakpoint
ALTER TABLE "requests" ADD COLUMN "make" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "dealers" ADD CONSTRAINT "dealers_name_city_brand" UNIQUE("name","city","brand");