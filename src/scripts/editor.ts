// Shared by the blog post editor and the newsletter editor.
export function initEditor(opts: { previewUrl: string }) {
  const ta = document.getElementById('body') as HTMLTextAreaElement;
  const preview = document.getElementById('preview') as HTMLElement;
  const count = document.getElementById('count') as HTMLElement;
  const form = document.getElementById('post-form') as HTMLFormElement;
  const fileInput = document.getElementById('img-input') as HTMLInputElement;
  let dirty = false;

  const updateCount = () => {
    const words = ta.value.trim().split(/\s+/).filter(Boolean).length;
    count.textContent = `${words} words · about ${Math.max(1, Math.round(words / 200))} min read`;
  };
  ta.addEventListener('input', () => { dirty = true; updateCount(); });
  form.addEventListener('input', () => { dirty = true; });
  form.addEventListener('submit', () => { dirty = false; });
  window.addEventListener('beforeunload', (e) => { if (dirty) e.preventDefault(); });
  updateCount();

  const wrap = (before: string, after = before, placeholder = 'text') => {
    const s = ta.selectionStart, e = ta.selectionEnd;
    ta.setRangeText(before + (ta.value.slice(s, e) || placeholder) + after, s, e, 'select');
    ta.focus(); dirty = true; updateCount();
  };
  const linePrefix = (prefix: string) => {
    const start = ta.value.lastIndexOf('\n', ta.selectionStart - 1) + 1;
    ta.setRangeText(prefix, start, start, 'end');
    ta.focus(); dirty = true; updateCount();
  };
  const insertAtCursor = (text: string) => {
    const s = ta.selectionStart;
    const lead = s > 0 && ta.value[s - 1] !== '\n' ? '\n\n' : '';
    ta.setRangeText(lead + text + '\n\n', s, ta.selectionEnd, 'end');
    ta.focus(); dirty = true; updateCount();
  };

  // Shrinks the picture in the browser and converts it to JPEG before uploading.
  async function toJpeg(file: File): Promise<Blob> {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 1400 / bmp.width);
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(bmp, 0, 0, c.width, c.height);
    for (const q of [0.86, 0.74, 0.6, 0.45]) {
      const blob: Blob | null = await new Promise((r) => c.toBlob(r, 'image/jpeg', q));
      if (blob && blob.size <= 1_250_000) return blob;
    }
    throw new Error('That picture is too large. Please try a smaller one.');
  }

  fileInput?.addEventListener('change', async () => {
    const file = fileInput.files?.[0];
    fileInput.value = '';
    if (!file) return;
    const btn = document.querySelector<HTMLButtonElement>('[data-md="image"]')!;
    const label = btn.textContent;
    btn.disabled = true; btn.textContent = 'Uploading…';
    try {
      const blob = await toJpeg(file);
      const res = await fetch('/api/admin/upload', { method: 'POST', headers: { 'Content-Type': 'image/jpeg' }, body: blob });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed.');
      const alt = prompt('Describe the picture in a few words (helps visually impaired readers and shows if the picture can’t load):', '') || 'Picture';
      insertAtCursor(`![${alt.replace(/[\[\]]/g, '')}](${data.url})`);
    } catch (err: any) {
      alert(err?.message || 'Upload failed. Please try again.');
    }
    btn.disabled = false; btn.textContent = label;
  });

  document.querySelectorAll<HTMLButtonElement>('[data-md]').forEach((b) => b.addEventListener('click', () => {
    switch (b.dataset.md) {
      case 'bold': wrap('**'); break;
      case 'italic': wrap('*'); break;
      case 'h2': linePrefix('## '); break;
      case 'h3': linePrefix('### '); break;
      case 'quote': linePrefix('> '); break;
      case 'list': linePrefix('- '); break;
      case 'image': fileInput?.click(); break;
      case 'link': { const url = prompt('Link address (https://…)'); if (url) wrap('[', `](${url})`, 'link text'); break; }
    }
  }));

  document.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((b) => b.addEventListener('click', async () => {
    document.querySelectorAll('[data-tab]').forEach((x) => x.classList.toggle('on', x === b));
    const showPreview = b.dataset.tab === 'preview';
    ta.hidden = showPreview; preview.hidden = !showPreview;
    document.querySelectorAll<HTMLButtonElement>('.toolbar [data-md]').forEach((x) => (x.disabled = showPreview));
    if (showPreview) {
      preview.textContent = 'Loading preview…';
      const res = await fetch(opts.previewUrl, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: ta.value });
      preview.innerHTML = res.ok ? (await res.text()) || '<p><em>Nothing to preview yet.</em></p>' : '<p>Preview unavailable. Please sign in again.</p>';
    }
  }));
}
