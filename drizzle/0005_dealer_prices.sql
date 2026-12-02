CREATE TABLE "dealer_prices" (
	"id" serial PRIMARY KEY NOT NULL,
	"dealer_id" integer NOT NULL,
	"model" text NOT NULL,
	"variant" text NOT NULL,
	"fuel" text NOT NULL,
	"transmission" text NOT NULL,
	"ex_showroom_paise" bigint NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "dealer_prices_version" UNIQUE("dealer_id","model","variant","fuel","transmission")
);
--> statement-breakpoint
ALTER TABLE "dealers" ADD COLUMN "price_token" text;--> statement-breakpoint
ALTER TABLE "dealer_prices" ADD CONSTRAINT "dealer_prices_dealer_id_dealers_id_fk" FOREIGN KEY ("dealer_id") REFERENCES "public"."dealers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dealers" ADD CONSTRAINT "dealers_price_token_unique" UNIQUE("price_token");