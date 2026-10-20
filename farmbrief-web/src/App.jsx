import { Routes, Route } from 'react-router-dom';
import AppShell from './components/AppShell';
import Dashboard from './pages/Dashboard';
import FarmerDetail from './pages/FarmerDetail';
import Settings from './pages/Settings';
import Join from './pages/Join';

export default function App() {
  return (
    <Routes>
      {/* /join is farmer-facing self-registration — deliberately outside
          the admin AppShell (no admin nav clutter for a farmer signing
          up on their own phone). */}
      <Route path="/join" element={<div className="min-h-screen bg-[var(--color-wheat)] px-4 py-8"><Join /></div>} />

      <Route element={<AppShell />}>
        <Route path="/" element={<Dashboard />} />
        <Route path="/farmers/:id" element={<FarmerDetail />} />
        <Route path="/settings" element={<Settings />} />
      </Route>
    </Routes>
  );
}
