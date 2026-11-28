/**
 * /payment/pay
 * Student-facing "Pay Now" page.
 * Rendered either when the student navigates to their invoice dashboard
 * or via a link shared by the admin.
 *
 * Flow:
 *   1.  Page loads → calls initiatePayment server action.
 *   2.  Server returns encRequest + paymentUrl + merchantId.
 *   3.  We render a hidden form and auto-submit it → browser redirects to ICICI.
 *   4.  After payment ICICI redirects to /payment/return.
 */

import { createFileRoute, useSearch } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import { initiatePayment } from "@/actions/payment";
import { Loader2, ShieldCheck } from "lucide-react";

const searchSchema = z.object({
  invoiceId: z.string().uuid(),
  amount:    z.coerce.number().positive(),
  userId:    z.string().uuid(),
});

export const Route = createFileRoute("/payment/pay")({
  validateSearch: (search) => searchSchema.parse(search),
  component: PayPage,
});

function PayPage() {
  const { invoiceId, amount, userId } = useSearch({ from: "/payment/pay" });
  const formRef  = useRef<HTMLFormElement>(null);
  const [state, setState] = useState<"loading" | "submitting" | "error">("loading");
  const [errorMsg, setErrorMsg] = useState("");
  const [formData, setFormData] = useState<{ encRequest: string; paymentUrl: string; merchantId: string } | null>(null);

  useEffect(() => {
    initiatePayment({ data: { invoiceId, amount, userId } })
      .then((res) => {
        setFormData({ encRequest: res.encRequest, paymentUrl: res.paymentUrl, merchantId: res.merchantId });
        setState("submitting");
      })
      .catch((err) => {
        setErrorMsg(err?.message ?? "Failed to initiate payment");
        setState("error");
      });
  }, [invoiceId, amount, userId]);

  // Auto-submit form once we have the payload
  useEffect(() => {
    if (state === "submitting" && formRef.current) {
      formRef.current.submit();
    }
  }, [state]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-900 to-slate-800 p-6">
      <div className="bg-white rounded-2xl shadow-2xl p-8 max-w-sm w-full text-center space-y-5">
        <div className="flex items-center justify-center gap-2">
          <ShieldCheck className="h-8 w-8 text-primary" />
          <span className="text-xl font-bold">Secure Payment</span>
        </div>

        <p className="text-muted-foreground text-sm">
          You are about to pay <span className="font-bold text-foreground">₹{amount.toLocaleString()}</span> towards your course fee.
        </p>

        {state === "error" ? (
          <div className="text-destructive text-sm bg-destructive/10 rounded-lg p-3">
            {errorMsg}
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <p className="text-sm text-muted-foreground">
              {state === "loading" ? "Preparing your payment…" : "Redirecting to ICICI Bank…"}
            </p>
          </div>
        )}

        <p className="text-xs text-muted-foreground">
          Powered by ICICI Payment Gateway &nbsp;·&nbsp; 256-bit SSL encrypted
        </p>

        {/* Hidden ICICI IPG form — auto-submitted */}
        {formData && (
          <form ref={formRef} method="POST" action={formData.paymentUrl} className="hidden">
            <input type="hidden" name="encRequest"   value={formData.encRequest} />
            <input type="hidden" name="access_code"  value={formData.merchantId} />
          </form>
        )}
      </div>
    </div>
  );
}
