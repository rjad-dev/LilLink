CREATE TABLE "click_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_id" uuid NOT NULL,
	"url_id" uuid NOT NULL,
	"visitor_hash" varchar NOT NULL,
	"country" varchar,
	"device_type" varchar NOT NULL,
	"browser" varchar NOT NULL,
	"operating_system" varchar NOT NULL,
	"referrer" text,
	"clicked_at" timestamp with time zone NOT NULL,
	CONSTRAINT "click_events_event_id_unique" UNIQUE("event_id")
);
--> statement-breakpoint
ALTER TABLE "click_events" ADD CONSTRAINT "click_events_url_id_links_id_fk" FOREIGN KEY ("url_id") REFERENCES "public"."links"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "click_events_url_id_idx" ON "click_events" USING btree ("url_id");