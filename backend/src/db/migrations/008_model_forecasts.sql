-- Latest SARIMAX and XGBoost results, written by ml/live_forecast.py. Safe to run again.
CREATE TABLE IF NOT EXISTS model_forecasts (
    series VARCHAR(20) PRIMARY KEY,
    result JSONB NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
