/**
 * ICICI Payment Gateway (IPG) Server Actions
 *
 * ICICI IPG uses a redirect-based checkout:
 *   1.  We POST a signed form to ICICI's payment URL.
 *   2.  ICICI redirects the student's browser to our return URL with a
 *       signed response after payment succeeds / fails.
 *   3.  ICICI also POSTs a webhook to our notify URL (server-to-server).
 *
 * Required environment variables (set in Netlify / server env):
 *   ICICI_MERCHANT_ID     – your ICICI Merchant ID
 *   ICICI_WORKING_KEY     – your ICICI encryption/working key
 *   ICICI_PAYMENT_URL     – https://ipay.icicibank.com/MerchantPay/MerchantPage.jsp  (or test URL)
 *   PUBLIC_URL            – your site base URL e.g. https://your-site.netlify.app
 *
 * ICICI IPG uses AES-128 CBC encryption (via CCAvenue compatible flow).
 * The request body is AES-encrypted using the Working Key, then sent as
 * `encRequest` together with the plain-text `access_code` / `merchant_id`.
 */

import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import crypto from "crypto";

// ── Supabase admin client ──────────────────────────────────────────────────
const supabaseAdmin = createClient(
  process.env.VITE_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { autoRefreshToken: false, persistSession: false } }
);

// ── ICICI IPG config ───────────────────────────────────────────────────────
const MERCHANT_ID   = process.env.ICICI_MERCHANT_ID   ?? "";
const WORKING_KEY   = process.env.ICICI_WORKING_KEY   ?? "";
const PAYMENT_URL   = process.env.ICICI_PAYMENT_URL   ?? "https://ipay.icicibank.com/MerchantPay/MerchantPage.jsp";
const PUBLIC_URL    = process.env.PUBLIC_URL           ?? "http://localhost:3000";

// ── AES-128-CBC helpers (CCAvenue / ICICI IPG standard) ───────────────────
function getKeyIv(workingKey: string) {
  const md5 = crypto.createHash("md5").update(workingKey).digest();
  return { key: md5, iv: Buffer.alloc(16, 0) };
}

export function encryptRequest(plainText: string): string {
  const { key, iv } = getKeyIv(WORKING_KEY);
  const cipher = crypto.createCipheriv("aes-128-cbc", key, iv);
  let enc = cipher.update(plainText, "utf8", "hex");
  enc += cipher.final("hex");
  return enc;
}

export function decryptResponse(encText: string): string {
  const { key, iv } = getKeyIv(WORKING_KEY);
  const decipher = crypto.createDecipheriv("aes-128-cbc", key, iv);
  let dec = decipher.update(encText, "hex", "utf8");
  dec += decipher.final("utf8");
  return dec;
}

/** Parses a CCAvenue/ICICI pipe-delimited or & key=value response string */
function parseResponse(raw: string): Record<string, string> {
  const result: Record<string, string> = {};
  for (const pair of raw.split("&")) {
    const [k, ...rest] = pair.split("=");
    if (k) result[k.trim()] = rest.join("=").trim();
  }
  return result;
}

// ── Unique order ID helper ─────────────────────────────────────────────────
function generateMerchantRefNo(userId: string): string {
  const ts = Date.now().toString(36).toUpperCase();
  const uid = userId.replace(/-/g, "").slice(0, 8).toUpperCase();
  return `DBS-${uid}-${ts}`;
}

// ── 1. Initiate Payment ────────────────────────────────────────────────────
/**
 * Returns the ICICI payment URL + encrypted request + merchant_id so the
 * client can render a hidden form and auto-submit it.
 */
export const initiatePayment = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({
      invoiceId: z.string().uuid(),
      amount:    z.number().positive(),
      userId:    z.string().uuid(),
    }).parse(input)
  )
  .handler(async ({ data }) => {
    const { invoiceId, amount, userId } = data;

    // Fetch user profile for billing details
    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("full_name, email")
      .eq("id", userId)
      .single();

    const merchantRefNo = generateMerchantRefNo(userId);

    // Store pending transaction
    await supabaseAdmin.from("payment_transactions").insert({
      invoice_id:     invoiceId,
      user_id:        userId,
      amount,
      merchant_ref_no: merchantRefNo,
      status:         "pending",
    });

    // Build CCAvenue/ICICI request string
    const plainText = [
      `merchant_id=${MERCHANT_ID}`,
      `order_id=${merchantRefNo}`,
      `amount=${amount.toFixed(2)}`,
      `currency=INR`,
      `redirect_url=${PUBLIC_URL}/payment/return`,
      `cancel_url=${PUBLIC_URL}/payment/cancel`,
      `language=EN`,
      `billing_name=${profile?.full_name ?? "Student"}`,
      `billing_email=${profile?.email ?? ""}`,
      `billing_country=India`,
    ].join("&");

    const encRequest = encryptRequest(plainText);

    return {
      paymentUrl:   PAYMENT_URL,
      encRequest,
      merchantId:   MERCHANT_ID,
      merchantRefNo,
    };
  });

// ── 2. Handle Return (after redirect from ICICI) ───────────────────────────
export const handlePaymentReturn = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({ encResp: z.string() }).parse(input)
  )
  .handler(async ({ data }) => {
    const { encResp } = data;

    let decrypted: string;
    try {
      decrypted = decryptResponse(encResp);
    } catch {
      throw new Error("Failed to decrypt ICICI response");
    }

    const parsed = parseResponse(decrypted);

    const merchantRefNo = parsed["order_id"] ?? parsed["merchant_param1"] ?? "";
    const orderStatus   = (parsed["order_status"] ?? "").toLowerCase(); // Success | Failure | Aborted
    const iciciRefNo    = parsed["tracking_id"] ?? parsed["bank_ref_no"] ?? "";
    const paymentMode   = parsed["payment_mode"] ?? "";
    const bankName      = parsed["bank_name"] ?? "";
    const failureMsg    = parsed["failure_message"] ?? "";

    // Look up our transaction
    const { data: txn } = await supabaseAdmin
      .from("payment_transactions")
      .select("id, invoice_id, amount, user_id")
      .eq("merchant_ref_no", merchantRefNo)
      .single();

    if (!txn) throw new Error("Transaction not found: " + merchantRefNo);

    const statusMapped =
      orderStatus === "success" ? "success" :
      orderStatus === "aborted" ? "cancelled" : "failure";

    // Update transaction record
    await supabaseAdmin
      .from("payment_transactions")
      .update({
        status:        statusMapped,
        icici_ref_no:  iciciRefNo,
        payment_mode:  paymentMode,
        bank_name:     bankName,
        failure_reason: failureMsg || null,
        raw_response:  parsed,
      })
      .eq("id", txn.id);

    // If success → update invoice paid_amount & status
    if (statusMapped === "success") {
      const { data: inv } = await supabaseAdmin
        .from("student_invoices")
        .select("total_fee, paid_amount")
        .eq("id", txn.invoice_id)
        .single();

      if (inv) {
        const newPaid  = Number(inv.paid_amount) + Number(txn.amount);
        const newStatus =
          newPaid >= Number(inv.total_fee) ? "fully_paid" : "partially_paid";

        await supabaseAdmin
          .from("student_invoices")
          .update({
            paid_amount:    newPaid,
            status:         newStatus,
            payment_method: "online_icici",
          })
          .eq("id", txn.invoice_id);
      }
    }

    return {
      status:         statusMapped,
      merchantRefNo,
      iciciRefNo,
      amount:         txn.amount,
      paymentMode,
      bankName,
      failureReason:  failureMsg,
      invoiceId:      txn.invoice_id,
      userId:         txn.user_id,
    };
  });

// ── 3. Get payment history for a user ─────────────────────────────────────
export const getPaymentHistory = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({ userId: z.string().uuid() }).parse(input)
  )
  .handler(async ({ data }) => {
    const { data: txns } = await supabaseAdmin
      .from("payment_transactions")
      .select("*")
      .eq("user_id", data.userId)
      .order("created_at", { ascending: false });

    return txns ?? [];
  });

// ── 4. Generate a payment link for admin to share ──────────────────────────
export const generatePaymentLink = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({
      invoiceId: z.string().uuid(),
      amount:    z.number().positive(),
      userId:    z.string().uuid(),
    }).parse(input)
  )
  .handler(async ({ data }) => {
    // We embed the params in the URL — the student's Pay Now page reads them
    const params = new URLSearchParams({
      invoiceId: data.invoiceId,
      amount:    data.amount.toString(),
      userId:    data.userId,
    });
    return { link: `${PUBLIC_URL}/payment/pay?${params.toString()}` };
  });
