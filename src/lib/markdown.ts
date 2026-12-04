import { Marked } from 'marked';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const marked = new Marked({
  gfm: true,
  breaks: false,
  renderer: {
    // Raw HTML typed into a post is shown as plain text, never executed.
    html(token: any) {
      return esc(token.text ?? token.raw ?? '');
    },
  },
  walkTokens(token: any) {
    if ((token.type === 'link' || token.type === 'image') && /^\s*(javascript|data|vbscript):/i.test(token.href || '')) {
      token.href = '#';
    }
  },
});

export function renderMarkdown(md: string): string {
  return marked.parse(md || '', { async: false }) as string;
}
