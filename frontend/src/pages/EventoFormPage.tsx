import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { eventoService, clubService, deportivoService, unwrapList } from '../services/api';
import { useToast } from '../hooks/useToast';
import type { Deportista } from '../types';

export function EventoFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { addToast } = useToast();
  const isEdit = Boolean(id);

  const [form, setForm] = useState({
    nombre: '',
    descripcion: '',
    tipo: 'COMPETENCIA',
    fecha_inicio: '',
    fecha_fin: '',
    fecha_limite_inscripcion: '',
    lugar: '',
    piscina: '',
    estado: 'BORRADOR',
    club_organizador: null as number | null,
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [deportistaIds, setDeportistaIds] = useState<number[]>([]);
  const [enviarInvitaciones, setEnviarInvitaciones] = useState(true);
  const [canalContacto, setCanalContacto] = useState<'WHATSAPP' | 'BOTON' | 'EMAIL' | 'OTRO'>('WHATSAPP');

  const { data: evento, isLoading: loadingEvento } = useQuery({
    queryKey: ['evento', id],
    queryFn: () => eventoService.getById(Number(id)).then((r) => r.data),
    enabled: isEdit,
  });

  const { data: clubes } = useQuery({
    queryKey: ['clubes'],
    queryFn: () => clubService.getActivos().then((r) => r.data),
  });

  const { data: deportistasAltoRendimiento = [] } = useQuery({
    queryKey: ['deportistas', 'alto-rendimiento'],
    queryFn: () => deportivoService.getAll({ es_novato: false, activo: 'true' }).then((r) => unwrapList<Deportista>(r.data)),
    enabled: !isEdit,
  });

  useEffect(() => {
    if (evento) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setForm({
        nombre: evento.nombre,
        descripcion: evento.descripcion || '',
        tipo: evento.tipo,
        fecha_inicio: evento.fecha_inicio,
        fecha_fin: evento.fecha_fin,
        fecha_limite_inscripcion: evento.fecha_limite_inscripcion || '',
        lugar: evento.lugar || '',
        piscina: evento.piscina || '',
        estado: evento.estado,
        club_organizador: evento.club_organizador ?? null,
      });
    }
  }, [evento]);

  const validateDates = (fechaInicio = form.fecha_inicio, fechaFin = form.fecha_fin, limite = form.fecha_limite_inscripcion) => {
    const newErrors: Record<string, string> = {};
    if (fechaInicio && fechaFin && fechaFin < fechaInicio) {
      newErrors.fecha_fin = 'La fecha de fin no puede ser anterior a la de inicio';
    }
    if (limite && fechaInicio && limite > fechaInicio) {
      newErrors.fecha_limite_inscripcion = 'La fecha límite no puede ser posterior al inicio';
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    validateDates(form.fecha_inicio, form.fecha_fin, form.fecha_limite_inscripcion);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.fecha_inicio, form.fecha_fin, form.fecha_limite_inscripcion]);

  interface EventoFormData {
    nombre: string;
    descripcion: string;
    tipo: string;
    fecha_inicio: string;
    fecha_fin: string;
    fecha_limite_inscripcion?: string;
    lugar: string;
    piscina: string;
    estado: string;
    club_organizador: number | null;
  }

  interface ApiError {
    response?: {
      data?: {
        detail?: string;
      };
    };
  }

  const abrirEnlacesWhatsApp = (enlaces: { enlace: string; deportista: string; destinatario?: string }[]) => {
    if (!enlaces.length) return;
    enlaces.slice(0, 10).forEach((e, i) => {
      setTimeout(() => window.open(e.enlace, '_blank'), i * 250);
    });
    if (enlaces.length > 10) {
      addToast(`Se abrieron 10 de ${enlaces.length} chats. Revisa Seguimiento para abrir el resto.`, 'info');
    }
  };

  const invitarMutation = useMutation({
    mutationFn: ({ eventoId, ids }: { eventoId: number; ids: number[] }) =>
      eventoService.invitar(eventoId, { deportista_ids: ids, canal_contacto: canalContacto }),
  });

  const createMutation = useMutation({
    mutationFn: (data: EventoFormData) => eventoService.create(data),
    onSuccess: async (res) => {
      queryClient.invalidateQueries({ queryKey: ['eventos'] });
      const eventoId = res.data.id;
      if (enviarInvitaciones && deportistaIds.length > 0) {
        try {
          const inv = await invitarMutation.mutateAsync({ eventoId, ids: deportistaIds });
          addToast(`Evento creado e ${inv.data.invitaciones_creadas} invitación(es) generada(s)`, 'success');
          if (canalContacto === 'WHATSAPP') {
            abrirEnlacesWhatsApp(inv.data.enlaces || []);
            if (inv.data.sin_contacto?.length) {
              addToast(`${inv.data.sin_contacto.length} deportista(s) sin teléfono de contacto (menor: requiere representante/tutor).`, 'error');
            }
          }
          navigate(`/eventos/${eventoId}?tab=seguimiento`);
          return;
        } catch {
          addToast('Evento creado, pero hubo un error al generar invitaciones', 'error');
          navigate(`/eventos/${eventoId}?tab=invitaciones`);
          return;
        }
      }
      addToast('Evento creado correctamente', 'success');
      navigate(deportistaIds.length > 0 ? `/eventos/${eventoId}?tab=invitaciones` : '/eventos');
    },
    onError: (error: ApiError) => {
      addToast(error.response?.data?.detail || 'Error al crear evento', 'error');
    },
  });

  const updateMutation = useMutation({
    mutationFn: (data: EventoFormData) => eventoService.update(Number(id), data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['eventos'] });
      queryClient.invalidateQueries({ queryKey: ['evento', id] });
      addToast('Evento actualizado correctamente', 'success');
      navigate(`/eventos/${id}`);
    },
    onError: (error: ApiError) => {
      addToast(error.response?.data?.detail || 'Error al actualizar evento', 'error');
    },
  });

  const toggleDeportista = (depId: number) => {
    setDeportistaIds((prev) => (prev.includes(depId) ? prev.filter((x) => x !== depId) : [...prev, depId]));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateDates()) return;
    const data: EventoFormData = {
      ...form,
      club_organizador: form.club_organizador ? Number(form.club_organizador) : null,
    } as EventoFormData;
    if (isEdit) {
      updateMutation.mutate(data);
    } else {
      createMutation.mutate(data);
    }
  };

  if (isEdit && loadingEvento) return <div className="text-center py-8 text-slate-500">Cargando...</div>;

  return (
    <div className="max-w-2xl mx-auto">
      <h1 className="text-xl sm:text-2xl font-bold text-slate-800 mb-6">
        {isEdit ? 'Editar Evento' : 'Nuevo Evento'}
      </h1>

      <form onSubmit={handleSubmit} className="bg-white rounded-lg shadow-sm border border-slate-200 p-6 space-y-4">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Nombre *</label>
          <input
            type="text"
            required
            value={form.nombre}
            onChange={(e) => setForm({ ...form, nombre: e.target.value })}
            className="w-full p-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Descripción</label>
          <textarea
            value={form.descripcion}
            onChange={(e) => setForm({ ...form, descripcion: e.target.value })}
            rows={2}
            className="w-full p-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Tipo *</label>
            <select
              required
              value={form.tipo}
              onChange={(e) => setForm({ ...form, tipo: e.target.value })}
              className="w-full p-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="COMPETENCIA">Competencia</option>
              <option value="LOCAL">Local</option>
              <option value="REGIONAL">Regional</option>
              <option value="NACIONAL">Nacional</option>
              <option value="INTERNACIONAL">Internacional</option>
              <option value="ENTRENAMIENTO">Entrenamiento Especial</option>
              <option value="CLINICA">Clínica/Taller</option>
              <option value="OTRO">Otro</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Estado *</label>
            <select
              required
              value={form.estado}
              onChange={(e) => setForm({ ...form, estado: e.target.value })}
              className="w-full p-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="BORRADOR">Borrador</option>
              <option value="PUBLICADO">Publicado</option>
              <option value="EN_CURSO">En Curso</option>
              <option value="FINALIZADO">Finalizado</option>
              <option value="CANCELADO">Cancelado</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Fecha Inicio *</label>
            <input
              type="date"
              required
              max={form.fecha_fin || undefined}
              value={form.fecha_inicio}
              onChange={(e) => {
                const value = e.target.value;
                setForm({ ...form, fecha_inicio: value });
                validateDates(value, form.fecha_fin, form.fecha_limite_inscripcion);
              }}
              className={`w-full p-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 ${errors.fecha_inicio ? 'border-red-500' : ''}`}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Fecha Fin *</label>
            <input
              type="date"
              required
              min={form.fecha_inicio || undefined}
              value={form.fecha_fin}
              onChange={(e) => {
                const value = e.target.value;
                setForm({ ...form, fecha_fin: value });
                validateDates(form.fecha_inicio, value, form.fecha_limite_inscripcion);
              }}
              className={`w-full p-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 ${errors.fecha_fin ? 'border-red-500' : ''}`}
            />
            {errors.fecha_fin && <p className="text-red-500 text-xs mt-1">{errors.fecha_fin}</p>}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Límite inscripción (opcional)</label>
            <input
              type="date"
              max={form.fecha_inicio || undefined}
              value={form.fecha_limite_inscripcion}
              onChange={(e) => {
                const value = e.target.value;
                setForm({ ...form, fecha_limite_inscripcion: value });
                validateDates(form.fecha_inicio, form.fecha_fin, value);
              }}
              className="w-full p-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            {errors.fecha_limite_inscripcion && <p className="text-red-500 text-xs mt-1">{errors.fecha_limite_inscripcion}</p>}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Lugar</label>
            <input
              type="text"
              value={form.lugar}
              onChange={(e) => setForm({ ...form, lugar: e.target.value })}
              className="w-full p-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Piscina</label>
            <input
              type="text"
              placeholder="Ej: 25m, 50m"
              value={form.piscina}
              onChange={(e) => setForm({ ...form, piscina: e.target.value })}
              className="w-full p-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Club Organizador</label>
          <select
            value={form.club_organizador ?? ''}
            onChange={(e) => setForm({ ...form, club_organizador: e.target.value ? Number(e.target.value) : null })}
            className="w-full p-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">Ninguno</option>
            {clubes?.map((c) => (
              <option key={c.id} value={c.id}>{c.nombre}</option>
            ))}
          </select>
        </div>

        {!isEdit && (
          <div className="border border-slate-200 rounded-lg p-4 space-y-4 bg-slate-50">
            <div className="flex items-start justify-between gap-4 flex-wrap">
              <div>
                <h2 className="text-sm font-semibold text-slate-800">Convocar deportistas</h2>
                <p className="text-xs text-slate-500 mt-1">Selecciona atletas y genera la invitación al crear el evento.</p>
              </div>
              <label className="inline-flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={enviarInvitaciones}
                  onChange={(e) => setEnviarInvitaciones(e.target.checked)}
                  className="w-4 h-4 text-blue-600"
                />
                Generar invitaciones al guardar
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Canal</label>
                <select
                  value={canalContacto}
                  onChange={(e) => setCanalContacto(e.target.value as 'WHATSAPP' | 'BOTON' | 'EMAIL' | 'OTRO')}
                  className="w-full p-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                >
                  <option value="WHATSAPP">WhatsApp (abre chat con mensaje listo)</option>
                  <option value="BOTON">Botón en App (enlace único)</option>
                  <option value="EMAIL">Email</option>
                  <option value="OTRO">Otro</option>
                </select>
              </div>
              <div className="text-sm text-slate-600 flex items-end">
                {deportistaIds.length > 0 ? `${deportistaIds.length} deportista(s) seleccionado(s)` : 'Ningún deportista seleccionado'}
              </div>
            </div>

            <div className="border border-slate-200 rounded-lg overflow-hidden bg-white max-h-72 overflow-y-auto">
              {deportistasAltoRendimiento.length === 0 ? (
                <div className="p-4 text-sm text-slate-500">No hay deportistas de alto rendimiento activos.</div>
              ) : (
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 sticky top-0">
                    <tr>
                      <th className="p-2 text-left w-10">
                        <input
                          type="checkbox"
                          checked={deportistaIds.length === deportistasAltoRendimiento.length && deportistaIds.length > 0}
                          onChange={(e) => setDeportistaIds(e.target.checked ? deportistasAltoRendimiento.map((d) => d.id) : [])}
                          className="w-4 h-4 text-blue-600"
                        />
                      </th>
                      <th className="p-2 text-left">Deportista</th>
                      <th className="p-2 text-left">Club</th>
                      <th className="p-2 text-left">Teléfono</th>
                    </tr>
                  </thead>
                  <tbody>
                    {deportistasAltoRendimiento.map((d) => (
                      <tr key={d.id} className="border-t border-slate-100 hover:bg-slate-50">
                        <td className="p-2">
                          <input type="checkbox" checked={deportistaIds.includes(d.id)} onChange={() => toggleDeportista(d.id)} className="w-4 h-4 text-blue-600" />
                        </td>
                        <td className="p-2 font-medium text-slate-800">{d.nombre} {d.apellido}</td>
                        <td className="p-2 text-slate-600">{d.club_info?.nombre || 'Sin club'}</td>
                        <td className="p-2 text-slate-600">{d.telefono || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            {enviarInvitaciones && canalContacto === 'WHATSAPP' && deportistaIds.length > 0 && (
              <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded p-2">
                Al guardar se abrirán chats de WhatsApp con el mensaje listo. Para <b>menores de edad</b> se enviará al <b>padre/tutor</b>; para mayores, al deportista. Permite ventanas emergentes.
              </p>
            )}
          </div>
        )}

        <div className="flex gap-3 pt-4">
          <button
            type="submit"
            disabled={createMutation.isPending || updateMutation.isPending || invitarMutation.isPending}
            className="bg-blue-600 text-white px-6 py-2 rounded-lg text-sm hover:bg-blue-700 transition-colors disabled:opacity-50"
          >
            {createMutation.isPending || invitarMutation.isPending ? 'Guardando...' : updateMutation.isPending ? 'Guardando...' : isEdit ? 'Guardar Cambios' : (enviarInvitaciones && deportistaIds.length > 0 ? 'Crear e invitar' : 'Crear Evento')}
          </button>
          <button
            type="button"
            onClick={() => navigate('/eventos')}
            className="bg-slate-200 text-slate-700 px-6 py-2 rounded-lg text-sm hover:bg-slate-300 transition-colors"
          >
            Cancelar
          </button>
        </div>
      </form>
    </div>
  );
}