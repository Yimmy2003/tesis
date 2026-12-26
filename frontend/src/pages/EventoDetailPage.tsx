import { useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { eventoService, deportivoService, participacionEventoService, gananciaDeportistaService, unwrapList } from '../services/api';
import { useToast } from '../hooks/useToast';
import type { ParticipacionEvento, Deportista, GananciaDeportista, ParticipacionCompetencia } from '../types';

type TabType = 'invitaciones' | 'seguimiento' | 'inscripciones' | 'ganancias';

export function EventoDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { addToast } = useToast();

  const tabParam = searchParams.get('tab') as TabType | null;
  const activeTab: TabType = tabParam && ['invitaciones', 'seguimiento', 'inscripciones', 'ganancias'].includes(tabParam) ? tabParam : 'invitaciones';
  const setActiveTab = (tab: TabType) => {
    const next = new URLSearchParams(searchParams);
    next.set('tab', tab);
    setSearchParams(next, { replace: true });
  };
  const [deportistaIds, setDeportistaIds] = useState<number[]>([]);
  const [canalContacto, setCanalContacto] = useState<'WHATSAPP' | 'BOTON' | 'EMAIL' | 'OTRO'>('WHATSAPP');
  const [gananciaModal, setGananciaModal] = useState<{
    show: boolean;
    ganancia: GananciaDeportista | null;
  }>({ show: false, ganancia: null });
  const [gananciaForm, setGananciaForm] = useState({
    deportista: '' as '' | number,
    monto: 0,
    fecha_pago: '',
    metodo_pago: 'EFECTIVO' as 'EFECTIVO' | 'TRANSFERENCIA' | 'OTRO',
    estado: 'PENDIENTE' as 'PENDIENTE' | 'PAGADO' | 'ANULADO',
    notas: '',
    comprobante: null as File | null,
  });

  const { data: evento, isLoading: loadingEvento } = useQuery({
    queryKey: ['evento', id],
    queryFn: () => eventoService.getById(Number(id)).then((r) => r.data),
    enabled: !!id,
  });

  const { data: participaciones = [], isLoading: loadingParticipaciones } = useQuery({
    queryKey: ['evento', id, 'participaciones'],
    queryFn: () => eventoService.getParticipaciones(Number(id)).then((r) => r.data as ParticipacionEvento[]),
    enabled: !!id,
  });

  const { data: ganancias = [], isLoading: loadingGanancias } = useQuery({
    queryKey: ['evento', id, 'ganancias'],
    queryFn: () => eventoService.getGanancias(Number(id)).then((r) => r.data as GananciaDeportista[]),
    enabled: !!id,
  });

  const { data: inscripciones = [], isLoading: loadingInscripciones } = useQuery({
    queryKey: ['evento', id, 'inscripciones'],
    queryFn: () => eventoService.getInscripciones(Number(id)).then((r) => r.data as ParticipacionCompetencia[]),
    enabled: !!id,
  });

  const { data: deportistasAltoRendimiento = [] } = useQuery({
    queryKey: ['deportistas', 'alto-rendimiento'],
    queryFn: () => deportivoService.getAll({ es_novato: false, activo: 'true' }).then((r) => unwrapList<Deportista>(r.data)),
  });

  const invitarMutation = useMutation({
    mutationFn: (data: { deportista_ids: number[]; canal_contacto: 'WHATSAPP' | 'BOTON' | 'EMAIL' | 'OTRO' }) =>
      eventoService.invitar(Number(id), data),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['evento', id, 'participaciones'] });
      queryClient.invalidateQueries({ queryKey: ['evento', id] });
      addToast(`${res.data.invitaciones_creadas} invitación(es) generada(s)`, 'success');
      if (canalContacto === 'WHATSAPP' && res.data.enlaces?.length) {
        res.data.enlaces.slice(0, 10).forEach((e, i) => setTimeout(() => window.open(e.enlace, '_blank'), i * 250));
        if (res.data.enlaces.length > 10) addToast(`Se abrieron 10 de ${res.data.enlaces.length} chats.`, 'info');
      }
      setDeportistaIds([]);
    },
    onError: () => addToast('Error al enviar invitaciones', 'error'),
  });

  const deleteParticipacionMutation = useMutation({
    mutationFn: (partId: number) => participacionEventoService.delete(partId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['evento', id, 'participaciones'] });
      addToast('Participación eliminada', 'success');
    },
    onError: () => addToast('Error al eliminar participación', 'error'),
  });

  const responderManualMutation = useMutation({
    mutationFn: ({ partId, estado }: { partId: number; estado: 'CONFIRMADO' | 'RECHAZADO' | 'INVITADO' | 'PENDIENTE' }) =>
      participacionEventoService.responderManual(partId, { estado }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['evento', id, 'participaciones'] });
      addToast('Estado de invitación actualizado', 'success');
    },
    onError: () => addToast('Error al actualizar estado', 'error'),
  });

  const createGananciaMutation = useMutation({
    mutationFn: (data: { deportista: number; evento: number; monto: number; fecha_pago?: string; metodo_pago: 'EFECTIVO' | 'TRANSFERENCIA' | 'OTRO'; estado: 'PENDIENTE' | 'PAGADO' | 'ANULADO'; notas?: string; comprobante?: File }) =>
      gananciaDeportistaService.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['evento', id, 'ganancias'] });
      addToast('Ganancia registrada', 'success');
      setGananciaModal({ show: false, ganancia: null });
      setGananciaForm({ deportista: '', monto: 0, fecha_pago: '', metodo_pago: 'EFECTIVO', estado: 'PENDIENTE', notas: '', comprobante: null });
    },
    onError: () => addToast('Error al registrar ganancia', 'error'),
  });

  const updateGananciaMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<{ monto: number; fecha_pago?: string; metodo_pago: 'EFECTIVO' | 'TRANSFERENCIA' | 'OTRO'; estado: 'PENDIENTE' | 'PAGADO' | 'ANULADO'; notas?: string; comprobante?: File }> }) =>
      gananciaDeportistaService.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['evento', id, 'ganancias'] });
      addToast('Ganancia actualizada', 'success');
      setGananciaModal({ show: false, ganancia: null });
    },
    onError: () => addToast('Error al actualizar ganancia', 'error'),
  });

  const toggleDeportista = (depId: number) => {
    setDeportistaIds(prev =>
      prev.includes(depId) ? prev.filter(id => id !== depId) : [...prev, depId]
    );
  };

  const handleInvitar = () => {
    if (!deportistaIds.length) return;
    invitarMutation.mutate({ deportista_ids: deportistaIds, canal_contacto: canalContacto });
  };

  const openGananciaModal = (ganancia?: GananciaDeportista) => {
    if (ganancia) {
      setGananciaModal({ show: true, ganancia });
      setGananciaForm({
        deportista: ganancia.deportista,
        monto: Number(ganancia.monto),
        fecha_pago: ganancia.fecha_pago || '',
        metodo_pago: ganancia.metodo_pago,
        estado: ganancia.estado,
        notas: ganancia.notas || '',
        comprobante: null,
      });
    } else {
      setGananciaModal({ show: true, ganancia: null });
      setGananciaForm({ deportista: '', monto: 0, fecha_pago: '', metodo_pago: 'EFECTIVO', estado: 'PENDIENTE', notas: '', comprobante: null });
    }
  };

  const handleGananciaSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const existente = gananciaModal.ganancia;
    if (!existente && !gananciaForm.deportista) {
      addToast('Selecciona un deportista', 'error');
      return;
    }
    const data = {
      monto: gananciaForm.monto,
      fecha_pago: gananciaForm.fecha_pago || undefined,
      metodo_pago: gananciaForm.metodo_pago,
      estado: gananciaForm.estado,
      notas: gananciaForm.notas,
      comprobante: gananciaForm.comprobante || undefined,
    };
    if (existente) {
      updateGananciaMutation.mutate({ id: existente.id, data });
    } else {
      createGananciaMutation.mutate({
        deportista: Number(gananciaForm.deportista),
        evento: Number(id),
        ...data,
      });
    }
  };

  const marcarPagada = (g: GananciaDeportista) => {
    updateGananciaMutation.mutate({
      id: g.id,
      data: { estado: 'PAGADO', fecha_pago: g.fecha_pago || new Date().toISOString().split('T')[0], metodo_pago: g.metodo_pago },
    });
  };

  if (loadingEvento) return <div className="text-center py-8 text-slate-500">Cargando...</div>;
  if (!evento) return <div className="text-center py-8 text-red-500">Evento no encontrado</div>;

  const getEstadoColor = (estado: string) => {
    switch (estado) {
      case 'BORRADOR': return 'bg-slate-100 text-slate-700';
      case 'PUBLICADO': return 'bg-blue-100 text-blue-700';
      case 'EN_CURSO': return 'bg-yellow-100 text-yellow-700';
      case 'FINALIZADO': return 'bg-green-100 text-green-700';
      case 'CANCELADO': return 'bg-red-100 text-red-700';
      default: return 'bg-slate-100 text-slate-700';
    }
  };

  const getParticipacionEstadoColor = (estado: string) => {
    switch (estado) {
      case 'INVITADO': return 'bg-blue-100 text-blue-700';
      case 'CONFIRMADO': return 'bg-green-100 text-green-700';
      case 'RECHAZADO': return 'bg-red-100 text-red-700';
      case 'PENDIENTE': return 'bg-yellow-100 text-yellow-700';
      default: return 'bg-slate-100 text-slate-700';
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">{evento.nombre}</h1>
          <div className="flex flex-wrap items-center gap-4 mt-2 text-sm text-slate-600">
            <span className={`px-2 py-1 rounded text-xs font-medium ${getEstadoColor(evento.estado)}`}>
              {evento.estado.replace('_', ' ')}
            </span>
            <span className="px-2 py-1 bg-slate-100 rounded text-xs font-medium">{evento.tipo}</span>
            <span>📅 {new Date(evento.fecha_inicio).toLocaleDateString()} - {new Date(evento.fecha_fin).toLocaleDateString()}</span>
            <span>📍 {evento.lugar || 'Sin lugar definido'}</span>
            {evento.piscina && <span>🏊 {evento.piscina}</span>}
          </div>
        </div>
        <div className="flex gap-2">
          {evento.estado === 'BORRADOR' && (
            <button
              onClick={() => navigate(`/eventos/${evento.id}/editar`)}
              className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-blue-700 transition-colors"
            >
              Editar
            </button>
          )}
          {evento.estado === 'BORRADOR' && (
            <button
              onClick={() => eventoService.publicar(Number(id)).then(() => {
                queryClient.invalidateQueries({ queryKey: ['evento', id] });
                addToast('Evento publicado', 'success');
              })}
              className="bg-green-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-green-700 transition-colors"
            >
              Publicar
            </button>
          )}
          {evento.estado === 'PUBLICADO' && (
            <button
              onClick={() => eventoService.finalizar(Number(id)).then(() => {
                queryClient.invalidateQueries({ queryKey: ['evento', id] });
                addToast('Evento finalizado', 'success');
              })}
              className="bg-amber-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-amber-700 transition-colors"
            >
              Finalizar
            </button>
          )}
          <button
            onClick={() => navigate('/eventos')}
            className="bg-slate-200 text-slate-700 px-4 py-2 rounded-lg text-sm hover:bg-slate-300 transition-colors"
          >
            Volver
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex bg-slate-100 rounded-lg p-1 max-w-4xl">
        {[
          { id: 'invitaciones', label: 'Invitaciones', count: deportistasAltoRendimiento.length },
          { id: 'seguimiento', label: 'Seguimiento', count: participaciones.length },
          { id: 'inscripciones', label: 'Inscripciones', count: inscripciones.length },
          { id: 'ganancias', label: 'Ganancias', count: ganancias.length },
        ].map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={activeTab === t.id}
            onClick={() => setActiveTab(t.id as TabType)}
            className={`flex-1 py-2.5 rounded-md text-sm font-medium transition-colors ${
              activeTab === t.id
                ? 'bg-white text-blue-600 shadow-sm'
                : 'text-slate-600 hover:text-slate-800'
            }`}
          >
            {t.label} <span className="px-2 py-0.5 bg-slate-200 rounded text-xs">{t.count}</span>
          </button>
        ))}
      </div>

      {/* Tab: Invitaciones */}
      {activeTab === 'invitaciones' && (
        <div className="bg-white rounded-lg shadow-sm border border-slate-200 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-slate-800">Invitar Deportistas de Alto Rendimiento</h2>
          </div>

          <div className="mb-4">
            <label className="block text-sm font-medium text-slate-700 mb-2">Canal de contacto</label>
            <select
              value={canalContacto}
              onChange={(e) => setCanalContacto(e.target.value as 'WHATSAPP' | 'BOTON' | 'EMAIL' | 'OTRO')}
              className="w-full md:w-64 p-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="WHATSAPP">WhatsApp (abre wa.me)</option>
              <option value="BOTON">Botón en App (enlace único)</option>
              <option value="EMAIL">Email</option>
              <option value="OTRO">Otro</option>
            </select>
          </div>

          <div className="border border-slate-200 rounded-lg overflow-hidden">
            {deportistasAltoRendimiento.length === 0 ? (
              <div className="p-8 text-center text-slate-500">
                No hay deportistas de alto rendimiento (nadadores) registrados.
              </div>
            ) : (
              <table className="w-full">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="p-3 text-left w-12"><input type="checkbox" checked={deportistaIds.length === deportistasAltoRendimiento.length && deportistaIds.length > 0} onChange={(e) => setDeportistaIds(e.target.checked ? deportistasAltoRendimiento.map(d => d.id) : [])} className="w-4 h-4 text-blue-600" /></th>
                    <th className="p-3 text-left">Deportista</th>
                    <th className="p-3 text-left">Club</th>
                    <th className="p-3 text-left">Categoría</th>
                    <th className="p-3 text-left">Teléfono</th>
                  </tr>
                </thead>
                <tbody>
                  {deportistasAltoRendimiento.map((d) => (
                    <tr key={d.id} className="border-t border-slate-100 hover:bg-slate-50">
                       <td className="p-3">
                         <input type="checkbox" checked={deportistaIds.includes(d.id)} onChange={() => toggleDeportista(d.id)} className="w-4 h-4 text-blue-600" />
                       </td>
                      <td className="p-3 font-medium text-slate-800">{d.nombre} {d.apellido}</td>
                      <td className="p-3 text-slate-600">{d.club_info?.nombre || 'Sin club'}</td>
                      <td className="p-3 text-slate-600">{d.categoria}</td>
                      <td className="p-3 text-slate-600">{d.telefono || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {deportistaIds.length > 0 && (
            <button
              onClick={handleInvitar}
              disabled={invitarMutation.isPending}
              className="mt-4 w-full md:w-auto bg-blue-600 text-white px-6 py-2 rounded-lg text-sm hover:bg-blue-700 disabled:opacity-50 transition-colors"
            >
              {invitarMutation.isPending ? 'Enviando...' : `Invitar a ${deportistaIds.length} deportista(s) por ${canalContacto}`}
            </button>
          )}
        </div>
      )}

      {/* Tab: Seguimiento */}
      {activeTab === 'seguimiento' && (
        <div className="bg-white rounded-lg shadow-sm border border-slate-200 p-6">
          <h2 className="text-lg font-semibold text-slate-800 mb-4">Seguimiento de Invitaciones</h2>

          {loadingParticipaciones ? (
            <div className="text-center py-8 text-slate-500">Cargando...</div>
          ) : participaciones.length === 0 ? (
            <div className="text-center py-8 text-slate-500">No hay invitaciones enviadas aún.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="p-3 text-left">Deportista</th>
                    <th className="p-3 text-left">Club</th>
                    <th className="p-3 text-left">Canal</th>
                    <th className="p-3 text-left">Fecha Invitación</th>
                    <th className="p-3 text-left">Estado</th>
                    <th className="p-3 text-left">Fecha Respuesta</th>
                    <th className="p-3 text-left">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {participaciones.map((p) => (
                    <tr key={p.id} className="border-t border-slate-100 hover:bg-slate-50">
                      <td className="p-3 font-medium text-slate-800">{p.deportista_info.nombre} {p.deportista_info.apellido}</td>
                      <td className="p-3 text-slate-600">{p.deportista_info.nombre}</td>
                      <td className="p-3 text-slate-600">{p.canal_contacto}</td>
                      <td className="p-3 text-slate-600">{new Date(p.fecha_invitacion).toLocaleString()}</td>
                      <td className="p-3">
                        <span className={`px-2 py-1 rounded text-xs font-medium ${getParticipacionEstadoColor(p.estado)}`}>
                          {p.estado}
                        </span>
                      </td>
                      <td className="p-3 text-slate-600">{p.fecha_respuesta ? new Date(p.fecha_respuesta).toLocaleString() : '—'}</td>
                      <td className="p-3">
                        <div className="flex flex-wrap gap-2">
                          {p.estado !== 'CONFIRMADO' && (
                            <button
                              onClick={() => responderManualMutation.mutate({ partId: p.id, estado: 'CONFIRMADO' })}
                              disabled={responderManualMutation.isPending}
                              className="text-green-700 text-sm hover:underline"
                            >
                              Confirmar
                            </button>
                          )}
                          {p.estado !== 'RECHAZADO' && (
                            <button
                              onClick={() => responderManualMutation.mutate({ partId: p.id, estado: 'RECHAZADO' })}
                              disabled={responderManualMutation.isPending}
                              className="text-amber-700 text-sm hover:underline"
                            >
                              Rechazar
                            </button>
                          )}
                          <button
                            onClick={async () => {
                              try {
                                const r = await participacionEventoService.whatsappLink(p.id);
                                window.open(r.data.enlace, '_blank');
                              } catch {
                                addToast('No se pudo generar el enlace de WhatsApp', 'error');
                              }
                            }}
                            className="text-blue-600 text-sm hover:underline"
                          >
                            WhatsApp
                          </button>
                          <button
                            onClick={() => deleteParticipacionMutation.mutate(p.id)}
                            disabled={deleteParticipacionMutation.isPending}
                            className="text-red-600 text-sm hover:underline"
                          >
                            Eliminar
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Tab: Inscripciones */}
      {activeTab === 'inscripciones' && (
        <div className="bg-white rounded-lg shadow-sm border border-slate-200 p-6">
          <div className="flex items-center justify-between mb-4 gap-3">
            <div>
              <h2 className="text-lg font-semibold text-slate-800">Inscripciones / Resultados</h2>
              <p className="text-sm text-slate-500">Pruebas registradas para este evento (gestión por API).</p>
            </div>
          </div>
          {loadingInscripciones ? (
            <div className="text-center py-8 text-slate-500">Cargando...</div>
          ) : inscripciones.length === 0 ? (
            <div className="text-center py-8 text-slate-500">No hay inscripciones registradas.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="p-3 text-left">Deportista</th>
                    <th className="p-3 text-left">Prueba</th>
                    <th className="p-3 text-left">Tiempo</th>
                    <th className="p-3 text-left">Posición</th>
                    <th className="p-3 text-left">Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {inscripciones.map((p) => (
                    <tr key={p.id} className="border-t border-slate-100 hover:bg-slate-50">
                      <td className="p-3 font-medium text-slate-800">{p.deportista_info.nombre} {p.deportista_info.apellido}</td>
                      <td className="p-3 text-slate-600">{p.prueba}</td>
                      <td className="p-3 text-slate-600">{p.tiempo_segundos ? `${p.tiempo_segundos}s` : '—'}</td>
                      <td className="p-3 text-slate-600">{p.posicion || '—'}</td>
                      <td className="p-3">{p.descalificado ? <span className="px-2 py-1 bg-red-100 text-red-700 rounded text-xs">Descalificado</span> : p.completado ? <span className="px-2 py-1 bg-green-100 text-green-700 rounded text-xs">Completado</span> : <span className="px-2 py-1 bg-slate-100 text-slate-600 rounded text-xs">Pendiente</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Tab: Ganancias */}
      {activeTab === 'ganancias' && (
        <div className="bg-white rounded-lg shadow-sm border border-slate-200 p-6">
          <div className="flex items-center justify-between mb-4 gap-3">
            <div>
              <h2 className="text-lg font-semibold text-slate-800">Ganancias por Deportista</h2>
              <p className="text-sm text-slate-500">Registra premios y marca cuándo se pagaron.</p>
            </div>
            <button
              onClick={() => openGananciaModal()}
              className="bg-green-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-green-700 transition-colors"
            >
              + Registrar Ganancia
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
            <div className="p-3 rounded-lg bg-yellow-50 border border-yellow-200"><p className="text-xs text-yellow-700">Pendiente</p><p className="text-lg font-bold text-yellow-700">${ganancias.filter(g => g.estado === 'PENDIENTE').reduce((sum, g) => sum + Number(g.monto), 0).toLocaleString()}</p></div>
            <div className="p-3 rounded-lg bg-green-50 border border-green-200"><p className="text-xs text-green-700">Pagado</p><p className="text-lg font-bold text-green-700">${ganancias.filter(g => g.estado === 'PAGADO').reduce((sum, g) => sum + Number(g.monto), 0).toLocaleString()}</p></div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200"><p className="text-xs text-slate-600">Registros</p><p className="text-lg font-bold text-slate-800">{ganancias.length}</p></div>
          </div>

          {loadingGanancias ? (
            <div className="text-center py-8 text-slate-500">Cargando...</div>
          ) : ganancias.length === 0 ? (
            <div className="text-center py-8 text-slate-500">No hay ganancias registradas.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="p-3 text-left">Deportista</th>
                    <th className="p-3 text-right">Monto</th>
                    <th className="p-3 text-left">Estado</th>
                    <th className="p-3 text-left">Fecha Pago</th>
                    <th className="p-3 text-left">Método</th>
                    <th className="p-3 text-left">Comprobante</th>
                    <th className="p-3 text-left">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {ganancias.map((g) => (
                    <tr key={g.id} className="border-t border-slate-100 hover:bg-slate-50">
                      <td className="p-3 font-medium text-slate-800">{g.deportista_info.nombre} {g.deportista_info.apellido}</td>
                      <td className="p-3 font-bold text-right text-green-600">${Number(g.monto).toLocaleString()}</td>
                      <td className="p-3">
                        <span className={`px-2 py-1 rounded text-xs font-medium ${g.estado === 'PAGADO' ? 'bg-green-100 text-green-700' : g.estado === 'PENDIENTE' ? 'bg-yellow-100 text-yellow-700' : 'bg-red-100 text-red-700'}`}>
                          {g.estado}
                        </span>
                      </td>
                      <td className="p-3 text-slate-600">{g.fecha_pago ? new Date(g.fecha_pago).toLocaleDateString() : '—'}</td>
                      <td className="p-3 text-slate-600">{g.metodo_pago}</td>
                      <td className="p-3">{g.comprobante_url ? <button className="text-blue-600 text-sm hover:underline" onClick={() => window.open(g.comprobante_url!, '_blank')}>Ver</button> : <span className="text-slate-400">—</span>}</td>
                      <td className="p-3 space-x-3">
                        {g.estado === 'PENDIENTE' && (
                          <button onClick={() => marcarPagada(g)} className="text-green-700 text-sm hover:underline">Marcar pagada</button>
                        )}
                        <button onClick={() => openGananciaModal(g)} className="text-blue-600 text-sm hover:underline">Editar</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Modal Ganancia */}
      {gananciaModal.show && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6">
            <h3 className="text-lg font-semibold text-slate-800 mb-4">
              {gananciaModal.ganancia ? 'Editar Ganancia' : 'Registrar Ganancia'}
            </h3>
            <form onSubmit={handleGananciaSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Deportista *</label>
                <select
                  value={gananciaForm.deportista}
                  onChange={(e) => setGananciaForm({ ...gananciaForm, deportista: e.target.value ? Number(e.target.value) : '' })}
                  className="w-full p-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-slate-100"
                  required
                  disabled={!!gananciaModal.ganancia}
                >
                  <option value="">Seleccionar deportista...</option>
                  {deportistasAltoRendimiento.map((d) => (
                    <option key={d.id} value={d.id}>{d.nombre} {d.apellido}</option>
                  ))}
                </select>
                {deportistasAltoRendimiento.length === 0 && <p className="text-xs text-amber-600 mt-1">No hay deportistas de alto rendimiento activos.</p>}
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Monto ($)</label>
                <input type="number" step="0.01" min="0" value={gananciaForm.monto} onChange={(e) => setGananciaForm({ ...gananciaForm, monto: parseFloat(e.target.value) || 0 })} className="w-full p-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" required />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Fecha de Pago</label>
                <input type="date" value={gananciaForm.fecha_pago} onChange={(e) => setGananciaForm({ ...gananciaForm, fecha_pago: e.target.value })} className="w-full p-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Método</label>
                  <select value={gananciaForm.metodo_pago} onChange={(e) => setGananciaForm({ ...gananciaForm, metodo_pago: e.target.value as 'EFECTIVO' | 'TRANSFERENCIA' | 'OTRO' })} className="w-full p-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500">
                    <option value="EFECTIVO">Efectivo</option>
                    <option value="TRANSFERENCIA">Transferencia</option>
                    <option value="OTRO">Otro</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Estado</label>
                  <select value={gananciaForm.estado} onChange={(e) => setGananciaForm({ ...gananciaForm, estado: e.target.value as 'PENDIENTE' | 'PAGADO' | 'ANULADO' })} className="w-full p-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500">
                    <option value="PENDIENTE">Pendiente</option>
                    <option value="PAGADO">Pagado</option>
                    <option value="ANULADO">Anulado</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Comprobante (imagen)</label>
                <input type="file" accept="image/*" onChange={(e) => setGananciaForm({ ...gananciaForm, comprobante: e.target.files?.[0] || null })} className="w-full text-sm text-slate-600" />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Notas</label>
                <textarea value={gananciaForm.notas} onChange={(e) => setGananciaForm({ ...gananciaForm, notas: e.target.value })} rows={2} className="w-full p-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setGananciaModal({ show: false, ganancia: null })} className="flex-1 py-3 border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50">Cancelar</button>
                <button type="submit" disabled={createGananciaMutation.isPending || updateGananciaMutation.isPending} className="flex-1 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50">{createGananciaMutation.isPending || updateGananciaMutation.isPending ? 'Guardando...' : 'Guardar'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}