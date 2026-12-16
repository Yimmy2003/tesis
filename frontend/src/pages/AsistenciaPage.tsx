import { useMemo, useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { deportivoService, asistenciaService, horarioService, clubService } from '../services/api';
import { useToast } from '../hooks/useToast';
import type { Asistencia, Deportista, Horario } from '../types';

const categorias = ['6', '7', '8', '9', '10', '11', '12', '13-14', '15-17', '18-24', '25+'];

function hoyLocal(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const DIA_FIELDS_JS = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'] as const;
type DiaSemana = typeof DIA_FIELDS_JS[number];

function horarioAplicaElDia(horario: Horario, fecha: string): boolean {
  const d = new Date(`${fecha}T12:00:00`);
  const dia = DIA_FIELDS_JS[d.getDay()];
  return (horario as Record<DiaSemana, boolean>)[dia];
}

export function AsistenciaPage() {
  const hoy = hoyLocal();
  const [fechaSeleccionada, setFechaSeleccionada] = useState(hoy);
  const [horarioSeleccionado, setHorarioSeleccionado] = useState<number | null>(null);
  const [filtroCategoria, setFiltroCategoria] = useState('');
  const [marcarTodos, setMarcarTodos] = useState(false);
  const [guardado, setGuardado] = useState(false);
  const [busqueda, setBusqueda] = useState('');
  const queryClient = useQueryClient();
  const { addToast } = useToast();

  const { data: clubes = [] } = useQuery({
    queryKey: ['clubes', 'activos'],
    queryFn: () => clubService.getActivos().then((r) => r.data),
  });

  const { data: horarios = [] } = useQuery({
    queryKey: ['horarios', 'activos'],
    queryFn: () => horarioService.getAll({ activo: 'true' }).then((r) => r.data),
  });

  const [excepciones, setExcepciones] = useState<Record<number, Deportista>>({});
  const [registros, setRegistros] = useState<Record<number, { presente: boolean; observaciones: string; esExcepcion: boolean }>>({});

  const horariosDisponibles = useMemo(
    () => horarios.filter((h) => horarioAplicaElDia(h, fechaSeleccionada)),
    [horarios, fechaSeleccionada]
  );

  useEffect(() => {
    if (!horariosDisponibles.some((h) => h.id === horarioSeleccionado)) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setHorarioSeleccionado(null);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setRegistros({});
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setGuardado(false);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setMarcarTodos(false);
    }
  }, [horariosDisponibles, horarioSeleccionado]);

  const { data: deportistasPrecargados = [], isFetching: cargandoPrecarga } = useQuery({
    queryKey: ['deportistas', 'por-horario', horarioSeleccionado],
    queryFn: () => deportivoService.porHorario(horarioSeleccionado as number).then((r) => r.data),
    enabled: !!horarioSeleccionado,
  });

  const { data: asistenciasExistentes = [] } = useQuery({
    queryKey: ['asistencias', fechaSeleccionada, horarioSeleccionado],
    queryFn: () =>
      asistenciaService.getAll({
        fecha: fechaSeleccionada,
        horario: String(horarioSeleccionado),
      }).then((r) => r.data),
    enabled: !!horarioSeleccionado,
  });

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setExcepciones({});
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setRegistros({});
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setGuardado(false);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMarcarTodos(false);
  }, [horarioSeleccionado, fechaSeleccionada]);

  const deportistasEnLista = useMemo(() => {
    const ids = new Set(deportistasPrecargados.map((d) => d.id));
    const lista = [...deportistasPrecargados];
    Object.values(excepciones).forEach((d) => {
      if (!ids.has(d.id)) {
        lista.push(d);
        ids.add(d.id);
      }
    });
    return lista;
  }, [deportistasPrecargados, excepciones]);

  const { data: resultadosBusqueda = [] } = useQuery({
    queryKey: ['deportistas', 'buscar', busqueda],
    queryFn: async () => {
      const r = await deportivoService.getAll({ activo: 'true', buscar: busqueda });
      const responseData = r.data as { results?: Deportista[] } | Deportista[];
      const data = 'results' in responseData ? responseData.results : responseData;
      return Array.isArray(data) ? data : [];
    },
    enabled: busqueda.trim().length >= 2,
  });

  const agregarExcepcion = (dep: Deportista) => {
    if (excepciones[dep.id]) return;
    setGuardado(false);
    setExcepciones((prev) => ({ ...prev, [dep.id]: dep }));
    setRegistros((prev) => ({
      ...prev,
      [dep.id]: { presente: false, observaciones: '', esExcepcion: true },
    }));
    setBusqueda('');
  };

  const quitarExcepcion = (deportistaId: number) => {
    setGuardado(false);
    setExcepciones((prev) => {
      const next = { ...prev };
      delete next[deportistaId];
      return next;
    });
    setRegistros((prev) => {
      const next = { ...prev };
      delete next[deportistaId];
      return next;
    });
  };

  useEffect(() => {
    if (asistenciasExistentes.length > 0) {
      const map: Record<number, { presente: boolean; observaciones: string; esExcepcion: boolean }> = {};
      asistenciasExistentes.forEach((a: Asistencia) => {
        map[a.deportista] = { presente: a.presente, observaciones: a.observaciones, esExcepcion: false };
      });
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setRegistros(map);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setGuardado(true);
    } else if (horarioSeleccionado) {
      const map: Record<number, { presente: boolean; observaciones: string; esExcepcion: boolean }> = {};
      deportistasPrecargados.forEach((d: Deportista) => {
        map[d.id] = { presente: false, observaciones: '', esExcepcion: false };
      });
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setRegistros(map);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setGuardado(false);
    }
  }, [asistenciasExistentes, deportistasPrecargados, horarioSeleccionado]);

  const togglePresente = (deportistaId: number) => {
    setGuardado(false);
    setRegistros((prev) => ({
      ...prev,
      [deportistaId]: {
        ...(prev[deportistaId] || { esExcepcion: false }),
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
        ...(prev[deportistaId] || { esExcepcion: false }),
        presente: prev[deportistaId]?.presente || false,
        observaciones: valor,
      },
    }));
  };

  const deportistasFiltrados = useMemo(() => {
    if (!filtroCategoria) return deportistasEnLista;
    return deportistasEnLista.filter((d) => d.categoria === filtroCategoria);
  }, [deportistasEnLista, filtroCategoria]);

  const deportistasPorClub = useMemo(() => {
    const grouped: Record<number, Deportista[]> = {};
    deportistasFiltrados.forEach((d) => {
      const clubId = d.club || 0;
      if (!grouped[clubId]) grouped[clubId] = [];
      grouped[clubId].push(d);
    });
    return grouped;
  }, [deportistasFiltrados]);

  const totalPresentes = useMemo(() => {
    return deportistasFiltrados.filter((d) => registros[d.id]?.presente).length;
  }, [registros, deportistasFiltrados]);

  const guardarMutation = useMutation({
    mutationFn: () => {
      const payload = deportistasEnLista.map((d: Deportista) => ({
        deportista: d.id,
        presente: registros[d.id]?.presente || false,
        observaciones: registros[d.id]?.observaciones || '',
      }));
      return asistenciaService.registrarLote(fechaSeleccionada, horarioSeleccionado as number, payload);
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['asistencias'] });
      setGuardado(true);
      addToast(`Asistencia guardada: ${res.data.registros_creados} registros`, 'success');
    },
    onError: (err: { response?: { data?: { horario?: string[]; fecha?: string[] } } }) => {
      const detail = err?.response?.data?.horario?.[0] || err?.response?.data?.fecha?.[0];
      addToast(detail || 'Error al guardar la asistencia', 'error');
    },
  });

  const horarioActual = horarios.find((h) => h.id === horarioSeleccionado);

  const getClubInfo = (clubId: number) => clubes.find((c: { id: number }) => c.id === clubId);

  return (
    <div className="space-y-4">
      <h1 className="text-xl sm:text-2xl font-bold text-slate-800">Registro de Asistencia</h1>

      {/* Selector de horario */}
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
          <div className="flex-1">
            <label className="block text-sm font-medium text-slate-700 mb-1">Horario *</label>
            {horarios.length === 0 ? (
              <p className="text-sm text-slate-400">No hay horarios activos configurados.</p>
            ) : horariosDisponibles.length === 0 ? (
              <p className="text-sm text-amber-600">
                Ningún horario activo aplica para la fecha seleccionada. Elegí otra fecha.
              </p>
            ) : (
              <select
                value={horarioSeleccionado ?? ''}
                onChange={(e) => {
                  setHorarioSeleccionado(e.target.value ? Number(e.target.value) : null);
                  setGuardado(false);
                  setMarcarTodos(false);
                }}
                className="w-full p-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">Seleccionar horario...</option>
                {horariosDisponibles.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.hora.slice(0, 5)} — {h.etiqueta || 'Sin etiqueta'} ({h.dias_semana.join(', ')})
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>
      </div>

      {horarioSeleccionado && horarioActual && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-sm text-blue-700">
          Horario seleccionado: <strong>{horarioActual.nombre}</strong> — deportistas precargados de
          cualquier club con este horario habitual.
        </div>
      )}

      {!horarioSeleccionado ? (
        <div className="bg-white p-12 rounded-lg shadow-sm border border-slate-200 text-center">
          <div className="text-slate-400 text-4xl mb-3">⏰</div>
          <p className="text-slate-500">
            Seleccioná la fecha y el horario para comenzar la toma de asistencia.
          </p>
        </div>
      ) : (
        <>
          {/* Buscador de excepciones */}
          <div className="bg-white p-4 rounded-lg shadow-sm border border-slate-200">
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Agregar deportista por excepción (no tiene este horario como habitual)
            </label>
            <input
              type="text"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar deportista por nombre, apellido o cédula..."
              className="w-full p-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            {busqueda.trim().length >= 2 && (
              <div className="mt-2 space-y-1 max-h-48 overflow-y-auto border border-slate-200 rounded-lg">
                {resultadosBusqueda.length === 0 && (
                  <p className="p-3 text-sm text-slate-400">Sin resultados</p>
                )}
                {resultadosBusqueda
                  .filter((d) => !deportistasEnLista.some((p) => p.id === d.id))
                  .map((d) => {
                    const club = getClubInfo(d.club || 0);
                    return (
                      <button
                        key={d.id}
                        onClick={() => agregarExcepcion(d)}
                        className="w-full p-2.5 flex items-center justify-between gap-2 hover:bg-blue-50 transition-colors text-left"
                      >
                        <span className="text-sm font-medium text-slate-700">
                          {d.nombre} {d.apellido}
                        </span>
                        <span className="text-xs text-slate-500 flex items-center gap-1">
                          {club?.nombre || 'Sin club'} · Cat {d.categoria}
                          <span className="text-blue-600 font-semibold">+ Agregar</span>
                        </span>
                      </button>
                    );
                  })}
                {resultadosBusqueda.filter((d) => !deportistasEnLista.some((p) => p.id === d.id))
                  .length === 0 && resultadosBusqueda.length > 0 && (
                  <p className="p-3 text-sm text-slate-400">Ya están todos en la lista</p>
                )}
              </div>
            )}
          </div>

          {/* Filtros + resumen */}
          <div className="bg-white p-4 rounded-lg shadow-sm border border-slate-200">
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-2">
                <label className="text-sm font-medium text-slate-700">Categoría</label>
                <select
                  value={filtroCategoria}
                  onChange={(e) => setFiltroCategoria(e.target.value)}
                  className="p-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                >
                  <option value="">Todas</option>
                  {categorias.map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>
              <div className="ml-auto flex flex-wrap gap-4 text-sm">
                <div className="flex items-center gap-2">
                  <span className="text-slate-500">Total:</span>
                  <span className="font-semibold">{deportistasFiltrados.length}</span>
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
          </div>

          {/* Lista de deportistas por club */}
          <div className="space-y-3">
            {cargandoPrecarga && Object.keys(deportistasPorClub).length === 0 ? (
              <div className="bg-white p-8 rounded-lg shadow-sm border border-slate-200 text-center text-slate-400">
                Cargando deportistas del horario...
              </div>
            ) : Object.keys(deportistasPorClub).length === 0 ? (
              <div className="bg-white p-12 rounded-lg shadow-sm border border-slate-200 text-center">
                <div className="text-slate-400 text-4xl mb-3">🏊</div>
                <p className="text-slate-500">
                  Ningún deportista tiene este horario como habitual. Podés agregar excepciones
                  con el buscador de arriba.
                </p>
              </div>
            ) : (
              Object.entries(deportistasPorClub).map(([clubId, deps]) => {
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
                      {Object.keys(deportistasPorClub)[0] === clubId && (
                        <button
                          onClick={() => {
                            const nuevoEstado = !marcarTodos;
                            setMarcarTodos(nuevoEstado);
                            setGuardado(false);
                            const nuevosRegistros: Record<number, { presente: boolean; observaciones: string; esExcepcion: boolean }> = {};
                            deportistasFiltrados.forEach((d: Deportista) => {
                              nuevosRegistros[d.id] = {
                                presente: nuevoEstado,
                                observaciones: registros[d.id]?.observaciones || '',
                                esExcepcion: !!excepciones[d.id] || registros[d.id]?.esExcepcion || false,
                              };
                            });
                            setRegistros((prev) => ({ ...prev, ...nuevosRegistros }));
                          }}
                          className="text-xs text-blue-600 hover:text-blue-800 font-medium"
                        >
                          {marcarTodos ? 'Desmarcar todos' : 'Marcar todos'}
                        </button>
                      )}
                    </div>

                    <div className="divide-y divide-slate-100">
                      {deps.map((d: Deportista) => {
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
                              <div className="font-medium text-slate-800 text-sm truncate flex items-center gap-2">
                                {d.nombre} {d.apellido}
                                {registro?.esExcepcion && (
                                  <span className="text-[10px] font-bold px-1.5 py-0.5 bg-purple-100 text-purple-700 rounded">
                                    EXCEPCIÓN
                                  </span>
                                )}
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
                              {registro?.esExcepcion && (
                                <button
                                  onClick={() => quitarExcepcion(d.id)}
                                  className="text-xs text-red-500 hover:text-red-700 font-medium"
                                  title="Quitar excepción"
                                >
                                  Quitar
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Boton guardar */}
          <button
            onClick={() => guardarMutation.mutate()}
            disabled={guardarMutation.isPending || deportistasEnLista.length === 0}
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