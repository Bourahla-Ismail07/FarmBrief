CREATE TABLE farmers (
  id            SERIAL PRIMARY KEY,
  name          TEXT NOT NULL,
  telegram_chat_id TEXT NOT NULL UNIQUE,
  language      TEXT NOT NULL DEFAULT 'en' CHECK (language IN ('en','fr','ar')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE plots (
  id              SERIAL PRIMARY KEY,
  farmer_id       INTEGER NOT NULL REFERENCES farmers(id) ON DELETE CASCADE,
  crop            TEXT NOT NULL,
  lat             DOUBLE PRECISION NOT NULL,
  lon             DOUBLE PRECISION NOT NULL,
  planting_date   DATE NOT NULL,
  active          BOOLEAN NOT NULL DEFAULT true,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE advisory_history (
  id                SERIAL PRIMARY KEY,
  plot_id           INTEGER NOT NULL REFERENCES plots(id) ON DELETE CASCADE,
  advisory_date     DATE NOT NULL,
  irrigation_mm     NUMERIC(6,2),
  irrigation_status TEXT,
  et0               NUMERIC(6,2),
  kc                NUMERIC(4,2),
  raw_engine_response JSONB,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (plot_id, advisory_date)
);

CREATE INDEX idx_plots_active ON plots(active);
CREATE INDEX idx_advisory_history_date ON advisory_history(advisory_date);