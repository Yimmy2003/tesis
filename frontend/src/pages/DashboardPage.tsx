import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { Icon, type IconName } from '../components/ui/Icon';

interface CardItem {
  title: string;
  desc: string;
  link: string;
  icon: IconName;
  color: string;
}

export function DashboardPage() {
  const { user } = useAuth();
  const isAdmin = user?.rol === 'admin';

  const cards: CardItem[] = [
    {
      title: 'Deportistas',
      desc: 'Ver y gestionar deportistas',
      link: '/deportistas',
      icon: 'swimmer',
      color: 'bg-blue-500',
    },
    {
      title: 'Registrar Tiempos',
      desc: 'Registrar tiempos de entrenamiento',
      link: '/tiempos',
      icon: 'timer',
      color: 'bg-green-500',
    },
  ];

  const adminCards: CardItem[] = [
    {
      title: 'Usuarios',
      desc: 'Gestionar usuarios del sistema',
      link: '/usuarios',
      icon: 'users',
      color: 'bg-purple-500',
    },
    {
      title: 'Pagos',
      desc: 'Administrar pagos de deportistas',
      link: '/pagos',
      icon: 'payment',
      color: 'bg-yellow-500',
    },
    {
      title: 'Configuración',
      desc: 'Configurar monto mensual',
      link: '/config',
      icon: 'settings',
      color: 'bg-gray-500',
    },
    {
      title: 'Agregar Profesor',
      desc: 'Crear nuevo usuario profesor',
      link: '/agregar-profesor',
      icon: 'add-user',
      color: 'bg-indigo-500',
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-800">
          Bienvenido{isAdmin ? ' Admin' : ''}
        </h2>
        <p className="text-slate-500 text-sm mt-1">
          Panel de control de AquaTrack
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {cards.map((card) => (
          <Link
            key={card.link}
            to={card.link}
            className="p-6 bg-white rounded-lg shadow-sm border border-slate-200 hover:shadow-md hover:border-blue-300 transition-all"
          >
            <div className="text-3xl mb-2">{card.icon}</div>
            <h3 className="text-lg font-semibold text-slate-800">{card.title}</h3>
            <p className="text-slate-500 text-sm">{card.desc}</p>
          </Link>
        ))}
      </div>

      {isAdmin && (
        <>
          <h3 className="text-lg font-semibold text-slate-700 pt-2">Administración</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {adminCards.map((card) => (
              <Link
                key={card.link}
                to={card.link}
                className="p-6 bg-white rounded-lg shadow-sm border border-slate-200 hover:shadow-md hover:border-blue-300 transition-all"
              >
            <div className={`inline-flex p-2 rounded-lg ${card.color} bg-opacity-10 mb-3`}>
              <Icon name={card.icon} className={`w-6 h-6 ${card.color.replace('bg-', 'text-')}`} />
            </div>
                <h3 className="text-lg font-semibold text-slate-800">{card.title}</h3>
                <p className="text-slate-500 text-sm">{card.desc}</p>
              </Link>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
