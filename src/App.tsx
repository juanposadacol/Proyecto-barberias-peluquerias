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
  import('./features/admin/ReportingPages').then((module) => ({ default: module.DashboardPage })),
);
const CustomersPage = lazy(() =>
  import('./features/admin/ReportingPages').then((module) => ({ default: module.CustomersPage })),
);
const CustomerDetailPage = lazy(() =>
  import('./features/admin/ReportingPages').then((module) => ({
    default: module.CustomerDetailPage,
  })),
);
const ReportsPage = lazy(() =>
  import('./features/admin/ReportingPages').then((module) => ({ default: module.ReportsPage })),
);
const SalesHistoryPage = lazy(() =>
  import('./features/admin/ReportingPages').then((module) => ({
    default: module.SalesHistoryPage,
  })),
);
const SaleDetailPage = lazy(() =>
  import('./features/admin/ReportingPages').then((module) => ({ default: module.SaleDetailPage })),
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
  import('./features/admin/SettingsPage').then((module) => ({ default: module.SettingsPage })),
);
const TeamPage = lazy(() =>
  import('./features/admin/TeamPage').then((module) => ({ default: module.TeamPage })),
);
const OnboardingPage = lazy(() =>
  import('./features/admin/OnboardingPage').then((module) => ({ default: module.OnboardingPage })),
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
          <Route path="clientes" element={<CustomersPage />} />
          <Route path="clientes/:customerId" element={<CustomerDetailPage />} />
          <Route path="reportes" element={<ReportsPage />} />
          <Route path="ventas" element={<SalesHistoryPage />} />
          <Route path="ventas/:saleId" element={<SaleDetailPage />} />
          <Route path="configuracion" element={<SettingsPage />} />
          <Route path="equipo" element={<TeamPage />} />
          <Route path="puesta-en-marcha" element={<OnboardingPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
