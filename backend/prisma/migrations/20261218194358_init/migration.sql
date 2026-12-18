-- CreateEnum
CREATE TYPE "temperature_unit" AS ENUM ('CELSIUS', 'FAHRENHEIT');

-- CreateTable
CREATE TABLE "saved_weather_records" (
    "id" UUID NOT NULL,
    "location_name" TEXT NOT NULL,
    "country" TEXT,
    "admin1" TEXT,
    "latitude" DOUBLE PRECISION NOT NULL,
    "longitude" DOUBLE PRECISION NOT NULL,
    "start_date" DATE NOT NULL,
    "end_date" DATE NOT NULL,
    "unit" "temperature_unit" NOT NULL,
    "notes" TEXT,
    "weather_data" JSONB NOT NULL,
    "stats" JSONB,
    "data_source" TEXT NOT NULL DEFAULT 'Open-Meteo',
    "fetched_at" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "saved_weather_records_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "saved_weather_records_created_at_idx" ON "saved_weather_records"("created_at");

-- CreateIndex
CREATE INDEX "saved_weather_records_location_name_idx" ON "saved_weather_records"("location_name");

-- CreateIndex
CREATE INDEX "saved_weather_records_start_date_end_date_idx" ON "saved_weather_records"("start_date", "end_date");
