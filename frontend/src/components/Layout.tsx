import { type ReactNode, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { Icon, type IconName } from './ui/Icon';
import { Watermark } from './Watermark';

interface NavItem {
  label: string;
  path: string;
  icon: IconName;
  adminOnly?: boolean;
}

const navItems: NavItem[] = [
  { label: 'Dashboard', path: '/', icon: 'dashboard' },
  { label: 'Deportistas', path: '/deportistas', icon: 'swimmer' },
  { label: 'Socios', path: '/socios', icon: 'users' },
  { label: 'Competencias', path: '/competencias', icon: 'play' },
  { label: 'Registrar Tiempos', path: '/tiempos', icon: 'timer' },
  { label: 'Asistencia', path: '/asistencia', icon: 'calendar' },
  { label: 'Historial Asistencia', path: '/asistencia/historial', icon: 'history' },
  { label: 'Cartas', path: '/cartas', icon: 'document' },
  { label: 'Clubes', path: '/clubes', icon: 'bank', adminOnly: true },
  { label: 'Pagos', path: '/pagos', icon: 'payment', adminOnly: true },
  { label: 'Usuarios', path: '/usuarios', icon: 'users' },
  { label: 'Agregar Profesor', path: '/agregar-profesor', icon: 'add-user', adminOnly: true },
  { label: 'Configuración del Sistema', path: '/config', icon: 'settings', adminOnly: true },
];

export function Layout({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  if (location.pathname === '/login') return <>{children}</>;

  const visibleItems = navItems.filter(
    (item) => !item.adminOnly || user?.rol === 'admin'
  );

  const navContent = (
    <>
      <div className="p-4 border-b border-slate-700 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">AquaTrack</h1>
          <p className="text-xs text-slate-400 mt-1 capitalize">{user?.rol}</p>
        </div>
        <button onClick={() => setMenuOpen(false)} className="text-white p-2.5 rounded hover:bg-slate-700 md:hidden">
          <Icon name="close" className="w-5 h-5" />
        </button>
      </div>
      <nav className="flex-1 p-2 space-y-1 overflow-y-auto">
        {visibleItems.map((item) => {
          const isActive = location.pathname === item.path;
          return (
            <Link
              key={item.path}
              to={item.path}
              onClick={() => setMenuOpen(false)}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors ${
                isActive ? 'bg-blue-600 text-white' : 'text-slate-300 hover:bg-slate-700 hover:text-white'
              }`}
            >
              <Icon name={item.icon} className="w-5 h-5 shrink-0" />
              {item.label}
            </Link>
          );
        })}
      </nav>
      <div className="p-4 border-t border-slate-700">
        <div className="text-sm text-slate-300 mb-2 truncate">{user?.first_name} {user?.last_name}</div>
        <button onClick={logout} className="w-full text-left text-sm text-slate-400 hover:text-white transition-colors flex items-center gap-2">
          <Icon name="logout" className="w-4 h-4" />
          Cerrar Sesión
        </button>
      </div>
    </>
  );

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col">
      <Watermark />

      <div className="flex items-center justify-between bg-slate-800 text-white px-4 py-3 md:hidden shrink-0 relative z-10" style={{ paddingTop: 'max(0.75rem, env(safe-area-inset-top))' }}>
        <button onClick={() => setMenuOpen(!menuOpen)} className="p-2.5 rounded hover:bg-slate-700" aria-label="Menú">
          <Icon name="menu" className="w-6 h-6" />
        </button>
        <h1 className="text-lg font-bold">AquaTrack</h1>
        <span className="text-xs text-slate-400 capitalize">{user?.rol}</span>
      </div>

      <div className="flex flex-1 min-h-0 relative z-10">
        <aside className="hidden md:flex w-64 bg-slate-800 text-white flex-col shrink-0">
          {navContent}
        </aside>

        {menuOpen && (
          <div className="fixed inset-0 z-50 md:hidden" onClick={() => setMenuOpen(false)}>
            <aside className="w-64 bg-slate-800 text-white flex flex-col h-full animate-slide-in-left" onClick={(e) => e.stopPropagation()}>
              {navContent}
            </aside>
          </div>
        )}

        <main className="flex-1 overflow-auto min-w-0 p-4 sm:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
