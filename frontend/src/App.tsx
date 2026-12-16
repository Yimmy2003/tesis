import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from './hooks/AuthContext';
import { useAuth } from './hooks/useAuth';
import { ToastProvider } from './hooks/ToastContext';
import { Layout } from './components/Layout';
import { AdminRoute } from './components/AdminRoute';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { DeportistasPage } from './pages/DeportistasPage';
import { DeportistaFormPage } from './pages/DeportistaFormPage';
import { DeportistaDetailPage } from './pages/DeportistaDetailPage';
import { TiemposPage } from './pages/TiemposPage';
import { PagosPage } from './pages/PagosPage';
import { ConfiguracionPage } from './pages/ConfiguracionPage';
import { UsuariosPage } from './pages/UsuariosPage';
import { AgregarProfesorPage } from './pages/AgregarProfesorPage';
import { ClubesPage } from './pages/ClubesPage';
import { ClubFormPage } from './pages/ClubFormPage';
import { DeportistaEditPage } from './pages/DeportistaEditPage';
import { AsistenciaPage } from './pages/AsistenciaPage';
import { HistorialAsistenciaPage } from './pages/HistorialAsistenciaPage';
import { CartasPage } from './pages/CartasPage';
import { SociosPage } from './pages/SociosPage';
import { SocioDetailPage } from './pages/SocioDetailPage';
import { SocioFormPage } from './pages/SocioFormPage';
import { CompetenciasPage } from './pages/CompetenciasPage';
import { CompetenciaDetailPage } from './pages/CompetenciaDetailPage';
import { CompetenciaFormPage } from './pages/CompetenciaFormPage';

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
                <Route path="/deportistas/:id/editar" element={<DeportistaEditPage />} />
                <Route path="/tiempos" element={<TiemposPage />} />
                <Route path="/pagos" element={<AdminRoute><PagosPage /></AdminRoute>} />
                <Route path="/config" element={<AdminRoute><ConfiguracionPage /></AdminRoute>} />
                <Route path="/configuracion" element={<AdminRoute><Navigate to="/config" replace /></AdminRoute>} />
                <Route path="/usuarios" element={<UsuariosPage />} />
                <Route path="/agregar-profesor" element={<AdminRoute><AgregarProfesorPage /></AdminRoute>} />
                <Route path="/clubes" element={<AdminRoute><ClubesPage /></AdminRoute>} />
                <Route path="/clubes/nuevo" element={<AdminRoute><ClubFormPage /></AdminRoute>} />
                <Route path="/clubes/:id/editar" element={<AdminRoute><ClubFormPage /></AdminRoute>} />
                <Route path="/asistencia" element={<AsistenciaPage />} />
                <Route path="/asistencia/historial" element={<HistorialAsistenciaPage />} />
                <Route path="/horarios" element={<AdminRoute><Navigate to="/config?tab=horarios" replace /></AdminRoute>} />
                <Route path="/cartas" element={<CartasPage />} />
                <Route path="/socios" element={<SociosPage />} />
                <Route path="/socios/nuevo" element={<SocioFormPage />} />
                <Route path="/socios/:id" element={<SocioDetailPage />} />
                <Route path="/socios/:id/editar" element={<SocioFormPage />} />
                <Route path="/competencias" element={<CompetenciasPage />} />
                <Route path="/competencias/nueva" element={<CompetenciaFormPage />} />
                <Route path="/competencias/:id" element={<CompetenciaDetailPage />} />
                <Route path="/competencias/:id/editar" element={<CompetenciaFormPage />} />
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
