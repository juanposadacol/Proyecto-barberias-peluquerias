import { Navigate, Route, Routes } from 'react-router-dom';

function FoundationPage() {
  return (
    <main className="centered-page">
      <p className="eyebrow">Proyecto Barberías</p>
      <h1>Fundación multi-tenant</h1>
      <p>La aplicación está lista para conectarse a su proyecto Supabase independiente.</p>
    </main>
  );
}

export function App() {
  return (
    <Routes>
      <Route path="/" element={<FoundationPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
