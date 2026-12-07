CREATE TABLE "ai_usage" (
	"owner_id" text NOT NULL,
	"day" text NOT NULL,
	"kind" text NOT NULL,
	"count" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "ai_usage_owner_id_day_kind_pk" PRIMARY KEY("owner_id","day","kind"),
	CONSTRAINT "ai_usage_count_nonnegative" CHECK ("ai_usage"."count" >= 0)
);
--> statement-breakpoint
ALTER TABLE "ai_usage" ADD CONSTRAINT "ai_usage_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;