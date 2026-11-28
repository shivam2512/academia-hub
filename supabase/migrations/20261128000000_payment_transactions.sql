-- ============================================================
-- PAYMENT TRANSACTIONS TABLE
-- Records every ICICI IPG payment attempt and its outcome.
-- ============================================================

CREATE TABLE IF NOT EXISTS public.payment_transactions (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id       UUID NOT NULL REFERENCES public.student_invoices(id) ON DELETE CASCADE,
  user_id          UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  tenant_id        UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE
                   DEFAULT 'a0000000-0000-0000-0000-000000000001',
  amount           NUMERIC(12,2) NOT NULL,
  currency         TEXT NOT NULL DEFAULT 'INR',
  -- ICICI IPG fields
  merchant_ref_no  TEXT UNIQUE NOT NULL,          -- our order ID sent to ICICI
  icici_ref_no     TEXT,                           -- ICICI transaction / approval number
  payment_mode     TEXT,                           -- CREDIT_CARD, DEBIT_CARD, NET_BANKING, UPI …
  bank_name        TEXT,
  status           TEXT NOT NULL DEFAULT 'pending',-- pending | success | failure | cancelled
  failure_reason   TEXT,
  raw_response     JSONB,                          -- full ICICI response for audit
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.payment_transactions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "admins view all payments"
  ON public.payment_transactions FOR SELECT
  USING (public.is_admin_or_super(auth.uid()));

CREATE POLICY "students view own payments"
  ON public.payment_transactions FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "service role insert payments"
  ON public.payment_transactions FOR INSERT
  WITH CHECK (true);

CREATE POLICY "service role update payments"
  ON public.payment_transactions FOR UPDATE
  USING (true);

CREATE INDEX IF NOT EXISTS idx_payment_transactions_invoice   ON public.payment_transactions(invoice_id);
CREATE INDEX IF NOT EXISTS idx_payment_transactions_user      ON public.payment_transactions(user_id);
CREATE INDEX IF NOT EXISTS idx_payment_transactions_tenant    ON public.payment_transactions(tenant_id);
CREATE INDEX IF NOT EXISTS idx_payment_transactions_merchant_ref ON public.payment_transactions(merchant_ref_no);

CREATE TRIGGER trg_payment_transactions_updated_at
  BEFORE UPDATE ON public.payment_transactions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
