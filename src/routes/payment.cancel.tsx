import { createFileRoute } from "@tanstack/react-router";
import { XCircle, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "@tanstack/react-router";

export const Route = createFileRoute("/payment/cancel")({ component: CancelPage });

function CancelPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-900 to-slate-800 p-6">
      <div className="bg-white rounded-2xl shadow-2xl p-8 max-w-sm w-full text-center space-y-5">
        <XCircle className="h-14 w-14 text-amber-500 mx-auto" />
        <h2 className="text-xl font-bold">Payment Cancelled</h2>
        <p className="text-muted-foreground text-sm">
          You cancelled the payment. No amount has been deducted.
        </p>
        <Link to="/app/invoices">
          <Button className="w-full">
            <ArrowLeft className="h-4 w-4 mr-2" /> Back to Invoices
          </Button>
        </Link>
      </div>
    </div>
  );
}
