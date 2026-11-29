CREATE TABLE "golf_clubs" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "golf_clubs_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"user_id" integer NOT NULL,
	"name" text NOT NULL,
	"default_caddy_fee" integer NOT NULL,
	"is_default" boolean DEFAULT false NOT NULL,
	"hidden_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "golf_clubs_id_user_id_key" UNIQUE("id","user_id"),
	CONSTRAINT "golf_clubs_name_check" CHECK (length(btrim("golf_clubs"."name")) BETWEEN 1 AND 50),
	CONSTRAINT "golf_clubs_default_caddy_fee_check" CHECK ("golf_clubs"."default_caddy_fee" BETWEEN 1 AND 1000000),
	CONSTRAINT "golf_clubs_hidden_not_default" CHECK (NOT ("golf_clubs"."is_default" AND "golf_clubs"."hidden_at" IS NOT NULL))
);
--> statement-breakpoint
CREATE TABLE "rounds" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "rounds_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"user_id" integer NOT NULL,
	"golf_club_id" integer NOT NULL,
	"played_on" date NOT NULL,
	"slot" smallint NOT NULL,
	"caddy_fee" integer NOT NULL,
	"over_fee" integer DEFAULT 0 NOT NULL,
	"nine_ext_count" smallint DEFAULT 0 NOT NULL,
	"nine_ext_fee" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "rounds_user_date_slot_key" UNIQUE("user_id","played_on","slot"),
	CONSTRAINT "rounds_slot_check" CHECK ("rounds"."slot" BETWEEN 1 AND 3),
	CONSTRAINT "rounds_caddy_fee_check" CHECK ("rounds"."caddy_fee" BETWEEN 1 AND 1000000),
	CONSTRAINT "rounds_over_fee_check" CHECK ("rounds"."over_fee" BETWEEN 0 AND 1000000),
	CONSTRAINT "rounds_nine_ext_count_check" CHECK ("rounds"."nine_ext_count" BETWEEN 0 AND 2),
	CONSTRAINT "rounds_nine_ext_slot1_only" CHECK ("rounds"."slot" = 1 OR "rounds"."nine_ext_count" = 0),
	CONSTRAINT "rounds_nine_ext_fee_consistent" CHECK (("rounds"."nine_ext_count" = 0 AND "rounds"."nine_ext_fee" = 0) OR ("rounds"."nine_ext_count" >= 1 AND "rounds"."nine_ext_fee" BETWEEN 1 AND 1000000))
);
--> statement-breakpoint
ALTER TABLE "golf_clubs" ADD CONSTRAINT "golf_clubs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rounds" ADD CONSTRAINT "rounds_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rounds" ADD CONSTRAINT "rounds_club_user_fk" FOREIGN KEY ("golf_club_id","user_id") REFERENCES "public"."golf_clubs"("id","user_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "golf_clubs_one_default_per_user" ON "golf_clubs" USING btree ("user_id") WHERE "golf_clubs"."is_default";--> statement-breakpoint
CREATE UNIQUE INDEX "golf_clubs_user_visible_name_key" ON "golf_clubs" USING btree ("user_id","name") WHERE "golf_clubs"."hidden_at" IS NULL;--> statement-breakpoint
CREATE INDEX "rounds_golf_club_idx" ON "rounds" USING btree ("golf_club_id","user_id");