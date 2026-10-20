import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { RefreshCw, Sprout, Users, Link2, CircleCheck, Copy } from 'lucide-react';
import { listFarmers, runAdvisoryBatch, getStatsOverview } from '../api/client';
import { Button, Banner, Card } from '../components/ui';

const LANGUAGE_LABEL = { en: 'English', fr: 'Français', ar: 'العربية' };
const JOIN_URL = typeof window !== 'undefined' ? `${window.location.origin}/join` : '/join';

function StatCard({ icon: Icon, label, value }) {
  return (
    <Card className="p-4 flex items-center gap-3">
      <div className="w-9 h-9 rounded-lg bg-[var(--color-wheat)] flex items-center justify-center shrink-0">
        <Icon size={17} className="text-[var(--color-leaf)]" />
      </div>
      <div>
        <p className="font-display font-extrabold text-lg leading-none">{value}</p>
        <p className="text-xs text-[var(--color-ink)]/50 mt-1">{label}</p>
      </div>
    </Card>
  );
}

export default function Dashboard() {
  const [farmers, setFarmers] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [running, setRunning] = useState(false);
  const [runError, setRunError] = useState(null);
  const [runDate, setRunDate] = useState(null);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    const [farmersRes, statsRes] = await Promise.all([listFarmers(), getStatsOverview()]);
    if (!farmersRes.ok) {
      setLoadError(farmersRes.error);
    } else {
      setFarmers(farmersRes.data);
    }
    if (statsRes.ok) setStats(statsRes.data);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  async function handleRun() {
    setRunning(true);
    setRunError(null);
    const res = await runAdvisoryBatch();
    setRunning(false);
    if (!res.ok) {
      setRunError(res.error);
      return;
    }
    setRunDate(res.data.date);
    load(); // refresh stats after a run
  }

  function copyJoinLink() {
    navigator.clipboard.writeText(JOIN_URL);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="font-display font-extrabold text-2xl text-[var(--color-leaf)]">Admin dashboard</h1>
          <p className="text-sm text-[var(--color-ink)]/60 mt-1">
            {runDate ? `Last run for ${runDate}` : "Farmers self-register at /join — this is a read-only overview."}
          </p>
        </div>
        <Button onClick={handleRun} disabled={running}>
          <RefreshCw size={16} className={running ? 'animate-spin' : ''} />
          {running ? 'Running…' : 'Run advisories'}
        </Button>
      </div>

      {runError && <Banner kind="error">{runError}</Banner>}
      {loadError && <Banner kind="error">{loadError}</Banner>}

      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <StatCard icon={Users} label="Farmers" value={stats.total_farmers} />
          <StatCard icon={Link2} label="Telegram-linked" value={stats.linked_farmers} />
          <StatCard icon={Sprout} label="Active plots" value={stats.total_plots} />
          <StatCard icon={CircleCheck} label="Ran today" value={stats.today.success} />
        </div>
      )}

      <Card className="p-4 flex items-center justify-between gap-3">
        <p className="text-sm text-[var(--color-ink)]/70">
          Share this link for a new farmer to sign up themselves:
        </p>
        <button
          onClick={copyJoinLink}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--color-water)] shrink-0"
        >
          <Copy size={13} /> {copied ? 'Copied!' : 'Copy /join link'}
        </button>
      </Card>

      {loading ? (
        <Banner kind="loading">Loading farmers…</Banner>
      ) : farmers.length === 0 ? (
        <Card className="p-8 text-center flex flex-col items-center gap-3">
          <Sprout size={32} className="text-[var(--color-leaf)]" />
          <p className="font-display font-bold text-lg">No farmers registered yet</p>
          <p className="text-sm text-[var(--color-ink)]/60 max-w-sm">
            Share the /join link above so a farmer can register themselves.
          </p>
        </Card>
      ) : (
        <div className="flex flex-col gap-2">
          {farmers.map((farmer) => (
            <Link key={farmer.id} to={`/farmers/${farmer.id}`}>
              <Card className="p-4 flex items-center justify-between hover:border-[var(--color-leaf)]/40 transition-colors">
                <div>
                  <p className="font-display font-bold text-sm">{farmer.name}</p>
                  <p className="text-xs text-[var(--color-ink)]/50 mt-0.5">
                    {LANGUAGE_LABEL[farmer.language] || farmer.language} · {farmer.active_plot_count} crop{farmer.active_plot_count === 1 ? '' : 's'}
                  </p>
                </div>
                <span className={`text-xs font-medium px-2 py-1 rounded-full ${farmer.telegram_linked ? 'bg-[var(--color-leaf)]/10 text-[var(--color-leaf)]' : 'bg-[var(--color-ink)]/5 text-[var(--color-ink)]/40'}`}>
                  {farmer.telegram_linked ? 'Connected' : 'Not connected'}
                </span>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
