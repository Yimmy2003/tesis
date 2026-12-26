import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../hooks/useAuth';
import { Icon } from '../components/ui/Icon';
import { asistenciaService, deportivoService, pagoHistorialService, unwrapList } from '../services/api';
import { useToast } from '../hooks/useToast';
import type { CobranzaResponse } from '../types';
// import { DatePicker } from '../components/ui/DatePicker';  # usando inputs nativos
import { ColorBadge } from '../components/ui/ColorBadge';
import { useState, useMemo } from 'react';

interface AsistenciaDia {
  fecha: string;
  total: number;
  presentes: number;
  ausentes: number;
  porcentaje: number;
}

interface AsistenciaClub {
  club_id: number;
  club_nombre: string;
  total_registros: number;
  presentes: number;
  porcentaje: number;
}

interface ResumenSemanal {
  total_registros: number;
  total_presentes: number;
  porcentaje: number;
  clubes: AsistenciaClub[];
  dias: AsistenciaDia[];
}

interface PersonaSemana {
  id: number;
  nombre: string;
  apellido: string;
  club_nombre: string;
  categoria: string;
  dias_asistidos: number;
  dias_totales: number;
  ultima_asistencia: string | null;
  estado: 'constante' | 'con_faltas';
}

interface PersonasSemanaResponse {
  total: number;
  personas: PersonaSemana[];
}

export function DashboardPage() {
  const { user } = useAuth();
  const isAdmin = user?.rol === 'admin';
  const { addToast } = useToast();

  const hoy = new Date();
  const inicioSemanaActual = new Date(hoy);
  inicioSemanaActual.setDate(hoy.getDate() - hoy.getDay());
  const finSemanaActual = new Date(inicioSemanaActual);
  finSemanaActual.setDate(inicioSemanaActual.getDate() + 6);
  const toYmd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  const [fechaDesde, setFechaDesde] = useState<string>(toYmd(inicioSemanaActual));
  const [fechaHasta, setFechaHasta] = useState<string>(toYmd(finSemanaActual));
  const [activeTab, setActiveTab] = useState<'resumen' | 'personas'>('resumen');
  const [clubFilter, setClubFilter] = useState<number | 'all'>('all');
  const [personaSearch, setPersonaSearch] = useState('');
  const [personaFilter, setPersonaFilter] = useState<'all' | 'constantes' | 'con_faltas'>('all');
  const [semanaISO, setSemanaISO] = useState<string>('');


  const { data: resumenSemanal } = useQuery<ResumenSemanal | null>({
    queryKey: ['asistencias', 'resumen_por_fechas', fechaDesde, fechaHasta],
    queryFn: () => {
      if (!fechaDesde || !fechaHasta) return Promise.resolve(null);
      return asistenciaService.getResumenPorFechas(fechaDesde, fechaHasta).then((r) => r.data);
    },
    enabled: !!fechaDesde && !!fechaHasta,
  });

  const { data: personasSemana } = useQuery<PersonasSemanaResponse | null>({
    queryKey: ['asistencias', 'personas_semana', fechaDesde, fechaHasta, clubFilter],
    queryFn: () => {
      if (!fechaDesde || !fechaHasta) return Promise.resolve({ total: 0, personas: [] });
      return asistenciaService.getPersonasSemana(fechaDesde, fechaHasta, clubFilter === 'all' ? undefined : clubFilter).then((r) => r.data);
    },
    enabled: !!fechaDesde && !!fechaHasta,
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


  const formatDia = (fecha: string) => {
    const d = new Date(fecha + 'T12:00:00');
    const dias = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
    const meses = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    return `${dias[d.getDay()]} ${d.getDate()} ${meses[d.getMonth()]}`;
  };

  const getAsistenciaIcon = (porcentaje: number): string => {
    if (porcentaje >= 90) return '🔵';
    if (porcentaje >= 60) return '🟢';
    return '🔴';
  };

  const filteredPersonas = useMemo(() => {
    const personas = personasSemana?.personas ?? [];
    return personas.filter((p) => {
      const matchSearch = !personaSearch || 
        `${p.nombre} ${p.apellido}`.toLowerCase().includes(personaSearch.toLowerCase()) ||
        p.club_nombre.toLowerCase().includes(personaSearch.toLowerCase());
      const matchFilter = personaFilter === 'all' || 
        (personaFilter === 'constantes' && p.estado === 'constante') ||
        (personaFilter === 'con_faltas' && p.estado === 'con_faltas');
      return matchSearch && matchFilter;
    });
  }, [personasSemana, personaSearch, personaFilter]);





  const renderKPICard = (props: {
    icon: React.ReactNode;
    iconBg: string;
    iconColor: string;
    label: string;
    value: string | number;
    subtitle: string;
    borderColor: string;
  }) => (
    <div className={`bg-white border border-slate-200 rounded-lg p-4 hover:shadow-sm hover:border-${props.borderColor}-200 transition-all`}>
      <div className="flex items-center justify-between mb-2">
        <div className={`w-10 h-10 rounded-lg ${props.iconBg} flex items-center justify-center`}>
          {props.icon}
        </div>
        <span className="text-xs text-slate-500">{props.label}</span>
      </div>
      <div className="tabular-nums text-3xl font-bold text-slate-800">{props.value}</div>
      <div className="text-xs text-slate-500 mt-1">{props.subtitle}</div>
    </div>
  );

  const renderPorDiaTable = () => {
    if (!resumenSemanal?.dias) return null;
    return (
      <div className="mt-6">
        <h4 className="font-medium text-slate-700 mb-3">Por día</h4>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="p-3 text-left text-slate-600 font-medium">Día</th>
                <th className="p-3 text-right text-slate-600 font-medium tabular-nums">Total</th>
                <th className="p-3 text-right text-slate-600 font-medium tabular-nums">Presentes</th>
                <th className="p-3 text-right text-slate-600 font-medium tabular-nums">Ausentes</th>
                <th className="p-3 text-right text-slate-600 font-medium tabular-nums">%</th>
              </tr>
            </thead>
            <tbody>
              {resumenSemanal.dias?.map((dia) => (
                <tr key={dia.fecha} className="border-t border-slate-100 hover:bg-slate-50/50">
                  <td className="p-3 text-slate-700 font-medium">{formatDia(dia.fecha)}</td>
                  <td className="p-3 tabular-nums text-right">{dia.total}</td>
                  <td className="p-3 tabular-nums text-right text-green-600">{dia.presentes}</td>
                  <td className="p-3 tabular-nums text-right text-red-600">{dia.ausentes}</td>
                  <td className="p-3 tabular-nums text-right font-semibold">{getAsistenciaIcon(dia.porcentaje)} {dia.porcentaje}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  };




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


      {/* Asistencia por período - REDISEÑO COMPLETO */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="px-4 sm:px-6 py-4 border-b border-slate-200 flex flex-col gap-4">
          <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
            <div className="flex items-center gap-2 min-w-0">
              <span className="inline-flex p-2 rounded-lg bg-blue-50 shrink-0">
                <svg className="w-5 h-5 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
              </span>
              <div className="min-w-0">
                <h3 className="text-lg font-semibold text-slate-800">Asistencia por período</h3>
                <p className="text-xs text-slate-500 mt-0.5 tabular-nums">{formatDia(fechaDesde)} - {formatDia(fechaHasta)}</p>
              </div>
            </div>


          </div>

          <div className="flex flex-col sm:flex-row sm:items-end gap-3">
            <div className="w-full sm:w-auto flex flex-col sm:flex-row gap-2">
              <div className="flex-1 sm:w-44">
                <label className="block text-xs font-medium text-slate-500 mb-1">Desde</label>
                <input
                  type="date"
                  value={fechaDesde}
                  onChange={(e) => setFechaDesde(e.target.value)}
                  min="2020-01-01"
                  max={toYmd(new Date())}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                />
              </div>
              <div className="flex-1 sm:w-44">
                <label className="block text-xs font-medium text-slate-500 mb-1">Hasta</label>
                <input
                  type="date"
                  value={fechaHasta}
                  onChange={(e) => setFechaHasta(e.target.value)}
                  min="2020-01-01"
                  max={toYmd(new Date())}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                />
              </div>
            </div>
            <div className="w-full sm:w-56">
              <label className="block text-xs font-medium text-slate-500 mb-1">Club</label>
              <select
                value={clubFilter}
                onChange={(e) => setClubFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
              >
                <option value="all">Todos los clubes</option>
                {(resumenSemanal?.clubes || []).map((c) => (
                  <option key={c.club_id} value={c.club_id}>{c.club_nombre}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-slate-500 mr-1">Períodos rápidos:</span>
            {['Esta semana', 'Semana anterior', 'Últimos 30 días'].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => {
                  const hoy = new Date();
                  let desde: Date;
                  let hasta: Date;
                  if (preset === 'Esta semana') {
                    const inicio = new Date();
                    inicio.setDate(hoy.getDate() - hoy.getDay());
                    desde = inicio;
                    hasta = new Date(inicio);
                    hasta.setDate(inicio.getDate() + 6);
                  } else if (preset === 'Semana anterior') {
                    const inicio = new Date();
                    inicio.setDate(hoy.getDate() - hoy.getDay() - 7);
                    desde = inicio;
                    hasta = new Date(inicio);
                    hasta.setDate(inicio.getDate() + 6);
                  } else {
                    desde = new Date();
                    desde.setDate(hoy.getDate() - 29);
                    hasta = hoy;
                  }
                  setFechaDesde(toYmd(desde));
                  setFechaHasta(toYmd(hasta));
                }}
                className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-800 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors whitespace-nowrap"
              >
                {preset}
              </button>
            ))}
            <span className="text-xs text-slate-500 mx-1">|</span>
            <label className="flex items-center gap-1 text-xs text-slate-500">Semana ISO:</label>
            <input
              type="week"
              value={semanaISO}
              onChange={(e) => {
                setSemanaISO(e.target.value);
                if (e.target.value) {
                  const [year, week] = e.target.value.split('-W').map(Number);
                  const primeraSem = new Date(year, 0, 1);
                  const diaPrimeraSem = primeraSem.getDay() || 7;
                  const offset = (diaPrimeraSem <= 4 ? 1 : 8) - diaPrimeraSem;
                  const inicioSemana = new Date(primeraSem);
                  inicioSemana.setDate(primeraSem.getDate() + offset + (week - 1) * 7);
                  const finSemana = new Date(inicioSemana);
                  finSemana.setDate(inicioSemana.getDate() + 6);
                  setFechaDesde(toYmd(inicioSemana));
                  setFechaHasta(toYmd(finSemana));
                }
              }}
              className="px-2 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
            />
          </div>
        </div>

        {resumenSemanal && resumenSemanal.total_registros > 0 ? (
          <>
            <div className="p-4 sm:p-6 border-b border-slate-200">
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
                {renderKPICard({
                  icon: (<svg className="w-5 h-5 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" /></svg>),
                  iconBg: 'bg-blue-50', iconColor: 'text-blue-500', label: 'Total',
                  value: resumenSemanal.total_registros,
                  subtitle: 'Registros totales',
                  borderColor: 'blue',
                })}
                {renderKPICard({
                  icon: (<svg className="w-5 h-5 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>),
                  iconBg: 'bg-green-50', iconColor: 'text-green-500', label: 'Presentes',
                  value: resumenSemanal.total_presentes,
                  subtitle: `Presentes · ${resumenSemanal.total_registros > 0 ? ((resumenSemanal.total_presentes / resumenSemanal.total_registros) * 100).toFixed(1) : 0}% del total`,
                  borderColor: 'green',
                })}
                {renderKPICard({
                  icon: (<svg className="w-5 h-5 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>),
                  iconBg: 'bg-red-50', iconColor: 'text-red-500', label: 'Ausentes',
                  value: resumenSemanal.total_registros - resumenSemanal.total_presentes,
                  subtitle: `Ausentes · ${resumenSemanal.total_registros > 0 ? (((resumenSemanal.total_registros - resumenSemanal.total_presentes) / resumenSemanal.total_registros) * 100).toFixed(1) : 0}% del total`,
                  borderColor: 'red',
                })}
                {renderKPICard({
                  icon: (<svg className="w-5 h-5 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg>),
                  iconBg: 'bg-blue-50', iconColor: 'text-blue-500', label: 'Asistencia',
                  value: `${resumenSemanal.porcentaje}%`,
                  subtitle: 'Promedio semanal',
                  borderColor: 'blue',
                })}
              </div>
            </div>

            <div className="p-4 sm:p-6">
              <div className="mb-4">
                <div className="flex flex-wrap gap-2 bg-slate-100 rounded-lg p-1">
                  {(['resumen', 'personas'] as const).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setActiveTab(tab)}
                      className={`px-3 sm:px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
                        activeTab === tab ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'
                      }`}
                    >
                      {tab === 'resumen' ? 'Resumen por día' : 'Personas de la semana'}
                    </button>
                  ))}
                </div>
              </div>

              {activeTab === 'resumen' && (
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 min-w-0">
                  <div className="min-w-0">
                    {renderPorDiaTable()}
                  </div>

                  <div className="min-w-0">
                    <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 h-full">
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
                        <h4 className="font-semibold text-slate-800 flex items-center gap-2">
                          <svg className="w-5 h-5 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
                          </svg>
                          Por club
                        </h4>
                        {clubFilter !== 'all' && (
                          <button type="button" onClick={() => setClubFilter('all')} className="text-xs text-blue-600 hover:text-blue-700 font-medium self-start sm:self-auto">
                            Ver todos
                          </button>
                        )}
                      </div>
                      <div className="space-y-3">
                        {(resumenSemanal.clubes || []).map((club) => (
                          <button
                            key={club.club_id}
                            type="button"
                            onClick={() => setClubFilter(club.club_id)}
                            className={`w-full text-left p-4 border rounded-lg transition-all ${clubFilter === club.club_id ? 'border-blue-300 bg-blue-50/40' : 'border-slate-200 bg-white hover:border-blue-200 hover:shadow-sm'}`}
                          >
                            <div className="flex items-start justify-between gap-3 mb-2 min-w-0">
                              <span className="font-medium text-slate-800 truncate">{club.club_nombre}</span>
                              <div className="shrink-0"><ColorBadge porcentaje={club.porcentaje} showPercentage={true} size="sm" /></div>
                            </div>
                            <div className="flex items-center gap-3 text-sm min-w-0">
                              <span className="text-slate-500 tabular-nums whitespace-nowrap">{club.presentes}/{club.total_registros}</span>
                              <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden min-w-[60px]">
                                <div className={`h-full rounded-full transition-all duration-300 ${club.porcentaje >= 90 ? 'bg-blue-500' : club.porcentaje >= 60 ? 'bg-green-500' : 'bg-red-500'}`} style={{ width: `${club.porcentaje}%` }} />
                              </div>
                              <span className="text-xs text-slate-500 tabular-nums w-12 text-right shrink-0">{club.porcentaje}%</span>
                            </div>
                          </button>
                        ))}
                        {(resumenSemanal.clubes || []).length === 0 && (
                          <div className="text-center py-8 text-slate-500">No hay datos de clubes para este período</div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'personas' && (
                <div className="space-y-4 min-w-0">
                  <div className="bg-white border border-slate-200 rounded-xl p-4">
                    <div className="flex flex-col lg:flex-row gap-3">
                      <div className="flex-1 relative min-w-0">
                        <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                        </svg>
                        <input
                          type="text"
                          placeholder="Buscar por nombre, apellido o club..."
                          value={personaSearch}
                          onChange={(e) => setPersonaSearch(e.target.value)}
                          className="w-full pl-10 pr-4 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </div>
                      <select
                        value={personaFilter}
                        onChange={(e) => setPersonaFilter(e.target.value as 'all' | 'constantes' | 'con_faltas')}
                        className="px-3 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white w-full sm:w-auto"
                      >
                        <option value="all">Todos</option>
                        <option value="constantes">Constantes</option>
                        <option value="con_faltas">Con faltas</option>
                      </select>
                      <div className="text-sm text-slate-500 flex items-center tabular-nums whitespace-nowrap">
                        {filteredPersonas.length} de {personasSemana?.total || 0} personas
                      </div>
                    </div>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[760px] text-sm">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-200">
                            <th className="p-3 text-left text-slate-600 font-medium">Persona</th>
                            <th className="p-3 text-left text-slate-600 font-medium">Club</th>
                            <th className="p-3 text-left text-slate-600 font-medium">Categoría</th>
                            <th className="p-3 text-right text-slate-600 font-medium tabular-nums">Asistencia</th>
                            <th className="p-3 text-left text-slate-600 font-medium">Última asistencia</th>
                            <th className="p-3 text-left text-slate-600 font-medium">Estado</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredPersonas.length > 0 ? (
                            filteredPersonas.map((p: PersonaSemana) => (
                              <tr key={p.id} className="border-t border-slate-100 hover:bg-slate-50/50">
                                <td className="p-3">
                                  <div className="font-medium text-slate-800">{p.nombre} {p.apellido}</div>
                                </td>
                                <td className="p-3 text-slate-600 max-w-[220px] truncate">{p.club_nombre}</td>
                                <td className="p-3">
                                  <span className="text-xs px-2 py-0.5 bg-slate-100 text-slate-600 rounded">{p.categoria}</span>
                                </td>
                                <td className="p-3 text-right tabular-nums font-medium">
                                  <span className="text-slate-800">{p.dias_asistidos}/{p.dias_totales}</span>
                                  <div className="w-24 h-1.5 bg-slate-100 rounded-full mt-1 overflow-hidden ml-auto">
                                    <div className="h-full bg-blue-500 rounded-full transition-all duration-300" style={{ width: `${p.dias_totales > 0 ? (p.dias_asistidos / p.dias_totales) * 100 : 0}%` }} />
                                  </div>
                                </td>
                                <td className="p-3 text-slate-600 tabular-nums whitespace-nowrap">
                                  {p.ultima_asistencia ? formatDia(p.ultima_asistencia) : '—'}
                                </td>
                                <td className="p-3">
                                  <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${p.estado === 'constante' ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}`}>
                                    {p.estado === 'constante' ? 'Constante' : 'Con faltas'}
                                  </span>
                                </td>
                              </tr>
                            ))
                          ) : (
                            <tr>
                              <td colSpan={6} className="p-8 text-center text-slate-500">
                                No se encontraron personas con los filtros actuales
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="p-10 text-center">
            <div className="text-slate-300 mb-3">
              <svg className="w-14 h-14 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
            </div>
            <p className="text-slate-700 font-medium">No hay registros para el período seleccionado</p>
            <p className="text-sm text-slate-500 mt-1">Prueba otro rango de fechas o cambia el club.</p>
          </div>
        )}
      </div>

      {isAdmin && cobranza && (
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="px-4 sm:px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <span className="inline-flex p-2 rounded-lg bg-red-50 shrink-0">
                <Icon name="payment" className="w-5 h-5 text-red-500" />
              </span>
              <div className="min-w-0">
                <h3 className="text-lg font-semibold text-slate-800">Cobranza del mes</h3>
                <p className="text-xs text-slate-500 mt-0.5">Seguimiento de pagos y morosidad</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {cobranza.morosos_actual > 0 && (
                <span className="px-2.5 py-1 bg-red-50 text-red-700 border border-red-100 rounded-full text-xs font-medium tabular-nums">
                  {cobranza.morosos_actual} moroso{cobranza.morosos_actual !== 1 ? 's' : ''} este mes
                </span>
              )}
              <Link to="/pagos" className="px-3 py-2 text-sm font-medium text-slate-600 hover:text-slate-800 hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors whitespace-nowrap">
                Ver pagos
              </Link>
            </div>
          </div>

          <div className="p-4 sm:p-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 mb-6">
              <div className="bg-white border border-slate-200 rounded-lg p-4 min-w-0">
                <div className="flex items-center justify-between mb-2 gap-2">
                  <div className="w-10 h-10 rounded-lg bg-red-50 flex items-center justify-center shrink-0">
                    <Icon name="payment" className="w-5 h-5 text-red-500" />
                  </div>
                  <span className="text-xs text-slate-500">Morosos</span>
                </div>
                <div className="tabular-nums text-3xl font-bold text-slate-800">{cobranza.morosos_actual}</div>
                <div className="text-xs text-slate-500 mt-1">Del mes actual</div>
              </div>

              <div className="bg-white border border-slate-200 rounded-lg p-4 min-w-0">
                <div className="flex items-center justify-between mb-2 gap-2">
                  <div className="w-10 h-10 rounded-lg bg-blue-50 flex items-center justify-center shrink-0">
                    <svg className="w-5 h-5 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8V7m0 10v-1m-6 2h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg>
                  </div>
                  <span className="text-xs text-slate-500">Cartera</span>
                </div>
                <div className="tabular-nums text-3xl font-bold text-slate-800 break-words">${Number(cobranza.cartera_total).toLocaleString()}</div>
                <div className="text-xs text-slate-500 mt-1">Pendiente del mes</div>
              </div>

              <div className="bg-white border border-slate-200 rounded-lg p-4 min-w-0">
                <div className="flex items-center justify-between mb-2 gap-2">
                  <div className="w-10 h-10 rounded-lg bg-amber-50 flex items-center justify-center shrink-0">
                    <svg className="w-5 h-5 text-amber-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                  </div>
                  <span className="text-xs text-slate-500">Límite</span>
                </div>
                <div className="tabular-nums text-2xl sm:text-3xl font-bold text-slate-800">{avisoLimite}</div>
                <div className="text-xs text-slate-500 mt-1">Día límite de pago</div>
              </div>

              <div className="bg-white border border-slate-200 rounded-lg p-4 min-w-0">
                <div className="flex items-center justify-between mb-2 gap-2">
                  <div className="w-10 h-10 rounded-lg bg-green-50 flex items-center justify-center shrink-0">
                    <svg className="w-5 h-5 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                  </div>
                  <span className="text-xs text-slate-500">Tarifa</span>
                </div>
                <div className="tabular-nums text-3xl font-bold text-slate-800">${cobranza.tarifa_mensual}</div>
                <div className="text-xs text-slate-500 mt-1">Tarifa mensual</div>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-3">
                <h4 className="text-sm font-semibold text-slate-700">Top 5 morosos</h4>
                <span className="text-xs text-slate-500 tabular-nums">{Math.min(cobranza.results.length, 5)} de {cobranza.results.length}</span>
              </div>
              {cobranza.results.length > 0 ? (
                <div className="divide-y divide-slate-100">
                  {cobranza.results.slice(0, 5).map((m) => (
                    <Link
                      key={m.id}
                      to={`/deportistas/${m.id}`}
                      className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 p-4 hover:bg-slate-50 transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-slate-800 truncate">{m.nombre} {m.apellido}</div>
                        <div className="text-xs text-slate-500 mt-0.5 truncate">
                          {m.meses_adeudados.slice(0, 3).join(', ')}{m.meses_adeudados.length > 3 ? '...' : ''}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                        <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-red-50 text-red-700 border border-red-100 tabular-nums whitespace-nowrap">
                          {m.meses_adeudados_count} mes{m.meses_adeudados_count !== 1 ? 'es' : ''}
                        </span>
                        <span className="text-sm font-semibold text-slate-700 tabular-nums whitespace-nowrap">
                          ${(m.meses_adeudados_count * Number(cobranza.tarifa_mensual)).toLocaleString()}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault(); e.stopPropagation();
                            pagoHistorialService.recordatorioCobranza(m.id)
                              .then(r => {
                                if (r.data.enlace) {
                                  window.open(r.data.enlace, '_blank');
                                  addToast('WhatsApp abierto para recordatorio', 'success');
                                } else if (r.data.success) {
                                  addToast('Recordatorio enviado', 'success');
                                } else {
                                  addToast(r.data.error || 'Error al enviar', 'error');
                                }
                              })
                              .catch(() => addToast('Error de conexión', 'error'));
                          }}
                          className="p-2 text-green-600 hover:text-green-800 hover:bg-green-50 rounded-lg transition-colors"
                          title="Enviar recordatorio por WhatsApp"
                        >
                          <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.454.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.233.1.497.15.782.075.297-.075.625-.248.94-.398.404-.198.652-.329.916-.454.242-.12.398-.149.547-.198.149-.05.298-.074.447-.149.15-.074.199-.174.249-.371.05-.198.025-.372-.025-.547-.049-.174-.398-.94-.772-1.794-.272-.652-.446-.826-.57-.875-.148-.05-.398-.1-.398-.248 0-.149.125-.249.248-.224.1-.025.223-.05.398.05.198.1.471.401.696.799.248.447.372.917.372 1.091 0 .199-.074.372-.149.522-.05.099-.125.198-.199.298-.074.1-.173.174-.273.248-.198.148-.447.373-.745.695-.373.42-.652.57-.801.643-.149.074-.298.124-.447.124-.198 0-.42-.05-.644-.1-.224-.074-.57-.198-.916-.547v-.05zM12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.165.689-.224.689-.492 0-.244-.01-1.107-.014-2.035-2.782.604-3.369-1.342-3.369-1.342-.454-1.157-1.11-1.464-1.11-1.464-.908-.62.069-.608.069-.608 1.003.07 1.531 1.03 1.531 1.03.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.203 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .269.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"/></svg>
                        </button>
                      </div>
                    </Link>
                  ))}
                </div>
              ) : (
                <div className="p-8 text-center text-slate-500 text-sm">No hay morosos para mostrar.</div>
              )}
              <div className="px-4 py-3 border-t border-slate-200 bg-slate-50/50">
                <Link to="/pagos" className="text-blue-600 text-sm font-medium hover:underline">
                  Ver todos en Pagos →
                </Link>
              </div>
            </div>
          </div>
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


    </div>
  );
}


