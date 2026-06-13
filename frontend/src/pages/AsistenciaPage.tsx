import { useState, useMemo, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { deportivoService, asistenciaService, clubService } from '../services/api';
import { useToast } from '../hooks/useToast';
import type { Asistencia } from '../types';

const categorias = ['6', '7', '8', '9', '10', '11', '12', '13-14', '15-17', '18-24', '25+'];
const sesiones = [
  { value: 'unic', label: 'Única' },
  { value: 'manana', label: 'Mañana' },
  { value: 'tarde', label: 'Tarde' },
] as const;

export function AsistenciaPage() {
  const hoy = new Date().toISOString().split('T')[0];
  const [fechaSeleccionada, setFechaSeleccionada] = useState(hoy);
  const [clubesSeleccionados, setClubesSeleccionados] = useState<number[]>([]);
  const [sesion, setSesion] = useState<string>('unic');
  const [filtroCategoria, setFiltroCategoria] = useState<string>('');
  const [marcarTodos, setMarcarTodos] = useState(false);
  const [guardado, setGuardado] = useState(false);
  const queryClient = useQueryClient();
  const { addToast } = useToast();

  const { data: clubes = [] } = useQuery({
    queryKey: ['clubes', 'activos'],
    queryFn: () => clubService.getActivos().then((r) => r.data),
  });

  const { data: deportistas = [] } = useQuery({
    queryKey: ['deportistas', 'activos', clubesSeleccionados],
    queryFn: async () => {
      const promises = clubesSeleccionados.map((clubId) =>
        deportivoService.getAll({ activo: 'true', club: String(clubId) }).then((r) => {
          const data = (r.data as any)?.results || r.data;
          return Array.isArray(data) ? data : [];
        })
      );
      const results = await Promise.all(promises);
      return results.flat();
    },
    enabled: clubesSeleccionados.length > 0,
  });

  const { data: asistenciasExistentes = [] } = useQuery({
    queryKey: ['asistencias', fechaSeleccionada, clubesSeleccionados, sesion],
    queryFn: () => asistenciaService.getAll({ fecha: fechaSeleccionada, sesion }).then((r) => {
      if (clubesSeleccionados.length === 0) return r.data;
      const deportistaIds = new Set(deportistas.map((d: any) => d.id));
      return r.data.filter((a: Asistencia) => deportistaIds.has(a.deportista));
    }),
    enabled: clubesSeleccionados.length > 0,
  });

  const [registros, setRegistros] = useState<Record<number, { presente: boolean; observaciones: string }>>({});

  useEffect(() => {
    if (asistenciasExistentes.length > 0) {
      const map: Record<number, { presente: boolean; observaciones: string }> = {};
      asistenciasExistentes.forEach((a: Asistencia) => {
        map[a.deportista] = { presente: a.presente, observaciones: a.observaciones };
      });
      setRegistros(map);
      setGuardado(true);
    } else if (clubesSeleccionados.length > 0) {
      const map: Record<number, { presente: boolean; observaciones: string }> = {};
      deportistas.forEach((d: any) => {
        map[d.id] = { presente: false, observaciones: '' };
      });
      setRegistros(map);
      setGuardado(false);
    }
  }, [asistenciasExistentes, deportistas, clubesSeleccionados]);

  const toggleClub = (clubId: number) => {
    setClubesSeleccionados((prev) =>
      prev.includes(clubId) ? prev.filter((id) => id !== clubId) : [...prev, clubId]
    );
    setRegistros({});
    setGuardado(false);
  };

  const togglePresente = (deportistaId: number) => {
    setGuardado(false);
    setRegistros((prev) => ({
      ...prev,
      [deportistaId]: {
        presente: !prev[deportistaId]?.presente,
        observaciones: prev[deportistaId]?.observaciones || '',
      },
    }));
  };

  const actualizarObservaciones = (deportistaId: number, valor: string) => {
    setGuardado(false);
    setRegistros((prev) => ({
      ...prev,
      [deportistaId]: {
        presente: prev[deportistaId]?.presente || false,
        observaciones: valor,
      },
    }));
  };

  const toggleTodos = () => {
    const nuevoEstado = !marcarTodos;
    setMarcarTodos(nuevoEstado);
    setGuardado(false);
    const nuevosRegistros: Record<number, { presente: boolean; observaciones: string }> = {};
    deportistasFiltrados.forEach((d: any) => {
      nuevosRegistros[d.id] = {
        presente: nuevoEstado,
        observaciones: registros[d.id]?.observaciones || '',
      };
    });
    setRegistros((prev) => ({ ...prev, ...nuevosRegistros }));
  };

  const guardarMutation = useMutation({
    mutationFn: () => {
      const payload = deportistas.map((d: any) => ({
        deportista: d.id,
        presente: registros[d.id]?.presente || false,
        observaciones: registros[d.id]?.observaciones || '',
      }));
      return asistenciaService.registrarLote(fechaSeleccionada, sesion, payload);
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['asistencias'] });
      setGuardado(true);
      addToast(`Asistencia guardada: ${res.data.registros_creados} registros`, 'success');
    },
    onError: () => {
      addToast('Error al guardar la asistencia', 'error');
    },
  });

  const deportistasFiltrados = useMemo(() => {
    if (!filtroCategoria) return deportistas;
    return deportistas.filter((d: any) => d.categoria === filtroCategoria);
  }, [deportistas, filtroCategoria]);

  const deportistasPorClub = useMemo(() => {
    const grouped: Record<number, any[]> = {};
    deportistasFiltrados.forEach((d: any) => {
      const clubId = d.club || 0;
      if (!grouped[clubId]) grouped[clubId] = [];
      grouped[clubId].push(d);
    });
    return grouped;
  }, [deportistasFiltrados]);

  const totalPresentes = useMemo(() => {
    return deportistasFiltrados.filter((d: any) => registros[d.id]?.presente).length;
  }, [registros, deportistasFiltrados]);

  const getClubInfo = (clubId: number) => clubes.find((c: any) => c.id === clubId);

  return (
    <div className="space-y-4">
      <h1 className="text-xl sm:text-2xl font-bold text-slate-800">Registro de Asistencia</h1>

      {/* Selector de clubes */}
      <div className="bg-white p-4 rounded-lg shadow-sm border border-slate-200">
        <label className="block text-sm font-medium text-slate-700 mb-2">Clubes *</label>
        <div className="flex flex-wrap gap-2">
          {clubes.map((c: any) => (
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
          <div className="text-slate-400 text-4xl mb-3">🏊</div>
          <p className="text-slate-500">Seleccioná al menos un club para comenzar</p>
        </div>
      ) : (
        <>
          {/* Filtros secundarios */}
          <div className="bg-white p-4 rounded-lg shadow-sm border border-slate-200">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="flex-1">
                <label className="block text-sm font-medium text-slate-700 mb-1">Fecha</label>
                <input
                  type="date"
                  value={fechaSeleccionada}
                  onChange={(e) => setFechaSeleccionada(e.target.value)}
                  max={hoy}
                  className="w-full p-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="sm:w-44">
                <label className="block text-sm font-medium text-slate-700 mb-1">Sesión</label>
                <div className="flex bg-slate-100 rounded-lg p-1">
                  {sesiones.map((s) => (
                    <button
                      key={s.value}
                      onClick={() => { setSesion(s.value); setGuardado(false); }}
                      className={`flex-1 py-2 rounded-md text-xs font-medium transition-colors ${
                        sesion === s.value
                          ? 'bg-white text-blue-600 shadow-sm'
                          : 'text-slate-600 hover:text-slate-800'
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="sm:w-44">
                <label className="block text-sm font-medium text-slate-700 mb-1">Categoría</label>
                <select
                  value={filtroCategoria}
                  onChange={(e) => setFiltroCategoria(e.target.value)}
                  className="w-full p-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Todas</option>
                  {categorias.map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Resumen */}
          <div className="bg-white p-4 rounded-lg shadow-sm border border-slate-200">
            <div className="flex flex-wrap gap-4 text-sm">
              <div className="flex items-center gap-2">
                <span className="text-slate-500">Total:</span>
                <span className="font-semibold">{deportistasFiltrados.length}</span>
                {filtroCategoria && (
                  <span className="text-xs text-slate-400">de {deportistas.length}</span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-green-500" />
                <span className="text-slate-500">Presentes:</span>
                <span className="font-semibold text-green-600">{totalPresentes}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-red-400" />
                <span className="text-slate-500">Ausentes:</span>
                <span className="font-semibold text-red-600">{deportistasFiltrados.length - totalPresentes}</span>
              </div>
              {deportistasFiltrados.length > 0 && (
                <div className="flex items-center gap-2">
                  <span className="text-slate-500">Asistencia:</span>
                  <span className="font-semibold text-blue-600">
                    {Math.round((totalPresentes / deportistasFiltrados.length) * 100)}%
                  </span>
                </div>
              )}
              {guardado && (
                <span className="px-2 py-0.5 bg-green-100 text-green-700 rounded text-xs font-medium">
                  ✓ Guardado
                </span>
              )}
            </div>
          </div>

          {/* Lista de deportistas por club */}
          <div className="space-y-3">
            {Object.entries(deportistasPorClub).map(([clubId, deps]) => {
              const club = getClubInfo(Number(clubId));
              return (
                <div key={clubId} className="bg-white rounded-lg shadow-sm border border-slate-200">
                  <div className="p-3 border-b border-slate-200 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      {club?.logo_url ? (
                        <img src={club.logo_url} alt="" className="w-6 h-6 rounded object-cover" />
                      ) : (
                        <div className="w-6 h-6 rounded bg-blue-100 flex items-center justify-center text-blue-600 text-xs font-bold">
                          {club?.nombre?.charAt(0) || '?'}
                        </div>
                      )}
                      <h3 className="font-semibold text-slate-700 text-sm">
                        {club?.nombre || 'Sin club'} ({deps.length})
                      </h3>
                    </div>
                    <button
                      onClick={toggleTodos}
                      className="text-xs text-blue-600 hover:text-blue-800 font-medium"
                    >
                      {marcarTodos ? 'Desmarcar todos' : 'Marcar todos'}
                    </button>
                  </div>

                  <div className="divide-y divide-slate-100">
                    {deps.map((d: any) => {
                      const registro = registros[d.id];
                      const estaPresente = registro?.presente || false;

                      return (
                        <div
                          key={d.id}
                          className={`p-3 flex items-center gap-3 transition-colors ${
                            estaPresente ? 'bg-green-50/70' : 'hover:bg-slate-50'
                          }`}
                        >
                          <button
                            onClick={() => togglePresente(d.id)}
                            className={`w-10 h-10 rounded-full border-2 flex items-center justify-center shrink-0 transition-all text-sm font-bold ${
                              estaPresente
                                ? 'bg-green-500 border-green-500 text-white'
                                : 'bg-white border-slate-300 text-slate-300 hover:border-green-400 hover:text-green-400'
                            }`}
                            title={estaPresente ? 'Marcar ausente' : 'Marcar presente'}
                          >
                            {estaPresente ? '✓' : '✗'}
                          </button>

                          <div className="flex-1 min-w-0">
                            <div className="font-medium text-slate-800 text-sm truncate">
                              {d.nombre} {d.apellido}
                            </div>
                            <div className="text-xs text-slate-500">
                              Cat: <span className="font-medium">{d.categoria}</span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <span className={`text-xs font-medium px-2 py-0.5 rounded ${
                              estaPresente
                                ? 'bg-green-100 text-green-700'
                                : 'bg-red-100 text-red-600'
                            }`}>
                              {estaPresente ? 'Presente' : 'Ausente'}
                            </span>
                            <input
                              type="text"
                              placeholder="Nota..."
                              value={registro?.observaciones || ''}
                              onChange={(e) => actualizarObservaciones(d.id, e.target.value)}
                              className="w-28 sm:w-40 p-1.5 border border-slate-200 rounded text-xs focus:outline-none focus:ring-1 focus:ring-blue-500"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Boton guardar */}
          <button
            onClick={() => guardarMutation.mutate()}
            disabled={guardarMutation.isPending || deportistas.length === 0}
            className="w-full py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors font-medium text-sm sm:text-base"
          >
            {guardarMutation.isPending
              ? 'Guardando...'
              : guardado
                ? 'Actualizar Asistencia'
                : 'Guardar Asistencia'}
          </button>
        </>
      )}
    </div>
  );
}
