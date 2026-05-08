import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

export function DashboardPage() {
  const { user, logout } = useAuth();

  const cards = [
    {
      title: 'Deportistas',
      desc: 'Ver y gestionar deportistas',
      link: '/deportistas',
      icon: '🏊',
      color: 'bg-blue-500',
    },
    {
      title: 'Registrar Tiempos',
      desc: 'Registrar tiempos de entrenamiento',
      link: '/tiempos',
      icon: '⏱️',
      color: 'bg-green-500',
    },
  ];

  const adminCards = [
    {
      title: 'Pagos Novatos',
      desc: 'Ver estado de pagos',
      link: '/pagos',
      icon: '💰',
      color: 'bg-yellow-500',
    },
    {
      title: 'Configuración',
      desc: 'Editar configuración',
      link: '/config',
      icon: '⚙️',
      color: 'bg-gray-500',
    },
  ];

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="bg-blue-600 text-white p-4 flex justify-between items-center">
        <h1 className="text-xl font-bold">AquaTrack</h1>
        <button onClick={logout} className="text-sm hover:underline">
          Cerrar Sesión
        </button>
      </header>

      <main className="p-4">
        <div className="mb-6">
          <p className="text-slate-600">
            Hola, <span className="font-semibold">{user?.nombre} {user?.apellido}</span>
            <span className="ml-2 px-2 py-1 bg-blue-100 text-blue-700 text-xs rounded">
              {user?.rol === 'admin' ? 'Administrador' : 'Profesor'}
            </span>
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {cards.map((card) => (
            <Link
              key={card.link}
              to={card.link}
              className="p-6 bg-white rounded-lg shadow hover:shadow-md transition"
            >
              <div className="text-3xl mb-2">{card.icon}</div>
              <h2 className="text-lg font-semibold text-slate-800">{card.title}</h2>
              <p className="text-slate-600 text-sm">{card.desc}</p>
            </Link>
          ))}

          {user?.rol === 'admin' &&
            adminCards.map((card) => (
              <Link
                key={card.link}
                to={card.link}
                className="p-6 bg-white rounded-lg shadow hover:shadow-md transition"
              >
                <div className="text-3xl mb-2">{card.icon}</div>
                <h2 className="text-lg font-semibold text-slate-800">{card.title}</h2>
                <p className="text-slate-600 text-sm">{card.desc}</p>
              </Link>
            ))}
        </div>
      </main>
    </div>
  );
}