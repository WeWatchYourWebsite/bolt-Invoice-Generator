import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { invoice_id } = await req.json();
    if (!invoice_id) {
      return new Response(JSON.stringify({ error: "invoice_id required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Fetch invoice with client and items
    const { data: invoice, error: invError } = await supabase
      .from("invoices")
      .select("*, clients(*), invoice_items(*)")
      .eq("id", invoice_id)
      .eq("user_id", user.id)
      .maybeSingle();

    if (invError || !invoice) {
      return new Response(JSON.stringify({ error: "Invoice not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Fetch sender profile
    const { data: profile } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .maybeSingle();

    const appUrl = Deno.env.get("APP_URL") || req.headers.get("origin") || "https://app.invoiceflow.com";
    const paymentLink = `${appUrl}?invoice=${invoice_id}`;

    const total = invoice.invoice_items.reduce(
      (sum: number, item: { quantity: number; unit_price: number }) =>
        sum + item.quantity * item.unit_price,
      0
    );

    const formatCurrency = (amount: number) =>
      new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(amount);

    const itemsHtml = invoice.invoice_items
      .map(
        (item: { description: string; quantity: number; unit_price: number }) =>
          `<tr>
            <td style="padding:8px 12px;border-bottom:1px solid #f1f5f9;color:#374151">${item.description}</td>
            <td style="padding:8px 12px;border-bottom:1px solid #f1f5f9;color:#6b7280;text-align:center">${item.quantity}</td>
            <td style="padding:8px 12px;border-bottom:1px solid #f1f5f9;color:#6b7280;text-align:right">${formatCurrency(item.unit_price)}</td>
            <td style="padding:8px 12px;border-bottom:1px solid #f1f5f9;color:#111827;font-weight:600;text-align:right">${formatCurrency(item.quantity * item.unit_price)}</td>
          </tr>`
      )
      .join("");

    const senderName = profile?.business_name || profile?.full_name || user.email;

    const emailHtml = `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head>
<body style="margin:0;padding:0;background:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif">
  <div style="max-width:600px;margin:40px auto;background:white;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.08)">
    <div style="background:#0f172a;padding:32px;text-align:center">
      <div style="display:inline-flex;align-items:center;gap:10px">
        <div style="width:36px;height:36px;background:#2563eb;border-radius:10px;display:inline-flex;align-items:center;justify-content:center">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.5"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>
        </div>
        <span style="color:white;font-weight:700;font-size:18px">InvoiceFlow</span>
      </div>
    </div>
    <div style="padding:32px">
      <h1 style="margin:0 0 8px;font-size:22px;font-weight:700;color:#0f172a">You have a new invoice</h1>
      <p style="margin:0 0 24px;color:#64748b;font-size:15px">${senderName} has sent you invoice <strong>#${invoice.invoice_number}</strong></p>
      <div style="background:#f8fafc;border-radius:12px;padding:20px;margin-bottom:24px">
        <table style="width:100%;border-collapse:collapse">
          <thead>
            <tr style="border-bottom:2px solid #e2e8f0">
              <th style="padding:8px 12px;text-align:left;color:#94a3b8;font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:0.05em">Description</th>
              <th style="padding:8px 12px;text-align:center;color:#94a3b8;font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:0.05em">Qty</th>
              <th style="padding:8px 12px;text-align:right;color:#94a3b8;font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:0.05em">Price</th>
              <th style="padding:8px 12px;text-align:right;color:#94a3b8;font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:0.05em">Amount</th>
            </tr>
          </thead>
          <tbody>${itemsHtml}</tbody>
        </table>
        <div style="border-top:2px solid #0f172a;margin-top:12px;padding-top:12px;text-align:right">
          <span style="font-size:14px;color:#64748b;margin-right:16px">Total Due</span>
          <span style="font-size:20px;font-weight:700;color:#0f172a">${formatCurrency(total)}</span>
        </div>
      </div>
      ${invoice.due_date ? `<p style="color:#64748b;font-size:14px;margin-bottom:24px">Due date: <strong style="color:#0f172a">${new Date(invoice.due_date).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}</strong></p>` : ""}
      <a href="${paymentLink}" style="display:block;text-align:center;background:#2563eb;color:white;font-weight:600;font-size:15px;text-decoration:none;padding:16px;border-radius:12px;margin-bottom:16px">
        View & Pay Invoice
      </a>
      <p style="text-align:center;color:#94a3b8;font-size:12px">Or copy this link: ${paymentLink}</p>
      ${invoice.notes ? `<div style="margin-top:20px;padding:16px;background:#f8fafc;border-radius:10px"><p style="margin:0;color:#64748b;font-size:13px"><strong>Note:</strong> ${invoice.notes}</p></div>` : ""}
    </div>
    <div style="background:#f8fafc;padding:20px;text-align:center;border-top:1px solid #e2e8f0">
      <p style="margin:0;color:#94a3b8;font-size:12px">Powered by InvoiceFlow</p>
    </div>
  </div>
</body>
</html>`;

    // Send via Resend if API key configured, otherwise log
    const resendApiKey = Deno.env.get("RESEND_API_KEY");

    if (resendApiKey) {
      const emailRes = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${resendApiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: `${senderName} <invoices@resend.dev>`,
          to: [invoice.clients.email],
          subject: `Invoice #${invoice.invoice_number} from ${senderName} – ${formatCurrency(total)} due`,
          html: emailHtml,
        }),
      });

      if (!emailRes.ok) {
        const err = await emailRes.text();
        return new Response(JSON.stringify({ error: `Email send failed: ${err}` }), {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    // Update invoice status to sent
    await supabase
      .from("invoices")
      .update({ status: "sent" })
      .eq("id", invoice_id)
      .eq("user_id", user.id);

    return new Response(
      JSON.stringify({ success: true, payment_link: paymentLink }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : "Internal error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
