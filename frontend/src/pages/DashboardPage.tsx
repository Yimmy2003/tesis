import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../hooks/useAuth';
import { Icon, type IconName } from '../components/ui/Icon';
import { asistenciaService, deportivoService, pagoHistorialService, unwrapList } from '../services/api';
import type { CobranzaResponse } from '../types';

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

  const { data: resumenSemanal } = useQuery({
    queryKey: ['asistencias', 'resumen_semanal'],
    queryFn: () => asistenciaService.getResumenSemanal().then((r) => r.data),
  });

  const { data: novatos } = useQuery({
    queryKey: ['deportistas', 'novatos'],
    queryFn: () => deportivoService.getAll({ es_novato: true }).then((r) => unwrapList(r.data)),
    enabled: isAdmin,
  });

  const novatosPendientes = novatos?.filter((d) => d.requiere_revision_novato) ?? [];

  const { data: cobranza } = useQuery({
    queryKey: ['cobranza'],
    queryFn: () => pagoHistorialService.cobranza().then((r) => r.data as CobranzaResponse),
    enabled: isAdmin,
  });

  const limiteDias = cobranza ? {
    dia: cobranza.dia_limite_pagos,
    hoy: new Date().getDate(),
  } : null;

  const avisoLimite = limiteDias
    ? limiteDias.hoy > limiteDias.dia
      ? `El día límite de pago fue el ${limiteDias.dia} de este mes`
      : limiteDias.hoy === limiteDias.dia
        ? `Hoy vence el día límite de pago (${limiteDias.dia})`
        : `Quedan ${limiteDias.dia - limiteDias.hoy} día${limiteDias.dia - limiteDias.hoy !== 1 ? 's' : ''} para el día límite (${limiteDias.dia})`
    : null;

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
            <div className="inline-flex p-2 rounded-lg bg-blue-50 bg-opacity-10 mb-3">
              <Icon name={card.icon} className="w-6 h-6 text-blue-500" />
            </div>
            <h3 className="text-lg font-semibold text-slate-800">{card.title}</h3>
            <p className="text-slate-500 text-sm">{card.desc}</p>
          </Link>
        ))}
      </div>

      {/* Asistencia semanal */}
      {resumenSemanal && resumenSemanal.total_registros > 0 && (
        <div className="bg-white p-5 rounded-lg shadow-sm border border-slate-200">
          <div className="flex items-center gap-2 mb-4">
            <Icon name="calendar" className="w-5 h-5 text-blue-500" />
            <h3 className="font-semibold text-slate-800">Asistencia de la semana</h3>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
            <div className="p-3 bg-slate-50 rounded text-center">
              <div className="text-2xl font-bold text-slate-800">{resumenSemanal.total_registros}</div>
              <div className="text-xs text-slate-500">Registros</div>
            </div>
            <div className="p-3 bg-green-50 rounded text-center">
              <div className="text-2xl font-bold text-green-600">{resumenSemanal.total_presentes}</div>
              <div className="text-xs text-slate-500">Presentes</div>
            </div>
            <div className="p-3 bg-red-50 rounded text-center">
              <div className="text-2xl font-bold text-red-600">{resumenSemanal.total_registros - resumenSemanal.total_presentes}</div>
              <div className="text-xs text-slate-500">Ausentes</div>
            </div>
            <div className="p-3 bg-blue-50 rounded text-center">
              <div className="text-2xl font-bold text-blue-600">{resumenSemanal.porcentaje_semanal}%</div>
              <div className="text-xs text-slate-500">Asistencia</div>
            </div>
          </div>

          {resumenSemanal.clubes.length > 0 && (
            <div>
              <h4 className="text-sm font-medium text-slate-600 mb-2">Por club</h4>
              <div className="space-y-2">
                {resumenSemanal.clubes.map((club) => (
                  <div key={club.club_id} className="flex items-center gap-3 text-sm">
                    <span className="font-medium text-slate-700 truncate min-w-0 flex-1">{club.club_nombre}</span>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs text-slate-500">{club.presentes}/{club.total_registros}</span>
                      <span className={`font-semibold ${
                        club.porcentaje >= 80 ? 'text-green-600' :
                        club.porcentaje >= 50 ? 'text-yellow-600' : 'text-red-600'
                      }`}>
                        {club.porcentaje}%
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {isAdmin && novatosPendientes.length > 0 && (
        <div className="bg-white p-5 rounded-lg shadow-sm border border-orange-200">
          <div className="flex items-center gap-2 mb-4">
            <span className="text-orange-500 text-lg">⚠</span>
            <h3 className="font-semibold text-orange-800">Novatos pendientes de revisión</h3>
            <span className="px-2 py-0.5 bg-orange-100 text-orange-700 rounded text-xs font-medium">
              {novatosPendientes.length}
            </span>
          </div>
          <div className="space-y-2">
            {novatosPendientes.map((n) => (
              <Link
                key={n.id}
                to={`/deportistas/${n.id}`}
                className="flex items-center justify-between p-3 bg-orange-50 rounded hover:bg-orange-100 transition-colors"
              >
                <div>
                  <span className="font-medium text-slate-800">{n.nombre} {n.apellido}</span>
                  {n.tiempo_en_novato && (
                    <span className="text-xs text-orange-600 ml-2">{n.tiempo_en_novato}</span>
                  )}
                </div>
                <span className="text-blue-600 text-sm hover:underline">Ver →</span>
              </Link>
            ))}
          </div>
        </div>
      )}

      {isAdmin && cobranza && (
        <div className="bg-white p-5 rounded-lg shadow-sm border border-red-200">
          <div className="flex items-center gap-2 mb-4">
            <Icon name="payment" className="w-5 h-5 text-red-500" />
            <h3 className="font-semibold text-red-800">Cobranza del mes</h3>
            {cobranza.morosos_actual > 0 && (
              <span className="px-2 py-0.5 bg-red-100 text-red-700 rounded text-xs font-medium">
                {cobranza.morosos_actual} moroso{cobranza.morosos_actual !== 1 ? 's' : ''} este mes
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
            <div className="p-3 bg-red-50 rounded text-center">
              <div className="text-2xl font-bold text-red-600">{cobranza.morosos_actual}</div>
              <div className="text-xs text-slate-500">Morosos del mes actual</div>
            </div>
            <div className="p-3 bg-blue-50 rounded text-center">
              <div className="text-2xl font-bold text-blue-600">${Number(cobranza.cartera_total).toLocaleString()}</div>
              <div className="text-xs text-slate-500">Cartera del mes</div>
            </div>
            <div className="p-3 bg-amber-50 rounded text-center">
              <div className="text-xl font-bold text-amber-700">{avisoLimite}</div>
              <div className="text-xs text-slate-500">Día límite de pago</div>
            </div>
          </div>

          {cobranza.results.length > 0 && (
            <div>
              <h4 className="text-sm font-medium text-slate-600 mb-2">Top 5 morosos</h4>
              <div className="space-y-2">
                {cobranza.results.slice(0, 5).map((m) => (
                  <Link
                    key={m.id}
                    to={`/deportistas/${m.id}`}
                    className="flex items-center justify-between p-3 bg-red-50 rounded hover:bg-red-100 transition-colors"
                  >
                    <div className="min-w-0">
                      <span className="font-medium text-slate-800">{m.nombre} {m.apellido}</span>
                      <span className="text-xs text-red-600 ml-2">
                        {m.meses_adeudados_count} mes{m.meses_adeudados_count !== 1 ? 'es' : ''} ({m.meses_adeudados_count * Number(cobranza.tarifa_mensual) > 0 ? `$${(m.meses_adeudados_count * Number(cobranza.tarifa_mensual)).toLocaleString()}` : ''})
                      </span>
                    </div>
                    <span className="text-xs text-slate-500">{m.meses_adeudados.slice(0, 2).join(', ')}{m.meses_adeudados.length > 2 ? '...' : ''}</span>
                  </Link>
                ))}
              </div>
              <div className="mt-3">
                <Link to="/pagos" className="text-blue-600 text-sm hover:underline">
                  Ver todos en Pagos →
                </Link>
              </div>
            </div>
          )}
        </div>
      )}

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
