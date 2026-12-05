import { renderMarkdown } from './markdown';
import { site } from '../site.config';
import { escapeHtml, siteUrl } from './mail';

const SERIF = "Georgia,'Times New Roman',serif";

/** Turns Markdown into email-safe HTML (email programs ignore stylesheets, so styles are inline). */
function inlineStyles(html: string, base: string): string {
  return html
    .replace(/<h2>/g, `<h2 style="font-family:${SERIF};font-size:26px;line-height:1.25;color:#0F2847;margin:32px 0 12px;font-weight:600">`)
    .replace(/<h3>/g, `<h3 style="font-family:${SERIF};font-size:21px;line-height:1.3;color:#0F2847;margin:26px 0 10px;font-weight:600">`)
    .replace(/<h1>/g, `<h2 style="font-family:${SERIF};font-size:26px;line-height:1.25;color:#0F2847;margin:32px 0 12px;font-weight:600">`).replace(/<\/h1>/g, '</h2>')
    .replace(/<p>/g, '<p style="margin:0 0 18px;font-size:16px;line-height:1.75;color:#26354B">')
    .replace(/<blockquote>/g, `<blockquote style="margin:24px 0;padding:2px 0 2px 20px;border-left:3px solid #0F2847;font-family:${SERIF};font-size:19px;line-height:1.6;color:#0F2847">`)
    .replace(/<ul>/g, '<ul style="margin:0 0 18px;padding-left:22px;font-size:16px;line-height:1.75;color:#26354B">')
    .replace(/<ol>/g, '<ol style="margin:0 0 18px;padding-left:22px;font-size:16px;line-height:1.75;color:#26354B">')
    .replace(/<hr>/g, '<hr style="border:0;border-top:1px solid #D4CEC0;margin:28px 0">')
    .replace(/<a href=/g, '<a style="color:#0F2847;text-decoration:underline" href=')
    .replace(/<img /g, '<img style="display:block;max-width:100%;height:auto;margin:24px auto;border:0" ')
    .replace(/src="\/media\//g, `src="${base}/media/`)
    .replace(/href="\/(?!\/)/g, `href="${base}/`);
}

export function renderNewsletterHtml(opts: { body: string; previewText?: string; request?: Request; forTest?: boolean }): string {
  const base = siteUrl(opts.request);
  const content = inlineStyles(renderMarkdown(opts.body), base);
  const pre = opts.previewText ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">${escapeHtml(opts.previewText)}</div>` : '';
  const unsub = opts.forTest ? '<span style="color:#8794A8">[Unsubscribe link appears here in the real send]</span>' : '<a href="{{{RESEND_UNSUBSCRIBE_URL}}}" style="color:#8794A8;text-decoration:underline">Unsubscribe</a>';
  return `<!doctype html><html><body style="margin:0;background:#F4F1EA">${pre}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F4F1EA"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#ffffff">
<tr><td style="background:#0F2847;padding:26px 32px;text-align:center;font-family:${SERIF};font-size:22px;letter-spacing:3px;color:#ffffff;font-weight:600">JEREMY J. WATKINS</td></tr>
<tr><td style="padding:36px 32px 12px;font-family:${SERIF}">${content}</td></tr>
<tr><td style="padding:8px 32px 32px;font-family:Arial,sans-serif;font-size:13px;line-height:1.7;color:#8794A8;border-top:1px solid #ECE8DE">
<p style="margin:20px 0 6px">You’re receiving this because you subscribed at ${escapeHtml(base.replace(/^https?:\/\//, ''))}.</p>
<p style="margin:0 0 6px">${escapeHtml(site.name)} · ${escapeHtml(site.mailingAddress)}</p>
<p style="margin:0">${unsub}</p></td></tr>
</table></td></tr></table></body></html>`;
}
