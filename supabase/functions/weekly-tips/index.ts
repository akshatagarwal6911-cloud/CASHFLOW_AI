import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { getSupabaseAdmin } from '../_shared/supabaseAdmin.ts';

serve(async () => {
  const supabase = getSupabaseAdmin();
  const resendKey = Deno.env.get('RESEND_API_KEY')!;
  const geminiKey = Deno.env.get('GEMINI_API_KEY')!;
  const fromEmail = Deno.env.get('RESEND_FROM_EMAIL') ?? 'CashFlow_AI <onboarding@resend.dev>';
  const logoUrl = Deno.env.get('EMAIL_LOGO_URL');

  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

  const { data: users, error } = await supabase
    .from('users')
    .select('clerk_id, email, name, currency');

  if (error) {
    return new Response(JSON.stringify({ error: error.message }), { status: 500 });
  }

  let sentCount = 0;

  for (const u of users ?? []) {
    if (!u.email) continue;

    const { data: recentTxs } = await supabase
      .from('transactions')
      .select('type, amount, category, description, date')
      .eq('user_id', u.clerk_id)
      .gte('date', sevenDaysAgo);

    if (!recentTxs || recentTxs.length === 0) continue;

    const gemRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent?key=${geminiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: `You are CashFlow_AI. Give 3 short, practical personal finance tips based on this user's last 7 days of transactions (${u.currency ?? 'USD'}). Keep it concise and actionable.\nTransactions: ${JSON.stringify(recentTxs)}`,
                },
              ],
            },
          ],
        }),
      }
    );

    if (!gemRes.ok) continue;
    const gemJson = await gemRes.json();
    const tipsText =
      gemJson?.candidates?.[0]?.content?.parts?.[0]?.text ?? 'Track your daily cash flow consistently.';

    const headerBlock = logoUrl
      ? `<img src="${logoUrl}" alt="CashFlow_AI" height="36" style="border-radius:8px;margin-bottom:12px;" />`
      : `<h2 style="margin:0 0 12px 0;color:#2563EB;">CashFlow_AI Weekly Insights</h2>`;

    const mailRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [u.email],
        subject: 'Your Weekly CashFlow_AI Spending Insights',
        html: `${headerBlock}<p>Hi ${u.name ?? 'there'},</p><div style="white-space:pre-line;">${tipsText}</div>`,
      }),
    });

    if (mailRes.ok) sentCount += 1;
  }

  return new Response(JSON.stringify({ sent: sentCount }), {
    headers: { 'Content-Type': 'application/json' },
  });
});
