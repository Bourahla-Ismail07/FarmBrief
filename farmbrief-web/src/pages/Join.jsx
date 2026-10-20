import { useState, useEffect, useRef } from 'react';
import { LocateFixed, CheckCircle2, ExternalLink, Loader2 } from 'lucide-react';
import { createFarmer, createPlot, getFarmer } from '../api/client';
import { getMySignup, setMySignup, clearMySignup } from '../lib/selfSession';
import { Button, Field, Banner, Card, inputClass } from '../components/ui';

const CROPS = ['tomato', 'maize', 'wheat', 'potato', 'onion', 'pepper', 'cabbage', 'bean'];
const BOT_USERNAME = import.meta.env.VITE_TELEGRAM_BOT_USERNAME || 'YourFarmBriefBot';
const POLL_INTERVAL_MS = 3000;

export default function Join() {
  // step: 1 = create account, 2 = add first crop, 3 = connect Telegram, 4 = done
  const [step, setStep] = useState(1);
  const [farmer, setFarmer] = useState(null); // { id, name, language, linking_code }
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [linked, setLinked] = useState(false);
  const pollRef = useRef(null);

  // --- Step 1 form state ---
  const [name, setName] = useState('');
  const [language, setLanguage] = useState('en');

  // --- Step 2 form state ---
  const [crop, setCrop] = useState(CROPS[0]);
  const [lat, setLat] = useState('');
  const [lon, setLon] = useState('');
  const [plantingDate, setPlantingDate] = useState('');

  // Resume an in-progress signup on this device (e.g. farmer left mid-flow).
  useEffect(() => {
    const saved = getMySignup();
    if (!saved) return;
    setFarmer(saved);
    setStep(saved.step || 1);
  }, []);

  // Poll for the Telegram link completing while on step 3.
  useEffect(() => {
    if (step !== 3 || !farmer) return;
    pollRef.current = setInterval(async () => {
      const res = await getFarmer(farmer.id);
      if (res.ok && res.data.telegram_linked) {
        setLinked(true);
        clearInterval(pollRef.current);
      }
    }, POLL_INTERVAL_MS);
    return () => clearInterval(pollRef.current);
  }, [step, farmer]);

  async function handleCreateAccount(e) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    const res = await createFarmer({ name, language });
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    const nextFarmer = { ...res.data, step: 2 };
    setFarmer(nextFarmer);
    setMySignup(nextFarmer);
    setStep(2);
  }

  async function handleAddCrop(e) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    const res = await createPlot({
      farmer_id: farmer.id,
      crop,
      lat: parseFloat(lat),
      lon: parseFloat(lon),
      planting_date: plantingDate,
    });
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    const nextFarmer = { ...farmer, step: 3 };
    setFarmer(nextFarmer);
    setMySignup(nextFarmer);
    setStep(3);
  }

  function useMyLocation() {
    if (!navigator.geolocation) {
      setError('Location isn\u2019t available in this browser — enter coordinates manually.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(pos.coords.latitude.toFixed(4));
        setLon(pos.coords.longitude.toFixed(4));
      },
      () => setError('Couldn\u2019t get your location — enter coordinates manually.')
    );
  }

  function handleFinish() {
    clearMySignup();
  }

  const deepLink = farmer ? `https://t.me/${BOT_USERNAME}?start=${farmer.linking_code}` : '';

  if (linked) {
    return (
      <Card className="p-8 text-center flex flex-col items-center gap-3">
        <CheckCircle2 size={36} className="text-[var(--color-leaf)]" />
        <p className="font-display font-bold text-lg">You're all set, {farmer.name}!</p>
        <p className="text-sm text-[var(--color-ink)]/60 max-w-sm">
          You'll get a Telegram message every morning with today's irrigation number for your crop.
        </p>
        <Button className="mt-2" onClick={handleFinish}>Done</Button>
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-6 max-w-md mx-auto">
      <div>
        <h1 className="font-display font-extrabold text-2xl text-[var(--color-leaf)]">
          {step === 1 && 'Create your account'}
          {step === 2 && 'Add your first crop'}
          {step === 3 && 'Connect Telegram'}
        </h1>
        <p className="text-sm text-[var(--color-ink)]/60 mt-1">
          {step === 1 && 'Get daily irrigation numbers sent straight to Telegram.'}
          {step === 2 && 'Crop, location, and planting date for your plot.'}
          {step === 3 && 'One last step — connect your Telegram to start receiving messages.'}
        </p>
      </div>

      {error && <Banner kind="error">{error}</Banner>}

      {step === 1 && (
        <Card className="p-5">
          <form onSubmit={handleCreateAccount} className="flex flex-col gap-4">
            <Field label="Full name">
              <input required className={inputClass()} value={name} onChange={(e) => setName(e.target.value)} placeholder="Amina K." />
            </Field>
            <Field label="Preferred language">
              <select className={inputClass()} value={language} onChange={(e) => setLanguage(e.target.value)}>
                <option value="en">English</option>
                <option value="fr">Français</option>
                <option value="ar">العربية</option>
              </select>
            </Field>
            <Button type="submit" disabled={submitting} className="mt-1 self-start">
              {submitting ? 'Saving…' : 'Continue'}
            </Button>
          </form>
        </Card>
      )}

      {step === 2 && (
        <Card className="p-5">
          <form onSubmit={handleAddCrop} className="flex flex-col gap-4">
            <Field label="Crop">
              <select className={inputClass()} value={crop} onChange={(e) => setCrop(e.target.value)}>
                {CROPS.map((c) => <option key={c} value={c} className="capitalize">{c}</option>)}
              </select>
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Latitude">
                <input required type="number" step="any" className={inputClass()} value={lat} onChange={(e) => setLat(e.target.value)} placeholder="31.6" />
              </Field>
              <Field label="Longitude">
                <input required type="number" step="any" className={inputClass()} value={lon} onChange={(e) => setLon(e.target.value)} placeholder="-7.9" />
              </Field>
            </div>
            <button type="button" onClick={useMyLocation} className="self-start text-xs font-medium text-[var(--color-water)] flex items-center gap-1.5">
              <LocateFixed size={14} /> Use my current location
            </button>
            <Field label="Planting date">
              <input required type="date" className={inputClass()} value={plantingDate} onChange={(e) => setPlantingDate(e.target.value)} />
            </Field>
            <Button type="submit" disabled={submitting} className="mt-1 self-start">
              {submitting ? 'Saving…' : 'Continue'}
            </Button>
          </form>
        </Card>
      )}

      {step === 3 && (
        <Card className="p-6 flex flex-col items-center gap-4 text-center">
          <p className="text-sm text-[var(--color-ink)]/70">
            Tap the button below, then hit <strong>Start</strong> in Telegram. This page
            updates automatically once you're connected — no need to refresh.
          </p>
          <a
            href={deepLink}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold bg-[var(--color-water)] text-white hover:bg-[var(--color-water-light)]"
          >
            <ExternalLink size={16} /> Open Telegram
          </a>
          <div className="flex items-center gap-2 text-xs text-[var(--color-ink)]/50 mt-2">
            <Loader2 size={14} className="animate-spin" /> Waiting for you to connect…
          </div>
        </Card>
      )}
    </div>
  );
}
