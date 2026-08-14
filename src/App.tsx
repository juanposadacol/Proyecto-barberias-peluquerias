import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { StatePanel } from './components/StatePanel';

const PublicSitePage = lazy(() =>
  import('./features/tenant/PublicSitePage').then((module) => ({
    default: module.PublicSitePage,
  })),
);

const AdminLayout = lazy(() =>
  import('./features/admin/AdminApp').then((module) => ({ default: module.AdminLayout })),
);
const AdminLoginPage = lazy(() =>
  import('./features/admin/AdminApp').then((module) => ({ default: module.AdminLoginPage })),
);
const DashboardPage = lazy(() =>
  import('./features/admin/AdminApp').then((module) => ({ default: module.DashboardPage })),
);
const AgendaPage = lazy(() =>
  import('./features/admin/AdminApp').then((module) => ({ default: module.AgendaPage })),
);
const ServicesPage = lazy(() =>
  import('./features/admin/AdminApp').then((module) => ({ default: module.ServicesPage })),
);
const BarbersPage = lazy(() =>
  import('./features/admin/AdminApp').then((module) => ({ default: module.BarbersPage })),
);
const HoursPage = lazy(() =>
  import('./features/admin/AdminApp').then((module) => ({ default: module.HoursPage })),
);
const PosPage = lazy(() =>
  import('./features/admin/PosPage').then((module) => ({ default: module.PosPage })),
);
const SettingsPage = lazy(() =>
  import('./features/admin/AdminApp').then((module) => ({ default: module.SettingsPage })),
);

export function App() {
  return (
    <Suspense fallback={<StatePanel title="Cargando…">Un momento.</StatePanel>}>
      <Routes>
        <Route path="/" element={<PublicSitePage />} />
        <Route path="/admin/login" element={<AdminLoginPage />} />
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="agenda" element={<AgendaPage />} />
          <Route path="servicios" element={<ServicesPage />} />
          <Route path="barberos" element={<BarbersPage />} />
          <Route path="horarios" element={<HoursPage />} />
          <Route path="pos" element={<PosPage />} />
          <Route path="configuracion" element={<SettingsPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
