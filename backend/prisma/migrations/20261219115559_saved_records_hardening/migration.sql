BEGIN;

LOCK TABLE "saved_weather_records" IN ACCESS EXCLUSIVE MODE;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM "saved_weather_records") THEN
    RAISE EXCEPTION 'saved_records_hardening requires an empty saved_weather_records table';
  END IF;
END
$$;

ALTER TABLE "saved_weather_records"
    ADD COLUMN "contains_provisional_data" BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN "summary" TEXT,
    ADD COLUMN "timezone" TEXT,
    ADD CONSTRAINT "saved_weather_records_date_order" CHECK ("end_date" >= "start_date");

CREATE UNIQUE INDEX "uniq_saved_record_query"
    ON "saved_weather_records" ("latitude", "longitude", "start_date", "end_date", "unit");

COMMIT;
