import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, MapPin, Leaf, CheckCircle2, XCircle } from 'lucide-react';
import { getFarmer, listPlotsForFarmer } from '../api/client';
import { Banner, Card } from '../components/ui';
import DropletGauge from '../components/DropletGauge';

const LANGUAGE_LABEL = { en: 'English', fr: 'Français', ar: 'العربية' };

export default function FarmerDetail() {
  const { id } = useParams();
  const [farmer, setFarmer] = useState(null);
  const [plots, setPlots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      const farmerRes = await getFarmer(id);
      if (cancelled) return;
      if (!farmerRes.ok) {
        setError(farmerRes.error);
        setLoading(false);
        return;
      }
      const plotsRes = await listPlotsForFarmer(id);
      if (cancelled) return;
      setFarmer(farmerRes.data);
      setPlots(plotsRes.ok ? plotsRes.data : []);
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [id]);

  return (
    <div className="flex flex-col gap-6">
      <Link to="/" className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--color-water)] w-fit">
        <ArrowLeft size={15} /> Back to dashboard
      </Link>

      {error && <Banner kind="error">{error}</Banner>}

      {loading ? (
        <Banner kind="loading">Loading farmer…</Banner>
      ) : farmer ? (
        <>
          <div className="flex items-center justify-between gap-4">
            <div>
              <h1 className="font-display font-extrabold text-2xl text-[var(--color-leaf)]">{farmer.name}</h1>
              <p className="text-sm text-[var(--color-ink)]/60 mt-1">
                {LANGUAGE_LABEL[farmer.language] || farmer.language}
              </p>
            </div>
            <div className="flex items-center gap-1.5 text-sm font-medium">
              {farmer.telegram_linked ? (
                <span className="flex items-center gap-1.5 text-[var(--color-leaf)]">
                  <CheckCircle2 size={16} /> Telegram connected
                </span>
              ) : (
                <span className="flex items-center gap-1.5 text-[var(--color-ink)]/40">
                  <XCircle size={16} /> Not connected yet
                </span>
              )}
            </div>
          </div>

          {plots.length === 0 ? (
            <Card className="p-8 text-center">
              <p className="text-sm text-[var(--color-ink)]/50">
                This farmer hasn't added a crop yet.
              </p>
            </Card>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              {plots.map((plot) => (
                <Card key={plot.id} className="p-4 flex flex-col items-center gap-2">
                  {/* Placeholder — D2 has no GET /api/plots/:id/history endpoint
                      yet (documented gap, see original D2 frontend README), so
                      there's no per-plot latest-result to show here without one.
                      Shows a neutral "hold" gauge rather than fabricating a number. */}
                  <DropletGauge size={64} mm={0} status="hold" />
                  <div className="text-center">
                    <p className="text-xs font-semibold capitalize flex items-center gap-1 justify-center">
                      <Leaf size={12} className="text-[var(--color-leaf)]" /> {plot.crop}
                    </p>
                    <p className="text-[10px] text-[var(--color-ink)]/45 flex items-center gap-1 justify-center mt-0.5">
                      <MapPin size={10} /> {plot.lat.toFixed(2)}, {plot.lon.toFixed(2)}
                    </p>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </>
      ) : null}
    </div>
  );
}
