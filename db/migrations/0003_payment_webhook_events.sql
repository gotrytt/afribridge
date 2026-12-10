-- Preserve webhook-level idempotency while allowing later async payment events.
CREATE TABLE IF NOT EXISTS payment_webhook_events (
 provider_event_id text PRIMARY KEY,
 payment_transaction_id uuid REFERENCES payment_transactions(id) ON DELETE SET NULL,
 event_type text NOT NULL,
 received_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS payment_webhook_events_received_idx ON payment_webhook_events(received_at DESC);
