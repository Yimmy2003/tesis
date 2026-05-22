import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, useAuth } from './hooks/useAuth';
import { ToastProvider } from './hooks/useToast';
import { Layout } from './components/Layout';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { DeportistasPage } from './pages/DeportistasPage';
import { DeportistaFormPage } from './pages/DeportistaFormPage';
import { DeportistaDetailPage } from './pages/DeportistaDetailPage';
import { TiemposPage } from './pages/TiemposPage';
import { PagosPage } from './pages/PagosPage';
import { ConfigPage } from './pages/ConfigPage';
import { UsuariosPage } from './pages/UsuariosPage';
import { AgregarProfesorPage } from './pages/AgregarProfesorPage';

const queryClient = new QueryClient();

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useAuth();

  if (isLoading) return null;
  if (!user) return <Navigate to="/login" />;

  return <>{children}</>;
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="/*"
        element={
          <ProtectedRoute>
            <Layout>
              <Routes>
                <Route path="/" element={<DashboardPage />} />
                <Route path="/deportistas" element={<DeportistasPage />} />
                <Route path="/deportistas/nuevo" element={<DeportistaFormPage />} />
                <Route path="/deportistas/:id" element={<DeportistaDetailPage />} />
                <Route path="/tiempos" element={<TiemposPage />} />
                <Route path="/pagos" element={<PagosPage />} />
                <Route path="/config" element={<ConfigPage />} />
                <Route path="/usuarios" element={<UsuariosPage />} />
                <Route path="/agregar-profesor" element={<AgregarProfesorPage />} />
              </Routes>
            </Layout>
          </ProtectedRoute>
        }
      />
    </Routes>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <ToastProvider>
            <AppRoutes />
          </ToastProvider>
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
