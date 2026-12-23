CREATE TABLE "environment" (
	"only_row" boolean PRIMARY KEY DEFAULT true NOT NULL,
	"name" text NOT NULL,
	CONSTRAINT "environment_only_row" CHECK ("environment"."only_row"),
	CONSTRAINT "environment_name" CHECK ("environment"."name" in ('production', 'development', 'test'))
);
