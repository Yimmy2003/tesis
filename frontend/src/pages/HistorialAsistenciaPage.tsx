import { useState, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { asistenciaService, clubService, horarioService } from '../services/api';
import { downloadCSV } from '../utils/csv';
import type { Club } from '../types';
import { DatePicker } from '../components/ui/DatePicker';

export function HistorialAsistenciaPage() {
  const queryClient = useQueryClient();
  const [clubesSeleccionados, setClubesSeleccionados] = useState<number[]>([]);
  const [horarioFiltro, setHorarioFiltro] = useState('');
  const [dateRange, setDateRange] = useState<{ from: Date; to: Date } | null>(null);
  const [diaExpandido, setDiaExpandido] = useState<string | null>(null);
  const [dateError, setDateError] = useState<string | undefined>(undefined);

  const { data: clubes = [] } = useQuery({
    queryKey: ['clubes', 'activos'],
    queryFn: () => clubService.getActivos().then((r) => r.data),
  });

  const { data: horarios = [] } = useQuery({
    queryKey: ['horarios', 'activos'],
    queryFn: () => horarioService.getAll({ activo: 'true' }).then((r) => r.data),
  });

  const fechaDesde = dateRange ? `${dateRange.from.getFullYear()}-${String(dateRange.from.getMonth() + 1).padStart(2, '0')}-${String(dateRange.from.getDate()).padStart(2, '0')}` : '';
  const fechaHasta = dateRange ? `${dateRange.to.getFullYear()}-${String(dateRange.to.getMonth() + 1).padStart(2, '0')}-${String(dateRange.to.getDate()).padStart(2, '0')}` : '';

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const maxDate = new Date(today);

  const handleDateChange = (value: { from: Date; to: Date } | null) => {
    setDateRange(value);
    if (value) {
      if (value.to < value.from) {
        setDateError('La fecha final no puede ser anterior a la fecha inicial');
      } else {
        setDateError(undefined);
      }
    } else {
      setDateError(undefined);
    }
  };

  const { data: historial = [], isLoading, isFetching, isError, error: queryError } = useQuery({
    queryKey: ['asistencias', 'historial', clubesSeleccionados, fechaDesde, fechaHasta, horarioFiltro],
    queryFn: () => {
      return asistenciaService
        .getPorClubFecha(clubesSeleccionados, fechaDesde || undefined, fechaHasta || undefined, horarioFiltro ? Number(horarioFiltro) : undefined)
        .then((r) => r.data);
    },
    enabled: clubesSeleccionados.length > 0 && !!fechaDesde && !!fechaHasta,
  });

  const resumen = useMemo(() => {
    const totalRegistros = historial.reduce((sum, d) => sum + d.total, 0);
    const totalPresentes = historial.reduce((sum, d) => sum + d.presentes, 0);
    const totalAusentes = historial.reduce((sum, d) => sum + d.ausentes, 0);
    const porcentaje = totalRegistros > 0 ? Math.round((totalPresentes / totalRegistros) * 100) : 0;
    return { totalRegistros, totalPresentes, totalAusentes, porcentaje };
  }, [historial]);

  const toggleClub = (clubId: number) => {
    setClubesSeleccionados((prev) =>
      prev.includes(clubId) ? prev.filter((id) => id !== clubId) : [...prev, clubId]
    );
    setDiaExpandido(null);
  };

  const toggleDia = (clave: string) => {
    setDiaExpandido(diaExpandido === clave ? null : clave);
  };

  const exportarCSV = () => {
    const rows: Record<string, unknown>[] = [];
    historial.forEach((dia) => {
      dia.detalles.forEach((d) => {
        rows.push({
          Fecha: dia.fecha,
          Horario: d.horario_nombre || dia.horario_nombre || '',
          Deportista: d.nombre,
          Estado: d.presente ? 'Presente' : 'Ausente',
          Observaciones: d.observaciones,
          'Hora registro': d.fecha_registro
            ? new Date(d.fecha_registro).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })
            : '',
        });
      });
    });
    const fecha = new Date().toISOString().split('T')[0];
    downloadCSV(rows, `asistencia_${fecha}`);
  };

  const formatFecha = (fecha: string) => {
    return new Date(fecha + 'T12:00:00').toLocaleDateString('es-MX', {
      weekday: 'short',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h1 className="text-xl sm:text-2xl font-bold text-slate-800">Historial de Asistencia</h1>
        {historial.length > 0 && (
          <button
            onClick={exportarCSV}
            className="flex items-center gap-2 bg-green-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-green-700 transition-colors"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            Exportar CSV
          </button>
        )}
      </div>

      {/* Selector de clubes */}
      <div className="bg-white p-4 rounded-lg shadow-sm border border-slate-200">
        <label className="block text-sm font-medium text-slate-700 mb-2">Clubes *</label>
        <div className="flex flex-wrap gap-2">
          {clubes.map((c: Club) => (
            <button
              key={c.id}
              onClick={() => toggleClub(c.id)}
              className={`px-3 py-2 rounded-lg text-sm font-medium transition-all flex items-center gap-2 ${
                clubesSeleccionados.includes(c.id)
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {c.logo_url && (
                <img src={c.logo_url} alt="" className="w-5 h-5 rounded object-cover" />
              )}
              {c.nombre}
            </button>
          ))}
        </div>
      </div>

      {clubesSeleccionados.length === 0 ? (
        <div className="bg-white p-12 rounded-lg shadow-sm border border-slate-200 text-center">
          <div className="text-slate-400 text-4xl mb-3">📋</div>
          <p className="text-slate-500">Seleccioná al menos un club para ver el historial</p>
        </div>
      ) : (
        <>
          {/* Filtros secundarios */}
          <div className="bg-white p-4 rounded-lg shadow-sm border border-slate-200">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="sm:w-48">
                <label className="block text-sm font-medium text-slate-700 mb-1">Horario</label>
                <select
                  value={horarioFiltro}
                  onChange={(e) => setHorarioFiltro(e.target.value)}
                  className="w-full p-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Todos los horarios</option>
                  {horarios.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.hora.slice(0, 5)} — {h.etiqueta || 'Sin etiqueta'}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:w-80">
                <DatePicker
                  mode="range"
                  label="Período de consulta *"
                  required
                  value={dateRange}
                  onChange={handleDateChange}
                  maxDate={maxDate}
                  error={dateError}
                  placeholder="Seleccionar período de consulta..."
                />
              </div>
            </div>
          </div>

          {isLoading ? (
            <div className="bg-white p-8 rounded-lg shadow-sm border border-slate-200 text-center">
              <div className="flex flex-col items-center gap-3">
                <div className="animate-spin rounded-full h-8 w-8 border-3 border-blue-600 border-t-transparent"></div>
                <p className="text-slate-600">Cargando historial...</p>
              </div>
            </div>
          ) : isFetching ? (
            <div className="bg-white p-8 rounded-lg shadow-sm border border-slate-200 text-center">
              <div className="flex flex-col items-center gap-3">
                <div className="animate-spin rounded-full h-8 w-8 border-3 border-blue-600 border-t-transparent"></div>
                <p className="text-slate-500">Actualizando...</p>
              </div>
            </div>
          ) : isError ? (
            <div className="bg-white p-8 rounded-lg shadow-sm border border-slate-200 text-center">
              <div className="text-red-500 text-4xl mb-3">⚠️</div>
              <h3 className="text-lg font-medium text-red-700 mb-1">Error al cargar el historial</h3>
              <p className="text-sm text-slate-600 mb-4">
                {queryError instanceof Error ? queryError.message : 'No fue posible realizar la consulta. Inténtelo nuevamente.'}
              </p>
              <button
                onClick={() => queryClient.invalidateQueries({ queryKey: ['asistencias'] })}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm"
              >
                Reintentar
              </button>
            </div>
          ) : historial.length === 0 ? (
            <div className="bg-white p-12 rounded-lg shadow-sm border border-slate-200 text-center">
              <div className="text-slate-400 text-4xl mb-3">📊</div>
              <p className="text-slate-500">No hay registros de asistencia</p>
              {(dateRange || horarioFiltro) && (
                <p className="text-xs text-slate-400 mt-1">Probá cambiando los filtros</p>
              )}
            </div>
          ) : (
            <>
              {/* Resumen */}
              <div className="bg-white p-4 rounded-lg shadow-sm border border-slate-200">
                <div className="flex flex-wrap gap-4 text-sm">
                  <div className="flex items-center gap-2">
                    <span className="text-slate-500">Registros:</span>
                    <span className="font-semibold">{resumen.totalRegistros}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-green-500" />
                    <span className="text-slate-500">Presentes:</span>
                    <span className="font-semibold text-green-600">{resumen.totalPresentes}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-red-400" />
                    <span className="text-slate-500">Ausentes:</span>
                    <span className="font-semibold text-red-600">{resumen.totalAusentes}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-slate-500">Asistencia promedio:</span>
                    <span className="font-semibold text-blue-600">{resumen.porcentaje}%</span>
                  </div>
                </div>
              </div>

              {/* Lista por día */}
              <div className="bg-white rounded-lg shadow-sm border border-slate-200 divide-y divide-slate-100">
                {historial.map((dia) => {
                  const clave = `${dia.fecha}|${dia.horario}`;
                  return (
                  <div key={clave}>
                    <button
                      onClick={() => toggleDia(clave)}
                      className="w-full p-4 flex items-center gap-4 hover:bg-slate-50 transition-colors text-left"
                    >
                      <div className="flex-1 min-w-0">
                        <div className="font-medium text-slate-800 flex items-center gap-2 flex-wrap">
                          {formatFecha(dia.fecha)}
                          {dia.horario_nombre && (
                            <span className="text-xs font-medium px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
                              {dia.horario_nombre}
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {dia.total} registros
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <span className="text-xs font-medium px-2 py-1 rounded bg-green-100 text-green-700">
                          {dia.presentes} P
                        </span>
                        <span className="text-xs font-medium px-2 py-1 rounded bg-red-100 text-red-600">
                          {dia.ausentes} A
                        </span>
                        <span className={`text-sm font-semibold ${
                          dia.porcentaje >= 80 ? 'text-green-600' :
                          dia.porcentaje >= 50 ? 'text-yellow-600' : 'text-red-600'
                        }`}>
                          {dia.porcentaje}%
                        </span>
                        <svg
                          className={`w-5 h-5 text-slate-400 transition-transform ${diaExpandido === clave ? 'rotate-180' : ''}`}
                          fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}
                        >
                          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                        </svg>
                      </div>
                    </button>

                    {diaExpandido === clave && (
                      <div className="px-4 pb-4">
                        <div className="bg-slate-50 rounded-lg overflow-hidden">
                          <div className="grid grid-cols-5 gap-2 px-3 py-2 text-xs font-medium text-slate-500 border-b border-slate-200">
                            <span>Deportista</span>
                            <span className="text-center">Horario</span>
                            <span className="text-center">Estado</span>
                            <span className="hidden sm:block">Observaciones</span>
                            <span className="text-right">Hora</span>
                          </div>
                          <div className="divide-y divide-slate-200">
                            {dia.detalles.map((d, idx) => (
                              <div key={`${d.deportista_id}-${idx}`} className="grid grid-cols-5 gap-2 px-3 py-2 text-sm items-center">
                                <span className="font-medium text-slate-800 truncate">{d.nombre}</span>
                                <span className="text-center">
                                  <span className="text-xs font-medium px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                                    {d.horario_nombre || '—'}
                                  </span>
                                </span>
                                <span className="text-center">
                                  <span className={`px-2 py-0.5 rounded text-xs font-medium ${
                                    d.presente ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-600'
                                  }`}>
                                    {d.presente ? 'Presente' : 'Ausente'}
                                  </span>
                                </span>
                                <span className="hidden sm:block text-xs text-slate-500 truncate">
                                  {d.observaciones || '—'}
                                </span>
                                <span className="text-right text-xs text-slate-400">
                                  {d.fecha_registro
                                    ? new Date(d.fecha_registro).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })
                                    : '—'}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
                })}
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
