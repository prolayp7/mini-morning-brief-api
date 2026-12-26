-- CreateTable
CREATE TABLE "watchlist_instruments" (
    "watchlist_id" INTEGER NOT NULL,
    "instrument_id" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "watchlist_instruments_pkey" PRIMARY KEY ("watchlist_id","instrument_id")
);

-- CreateIndex
CREATE INDEX "watchlist_instruments_instrument_id_idx" ON "watchlist_instruments"("instrument_id");

-- CreateIndex
CREATE INDEX "daily_market_data_date_instrument_id_idx" ON "daily_market_data"("date", "instrument_id");

-- AddForeignKey
ALTER TABLE "watchlist_instruments" ADD CONSTRAINT "watchlist_instruments_watchlist_id_fkey" FOREIGN KEY ("watchlist_id") REFERENCES "watchlists"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "watchlist_instruments" ADD CONSTRAINT "watchlist_instruments_instrument_id_fkey" FOREIGN KEY ("instrument_id") REFERENCES "instruments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "daily_market_data" ADD CONSTRAINT "daily_market_data_instrument_id_fkey" FOREIGN KEY ("instrument_id") REFERENCES "instruments"("id") ON DELETE CASCADE ON UPDATE CASCADE;
