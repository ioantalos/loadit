const escape = (value: string) =>
  value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export async function sendVerificationEmail(to: string, name: string, url: string): Promise<void> {
  const apiKey = process.env['RESEND_API_KEY'];
  if (!apiKey) {
    console.warn(`RESEND_API_KEY is not set; verification link for ${to}: ${url}`);
    return;
  }
  const link = escape(url);
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: process.env['EMAIL_FROM'] || 'LoadIt <noreply@binary-art.com>',
      to,
      subject: 'Verify your LoadIt email',
      text: `Hi ${name},\n\nConfirm your email to start using LoadIt:\n${url}\n\nIf you didn't create an account, ignore this email.`,
      html: `<div style="font-family:system-ui,sans-serif;max-width:480px;margin:auto;padding:24px;color:#111">
<p style="font-weight:700;letter-spacing:.12em">LOADIT</p>
<h1 style="font-size:22px">Verify your email</h1>
<p>Hi ${escape(name)}, confirm your email to start using LoadIt.</p>
<p><a href="${link}" style="display:inline-block;background:#111;color:#fff;padding:12px 22px;border-radius:999px;text-decoration:none;font-weight:600">Verify email</a></p>
<p style="color:#666;font-size:13px">If the button doesn't work, open this link:<br><a href="${link}" style="color:#666">${link}</a></p>
<p style="color:#666;font-size:13px">If you didn't create an account, ignore this email.</p>
</div>`,
    }),
  });
  if (!res.ok) throw new Error(`Resend failed (${res.status}): ${await res.text()}`);
}
