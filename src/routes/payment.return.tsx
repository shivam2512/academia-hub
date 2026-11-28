/**
 * /payment/return
 * ICICI redirects the student here after payment (success OR failure).
 * ICICI POSTs encResp in the form body.
 *
 * Because TanStack Start SSR can process the POST body server-side, we:
 *   1.  Call handlePaymentReturn server action with encResp.
 *   2.  Show success/failure UI + offer receipt download on success.
 */

import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { handlePaymentReturn } from "@/actions/payment";
import { generateReceipt } from "@/lib/receipt";
import { supabase } from "@/integrations/supabase/client";
import { CheckCircle2, XCircle, Loader2, Download, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "@tanstack/react-router";

export const Route = createFileRoute("/payment/return")({
  component: PaymentReturnPage,
});

type ResultState = "loading" | "success" | "failure" | "cancelled" | "error";

function PaymentReturnPage() {
  const [resultState, setResultState] = useState<ResultState>("loading");
  const [result, setResult] = useState<Awaited<ReturnType<typeof handlePaymentReturn>> | null>(null);
  const [profile, setProfile] = useState<{ full_name: string | null; email: string | null } | null>(null);

  useEffect(() => {
    // ICICI POSTs encResp — it arrives in the page URL as a hidden POST body.
    // We read it from the submitted form data via a small trick:
    // The browser stores it in document.forms or we use URLSearchParams on the body.
    const encResp =
      new URLSearchParams(window.location.search).get("encResp") ??
      (window as any).__PAYMENT_ENC_RESP__ ?? "";

    if (!encResp) {
      setResultState("error");
      return;
    }

    handlePaymentReturn({ data: { encResp } })
      .then(async (res) => {
        setResult(res);
        setResultState(res.status as ResultState);

        // Fetch profile for receipt
        if (res.userId) {
          const { data: p } = await supabase
            .from("profiles")
            .select("full_name, email")
            .eq("id", res.userId)
            .single();
          setProfile(p ?? null);
        }
      })
      .catch(() => setResultState("error"));
  }, []);

  const handleDownloadReceipt = () => {
    if (!result || !profile) return;
    generateReceipt({
      studentName:   profile.full_name ?? "Student",
      studentEmail:  profile.email    ?? "",
      totalFee:      result.amount,
      paidAmount:    result.amount,
      paymentDate:   new Date().toLocaleDateString("en-IN"),
      status:        "fully_paid",
      paymentMethod: result.paymentMode,
      paymentDetails: result.iciciRefNo ? `Ref: ${result.iciciRefNo}` : undefined,
    });
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-900 to-slate-800 p-6">
      <div className="bg-white rounded-2xl shadow-2xl p-8 max-w-sm w-full text-center space-y-5">
        {resultState === "loading" && (
          <>
            <Loader2 className="h-12 w-12 animate-spin text-primary mx-auto" />
            <p className="text-muted-foreground">Verifying your payment…</p>
          </>
        )}

        {resultState === "success" && (
          <>
            <CheckCircle2 className="h-14 w-14 text-emerald-500 mx-auto" />
            <h2 className="text-xl font-bold text-emerald-700">Payment Successful!</h2>
            <p className="text-muted-foreground text-sm">
              ₹{Number(result?.amount).toLocaleString()} paid successfully via ICICI Bank.
            </p>
            {result?.iciciRefNo && (
              <div className="bg-muted/40 rounded-lg p-3 text-xs font-mono text-left space-y-1">
                <div><span className="text-muted-foreground">ICICI Ref:</span> {result.iciciRefNo}</div>
                {result.merchantRefNo && (
                  <div><span className="text-muted-foreground">Order ID:</span> {result.merchantRefNo}</div>
                )}
                {result.paymentMode && (
                  <div><span className="text-muted-foreground">Mode:</span> {result.paymentMode}</div>
                )}
              </div>
            )}
            <Button
              className="w-full bg-emerald-600 hover:bg-emerald-700 text-white"
              onClick={handleDownloadReceipt}
            >
              <Download className="h-4 w-4 mr-2" /> Download Receipt (PDF)
            </Button>
            <Link to="/app/invoices">
              <Button variant="outline" className="w-full">
                <ArrowLeft className="h-4 w-4 mr-2" /> Back to Dashboard
              </Button>
            </Link>
          </>
        )}

        {(resultState === "failure" || resultState === "cancelled" || resultState === "error") && (
          <>
            <XCircle className="h-14 w-14 text-destructive mx-auto" />
            <h2 className="text-xl font-bold text-destructive">
              {resultState === "cancelled" ? "Payment Cancelled" : "Payment Failed"}
            </h2>
            <p className="text-muted-foreground text-sm">
              {result?.failureReason || "Your payment could not be processed. Please try again."}
            </p>
            {result?.merchantRefNo && (
              <p className="text-xs font-mono text-muted-foreground">Order ID: {result.merchantRefNo}</p>
            )}
            <Link to="/app/invoices">
              <Button className="w-full">
                <ArrowLeft className="h-4 w-4 mr-2" /> Back to Invoices
              </Button>
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
