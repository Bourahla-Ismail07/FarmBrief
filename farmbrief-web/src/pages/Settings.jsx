import { useState } from 'react';
import { Wifi } from 'lucide-react';
import { getConfiguredBaseUrl, setBaseUrl } from '../api/client';
import { Button, Field, Banner, Card, inputClass } from '../components/ui';

export default function Settings() {
  const [url, setUrl] = useState(getConfiguredBaseUrl());
  const [saved, setSaved] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState(null);

  function handleSave(e) {
    e.preventDefault();
    setBaseUrl(url.replace(/\/$/, ''));
    setSaved(true);
    setTestResult(null);
    setTimeout(() => setSaved(false), 2500);
  }

  async function handleTest() {
    setTesting(true);
    setTestResult(null);
    try {
      // Any response — even a 404 — means the host is reachable.
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      await fetch(`${url.replace(/\/$/, '')}/api/farmers/0`, { signal: controller.signal });
      clearTimeout(timer);
      setTestResult({ ok: true });
    } catch {
      setTestResult({ ok: false });
    }
    setTesting(false);
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display font-extrabold text-2xl text-[var(--color-leaf)]">Settings</h1>
        <p className="text-sm text-[var(--color-ink)]/60 mt-1">Point this app at your FarmBrief backend (D2 Express API).</p>
      </div>

      <Card className="p-5">
        <form onSubmit={handleSave} className="flex flex-col gap-4">
          <Field label="Backend API URL" hint="e.g. http://localhost:4000 during development, or your Render/Railway URL in production.">
            <input required className={inputClass()} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="http://localhost:4000" />
          </Field>
          <div className="flex items-center gap-3">
            <Button type="submit">Save</Button>
            <Button type="button" variant="secondary" onClick={handleTest} disabled={testing}>
              <Wifi size={15} className={testing ? 'animate-pulse' : ''} />
              {testing ? 'Testing…' : 'Test connection'}
            </Button>
          </div>
        </form>
        {saved && <div className="mt-4"><Banner kind="success">Saved. New requests will use this URL.</Banner></div>}
        {testResult && (
          <div className="mt-4">
            <Banner kind={testResult.ok ? 'success' : 'error'}>
              {testResult.ok ? 'Backend reachable.' : "Couldn't reach that URL — check it's running and CORS-enabled."}
            </Banner>
          </div>
        )}
      </Card>

      <Card className="p-5 text-sm text-[var(--color-ink)]/70 leading-relaxed">
        <p className="font-display font-bold text-[var(--color-ink)] mb-2">About this app</p>
        <p>
          This is the co-op/NGO admin surface for FarmBrief. It calls the same
          <code className="mx-1 px-1.5 py-0.5 rounded bg-[var(--color-wheat)] text-[var(--color-soil)]">/api/farmers</code>,
          <code className="mx-1 px-1.5 py-0.5 rounded bg-[var(--color-wheat)] text-[var(--color-soil)]">/api/plots</code>, and
          <code className="mx-1 px-1.5 py-0.5 rounded bg-[var(--color-wheat)] text-[var(--color-soil)]">/api/advisory/run-all</code>
          endpoints n8n's daily cron uses — the farmer's real daily message still arrives on Telegram either way.
        </p>
      </Card>
    </div>
  );
}
