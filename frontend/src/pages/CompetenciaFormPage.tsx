import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { competenciaService, clubService } from '../services/api';
import { useToast } from '../hooks/useToast';

export function CompetenciaFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { addToast } = useToast();
  const isEdit = Boolean(id);

  const [form, setForm] = useState({
    nombre: '',
    descripcion: '',
    tipo: 'LOCAL',
    fecha_inicio: '',
    fecha_fin: '',
    fecha_limite_inscripcion: '',
    lugar: '',
    piscina: '',
    estado: 'PROXIMA',
    club_organizador: null as number | null,
  });

  const { data: competencia, isLoading: loadingCompetencia } = useQuery({
    queryKey: ['competencia', id],
    queryFn: () => competenciaService.getById(Number(id)).then((r) => r.data),
    enabled: isEdit,
  });

  const { data: clubes } = useQuery({
    queryKey: ['clubes'],
    queryFn: () => clubService.getActivos().then((r) => r.data),
  });

  useEffect(() => {
    if (competencia) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setForm({
        nombre: competencia.nombre,
        descripcion: competencia.descripcion || '',
        tipo: competencia.tipo,
        fecha_inicio: competencia.fecha_inicio,
        fecha_fin: competencia.fecha_fin,
        fecha_limite_inscripcion: competencia.fecha_limite_inscripcion || '',
        lugar: competencia.lugar || '',
        piscina: competencia.piscina || '',
        estado: competencia.estado,
        club_organizador: competencia.club_organizador ?? null,
      });
    }
  }, [competencia]);

  interface CompetenciaFormData {
    nombre: string;
    descripcion: string;
    tipo: string;
    fecha_inicio: string;
    fecha_fin: string;
    fecha_limite_inscripcion: string;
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

  const createMutation = useMutation({
    mutationFn: (data: CompetenciaFormData) => competenciaService.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['competencias'] });
      addToast('Competencia creada correctamente', 'success');
      navigate('/competencias');
    },
    onError: (error: ApiError) => {
      addToast(error.response?.data?.detail || 'Error al crear competencia', 'error');
    },
  });

  const updateMutation = useMutation({
    mutationFn: (data: CompetenciaFormData) => competenciaService.update(Number(id), data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['competencias'] });
      queryClient.invalidateQueries({ queryKey: ['competencia', id] });
      addToast('Competencia actualizada correctamente', 'success');
      navigate(`/competencias/${id}`);
    },
    onError: (error: ApiError) => {
      addToast(error.response?.data?.detail || 'Error al actualizar competencia', 'error');
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const data: CompetenciaFormData = {
      ...form,
      club_organizador: form.club_organizador ? Number(form.club_organizador) : null,
    } as CompetenciaFormData;
    if (isEdit) {
      updateMutation.mutate(data);
    } else {
      createMutation.mutate(data);
    }
  };

  if (isEdit && loadingCompetencia) return <div className="text-center py-8 text-slate-500">Cargando...</div>;

  return (
    <div className="max-w-2xl mx-auto">
      <h1 className="text-xl sm:text-2xl font-bold text-slate-800 mb-6">
        {isEdit ? 'Editar Competencia' : 'Nueva Competencia'}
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
              <option value="LOCAL">Local</option>
              <option value="REGIONAL">Regional</option>
              <option value="NACIONAL">Nacional</option>
              <option value="INTERNACIONAL">Internacional</option>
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
              <option value="PROXIMA">Próxima</option>
              <option value="EN_CURSO">En Curso</option>
              <option value="FINALIZADA">Finalizada</option>
              <option value="CANCELADA">Cancelada</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Fecha Inicio *</label>
            <input
              type="date"
              required
              value={form.fecha_inicio}
              onChange={(e) => setForm({ ...form, fecha_inicio: e.target.value })}
              className="w-full p-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Fecha Fin *</label>
            <input
              type="date"
              required
              value={form.fecha_fin}
              onChange={(e) => setForm({ ...form, fecha_fin: e.target.value })}
              className="w-full p-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Fecha Límite Inscripción</label>
            <input
              type="date"
              value={form.fecha_limite_inscripcion}
              onChange={(e) => setForm({ ...form, fecha_limite_inscripcion: e.target.value })}
              className="w-full p-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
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

        <div className="flex gap-3 pt-4">
          <button
            type="submit"
            disabled={createMutation.isPending || updateMutation.isPending}
            className="bg-blue-600 text-white px-6 py-2 rounded-lg text-sm hover:bg-blue-700 transition-colors disabled:opacity-50"
          >
            {createMutation.isPending || updateMutation.isPending ? 'Guardando...' : isEdit ? 'Guardar Cambios' : 'Crear Competencia'}
          </button>
          <button
            type="button"
            onClick={() => navigate('/competencias')}
            className="bg-slate-200 text-slate-700 px-6 py-2 rounded-lg text-sm hover:bg-slate-300 transition-colors"
          >
            Cancelar
          </button>
        </div>
      </form>
    </div>
  );
}
