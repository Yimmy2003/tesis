import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { socioService, clubService, deportivoService, unwrapList } from '../services/api';
import { useToast } from '../hooks/useToast';
import type { Club, Deportista } from '../types';

interface SocioPayload {
  nombre: string;
  apellido: string;
  fecha_nacimiento: string;
  numero_documento: string;
  email: string;
  telefono: string;
  direccion: string;
  club_id?: number;
  deportistas?: { deportista_id: number; tipo_responsabilidad: string; es_principal: boolean }[];
}

interface ApiError {
  response?: {
    data?: {
      detail?: string;
      message?: string;
    };
  };
}

export function SocioFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { addToast } = useToast();
  const isEdit = Boolean(id);

  const [form, setForm] = useState({
    nombre: '',
    apellido: '',
    fecha_nacimiento: '',
    numero_documento: '',
    email: '',
    telefono: '',
    direccion: '',
  });

  const [clubId, setClubId] = useState<number | null>(null);
  const [deportistasAsociados, setDeportistasAsociados] = useState<Array<{
    deportista_id: number;
    tipo_responsabilidad: string;
    es_principal: boolean;
  }>>([]);

  const { data: socio, isLoading: loadingSocio } = useQuery({
    queryKey: ['socio', id],
    queryFn: () => socioService.getById(Number(id)).then((r) => r.data),
    enabled: isEdit,
  });

  const { data: clubes = [] } = useQuery({
    queryKey: ['clubs'],
    queryFn: () => clubService.getAll().then((r) => r.data),
  });

  const { data: deportistas = [] } = useQuery({
    queryKey: ['deportistas', {}],
    queryFn: () => deportivoService.getAll().then((r) => unwrapList<Deportista>(r.data)),
  });

  useEffect(() => {
    if (socio) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setForm({
        nombre: socio.nombre,
        apellido: socio.apellido,
        fecha_nacimiento: socio.fecha_nacimiento,
        numero_documento: socio.numero_documento,
        email: socio.email || '',
        telefono: socio.telefono || '',
        direccion: socio.direccion || '',
      });
      if (socio.clubes && socio.clubes.length > 0) {
        setClubId(socio.clubes[0].id);
      }
      if (socio.deportistas_asociados) {
        setDeportistasAsociados(socio.deportistas_asociados.map((d: { id: number; tipo_responsabilidad: string; es_principal: boolean }) => ({
          deportista_id: d.id,
          tipo_responsabilidad: d.tipo_responsabilidad,
          es_principal: d.es_principal,
        })));
      }
    }
  }, [socio]);

  const createMutation = useMutation({
    mutationFn: (data: SocioPayload) => socioService.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['socios'] });
      addToast('Socio creado correctamente', 'success');
      navigate('/socios');
    },
    onError: (error: ApiError) => {
      const msg = error.response?.data?.detail || error.response?.data?.message || 'Error al crear socio';
      addToast(msg, 'error');
    },
  });

  const updateMutation = useMutation({
    mutationFn: (data: SocioPayload) => socioService.update(Number(id), data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['socios'] });
      queryClient.invalidateQueries({ queryKey: ['socio', id] });
      addToast('Socio actualizado correctamente', 'success');
      navigate(`/socios/${id}`);
    },
    onError: (error: ApiError) => {
      const msg = error.response?.data?.detail || error.response?.data?.message || 'Error al actualizar socio';
      addToast(msg, 'error');
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const payload = { ...form, club_id: clubId ?? undefined, deportistas: deportistasAsociados };
    if (isEdit) {
      updateMutation.mutate(payload);
    } else {
      createMutation.mutate(payload);
    }
  };

  const agregarDeportista = () => {
    setDeportistasAsociados([
      ...deportistasAsociados,
      { deportista_id: 0, tipo_responsabilidad: 'PROPIO', es_principal: false }
    ]);
  };

  const eliminarDeportista = (index: number) => {
    setDeportistasAsociados(deportistasAsociados.filter((_, i) => i !== index));
  };

  const actualizarDeportista = (index: number, campo: string, valor: string | number | boolean) => {
    const nuevos = [...deportistasAsociados];
    nuevos[index] = { ...nuevos[index], [campo]: valor };
    setDeportistasAsociados(nuevos);
  };

  if (isEdit && loadingSocio) return <div className="text-center py-8 text-slate-500">Cargando...</div>;

  return (
    <div className="max-w-2xl mx-auto">
      <h1 className="text-xl sm:text-2xl font-bold text-slate-800 mb-6">
        {isEdit ? 'Editar Socio' : 'Nuevo Socio'}
      </h1>

      <form onSubmit={handleSubmit} className="bg-white rounded-lg shadow-sm border border-slate-200 p-6 space-y-6">
        {/* Datos personales */}
        <div>
          <h3 className="text-sm font-semibold text-slate-700 mb-3 uppercase tracking-wide">Datos Personales</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
              <label className="block text-sm font-medium text-slate-700 mb-1">Apellido *</label>
              <input
                type="text"
                required
                value={form.apellido}
                onChange={(e) => setForm({ ...form, apellido: e.target.value })}
                className="w-full p-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Fecha de Nacimiento *</label>
              <input
                type="date"
                required
                value={form.fecha_nacimiento}
                onChange={(e) => setForm({ ...form, fecha_nacimiento: e.target.value })}
                className="w-full p-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Número de Documento *</label>
              <input
                type="text"
                required
                value={form.numero_documento}
                onChange={(e) => setForm({ ...form, numero_documento: e.target.value })}
                className="w-full p-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Email</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full p-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Teléfono</label>
              <input
                type="text"
                value={form.telefono}
                onChange={(e) => setForm({ ...form, telefono: e.target.value })}
                className="w-full p-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div className="mt-4">
            <label className="block text-sm font-medium text-slate-700 mb-1">Dirección</label>
            <textarea
              value={form.direccion}
              onChange={(e) => setForm({ ...form, direccion: e.target.value })}
              rows={2}
              className="w-full p-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        {/* Club */}
        <div>
          <h3 className="text-sm font-semibold text-slate-700 mb-3 uppercase tracking-wide">Club</h3>
          <select
            value={clubId ?? ''}
            onChange={(e) => setClubId(e.target.value ? Number(e.target.value) : null)}
            className="w-full p-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">Seleccionar club...</option>
            {clubes.map((club: Club) => (
              <option key={club.id} value={club.id}>{club.nombre}</option>
            ))}
          </select>
        </div>

        {/* Deportistas asociados */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-slate-700 uppercase tracking-wide">Deportistas Asociados</h3>
            <button
              type="button"
              onClick={agregarDeportista}
              className="text-sm text-blue-600 hover:text-blue-800 font-medium"
            >
              + Agregar Deportista
            </button>
          </div>

          {deportistasAsociados.length === 0 ? (
            <p className="text-sm text-slate-500 italic">No hay deportistas asociados. Puede agregar si es responsable de algún deportista.</p>
          ) : (
            <div className="space-y-3">
              {deportistasAsociados.map((dep, index) => (
                <div key={index} className="flex flex-col sm:flex-row gap-2 p-3 bg-slate-50 rounded-lg border border-slate-200">
                  <select
                    value={dep.deportista_id}
                    onChange={(e) => actualizarDeportista(index, 'deportista_id', Number(e.target.value))}
                    className="flex-1 p-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">Seleccionar deportista...</option>
                    {deportistas.map((d: Deportista) => (
                      <option key={d.id} value={d.id}>{d.nombre} {d.apellido}</option>
                    ))}
                  </select>

                  <select
                    value={dep.tipo_responsabilidad}
                    onChange={(e) => actualizarDeportista(index, 'tipo_responsabilidad', e.target.value)}
                    className="p-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="PROPIO">Él es el deportista</option>
                    <option value="PADRE">Padre</option>
                    <option value="MADRE">Madre</option>
                    <option value="ABUELO">Abuelo/a</option>
                    <option value="TUTOR">Tutor Legal</option>
                    <option value="OTRO">Otro Representante Autorizado</option>
                  </select>

                  <label className="flex items-center gap-2 text-sm text-slate-600">
                    <input
                      type="checkbox"
                      checked={dep.es_principal}
                      onChange={(e) => actualizarDeportista(index, 'es_principal', e.target.checked)}
                      className="rounded"
                    />
                    Principal
                  </label>

                  <button
                    type="button"
                    onClick={() => eliminarDeportista(index)}
                    className="text-red-500 hover:text-red-700 text-sm font-medium"
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex gap-3 pt-4 border-t border-slate-200">
          <button
            type="submit"
            disabled={createMutation.isPending || updateMutation.isPending}
            className="bg-blue-600 text-white px-6 py-2 rounded-lg text-sm hover:bg-blue-700 transition-colors disabled:opacity-50"
          >
            {createMutation.isPending || updateMutation.isPending ? 'Guardando...' : isEdit ? 'Guardar Cambios' : 'Crear Socio'}
          </button>
          <button
            type="button"
            onClick={() => navigate('/socios')}
            className="bg-slate-200 text-slate-700 px-6 py-2 rounded-lg text-sm hover:bg-slate-300 transition-colors"
          >
            Cancelar
          </button>
        </div>
      </form>
    </div>
  );
}
