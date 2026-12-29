import { useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { useAuth } from '@clerk/clerk-react';
import Button from '../primitives/Button';

export default function ExportButtons({ scheduleId, accessCode, name, stacked }) {
  const { getToken } = useAuth();
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  async function fetchFile(query) {
    const token = await getToken().catch(() => null);
    const headers = { ...(token && { Authorization: `Bearer ${token}` }), ...(accessCode && { 'x-access-code': accessCode }) };
    const today = new Date().toLocaleDateString('en-CA'); // the viewer's date, not the server's
    const res = await fetch(`${import.meta.env.VITE_API_URL}/api/schedules/${scheduleId}/export?${query}&today=${today}`, { headers, signal: AbortSignal.timeout?.(90000) });
    if (!res.ok) throw new Error((await res.json().catch(() => null))?.error || 'The download did not work. Please try again.');
    return res;
  }

  async function run(kind, work) {
    setBusy(kind);
    setError('');
    try { await work(); } catch (err) { setError(['TypeError', 'TimeoutError', 'AbortError'].includes(err.name) ? 'Could not reach the server. Check your internet and try again.' : err.message); } finally { setBusy(''); }
  }

  const excel = () => run('excel', async () => {
    const url = URL.createObjectURL(await (await fetchFile('format=xlsx')).blob());
    const link = Object.assign(document.createElement('a'), { href: url, download: `${name || 'timetable'}.xlsx` });
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

  const print = (who) => run(who, async () => {
    const html = await (await fetchFile(`format=print&who=${who}`)).text();
    const frame = document.createElement('iframe');
    frame.style.cssText = 'position:fixed;width:0;height:0;border:0';
    frame.onload = () => {
      frame.contentWindow.onafterprint = () => frame.remove();
      frame.contentWindow.focus();
      frame.contentWindow.print();
    };
    frame.srcdoc = html;
    document.body.appendChild(frame);
  });

  return (
    <div className={stacked ? 'grid gap-2' : 'flex flex-wrap items-center justify-end gap-2'}>
      <Button variant={stacked ? 'secondary' : 'ghost'} size="sm" disabled={Boolean(busy)} onClick={excel}><Download size={14} /> {busy === 'excel' ? 'Preparing…' : 'Excel'}</Button>
      <Button variant={stacked ? 'secondary' : 'ghost'} size="sm" disabled={Boolean(busy)} onClick={() => print('sections')}><Printer size={14} /> Class PDF</Button>
      <Button variant={stacked ? 'secondary' : 'ghost'} size="sm" disabled={Boolean(busy)} onClick={() => print('teachers')}><Printer size={14} /> Teacher PDF</Button>
      {error && <p role="alert" className="w-full text-right text-xs text-critical">{error}</p>}
    </div>
  );
}
