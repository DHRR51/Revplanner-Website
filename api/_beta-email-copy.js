/* Closed-beta confirmation email copy.
   STATUS: APPROVED by Dan and the Expert 2026-12-08 (founder-led, customer-discovery reply ask).
   Sending stays off until BETA_EMAIL_ENABLED=1 is set in Vercel production and a new deployment ships with the approved release.
   House style: no em/en dashes, no smart quotes, no price, no offer terms. */
export const SUBJECT = 'You\'re on the ProvenLoop closed beta list';

function greet(firstname) { return firstname ? `Hi ${firstname},` : 'Hi,'; }

const LINES = [
  'Thanks for joining the ProvenLoop closed beta.',
  'I\'m building ProvenLoop to help founders and sellers build their own sales department while they\'re out selling. I\'m using it to build mine, too.',
  'We\'re inviting people in small groups so we can work closely with each participant and learn from their experience.',
  'While you\'re waiting, I\'d love to know one thing.',
  'What\'s the hardest part of building and running sales in your business right now?',
  'Just reply to this email. I read every response.',
];

export function renderText(firstname) {
  return [greet(firstname), '', ...LINES.flatMap((l) => [l, '']), 'Dan Hughes', 'Founder & CEO, ProvenLoop'].join('\n');
}

function esc(s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

export function renderHtml(firstname) {
  const ps = [greet(firstname), ...LINES].map((l) => `<p style="margin:0 0 14px">${esc(l)}</p>`).join('');
  return `<div style="font-family:-apple-system,Segoe UI,Arial,sans-serif;font-size:15px;line-height:1.55;color:#151320;max-width:560px">${ps}<p style="margin:0">Dan Hughes<br>Founder &amp; CEO, ProvenLoop</p></div>`;
}
