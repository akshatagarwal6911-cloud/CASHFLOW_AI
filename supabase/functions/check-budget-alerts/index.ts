import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { getSupabaseAdmin } from '../_shared/supabaseAdmin.ts';

serve(async () => {
  const supabase = getSupabaseAdmin();
  const resendKey = Deno.env.get('RESEND_API_KEY')!;
  const fromEmail = Deno.env.get('RESEND_FROM_EMAIL') ?? 'CashFlow_AI <onboarding@resend.dev>';
  const logoUrl = Deno.env.get('EMAIL_LOGO_URL');

  const now = new Date();
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();

  const { data: budgets, error } = await supabase
    .from('budgets')
    .select('id, user_id, amount, last_alert_sent, last_alert_threshold');

  if (error) {
    return new Response(JSON.stringify({ error: error.message }), { status: 500 });
  }

  let sentCount = 0;

  for (const b of budgets ?? []) {
    const budgetAmount = Number(b.amount);
    if (budgetAmount <= 0) continue;

    const { data: userRow } = await supabase
      .from('users')
      .select('email, name, currency')
      .eq('clerk_id', b.user_id)
      .maybeSingle();

    if (!userRow?.email) continue;

    const { data: txs } = await supabase
      .from('transactions')
      .select('amount')
      .eq('user_id', b.user_id)
      .eq('type', 'EXPENSE')
      .gte('date', monthStart);

    const spent = (txs ?? []).reduce((acc, row) => acc + Number(row.amount), 0);
    const pct = (spent / budgetAmount) * 100;

    const lastSentDate = b.last_alert_sent ? new Date(b.last_alert_sent) : null;
    const isSameMonth =
      lastSentDate &&
      lastSentDate.getUTCFullYear() === now.getUTCFullYear() &&
      lastSentDate.getUTCMonth() === now.getUTCMonth();

    const currentThreshold = isSameMonth ? Number(b.last_alert_threshold ?? 0) : 0;

    let targetThreshold: number | null = null;
    if (pct >= 100 && currentThreshold < 100) {
      targetThreshold = 100;
    } else if (pct >= 80 && currentThreshold < 80) {
      targetThreshold = 80;
    }

    if (!targetThreshold) continue;

    const headerBlock = logoUrl
      ? `<img src="${logoUrl}" alt="CashFlow_AI" height="36" style="border-radius:8px;margin-bottom:12px;" />`
      : `<h2 style="margin:0 0 12px 0;color:#2563EB;">CashFlow_AI</h2>`;

    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [userRow.email],
        subject: `CashFlow_AI Alert: ${targetThreshold}% of monthly budget reached`,
        html: `${headerBlock}<p>Hi ${userRow.name ?? 'there'}, you have spent <strong>${spent.toFixed(2)} ${userRow.currency ?? ''}</strong> (${pct.toFixed(1)}%) of your ${budgetAmount.toFixed(2)} ${userRow.currency ?? ''} monthly budget.</p>`,
      }),
    });

    if (res.ok) {
      sentCount += 1;
      await supabase
        .from('budgets')
        .update({
          last_alert_sent: now.toISOString(),
          last_alert_threshold: targetThreshold,
          updated_at: now.toISOString(),
        })
        .eq('id', b.id);
    }
  }

  return new Response(JSON.stringify({ sent: sentCount }), {
    headers: { 'Content-Type': 'application/json' },
  });
});
