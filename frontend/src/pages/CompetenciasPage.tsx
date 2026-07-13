import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { competenciaService } from '../services/api';
import { useToast } from '../hooks/useToast';
import { ConfirmModal } from '../components/ui/ConfirmModal';
import type { Competencia } from '../types';

export function CompetenciasPage() {
  const [search, setSearch] = useState('');
  const [filtroEstado, setFiltroEstado] = useState<string>('todos');
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { addToast } = useToast();

  const [deleteModal, setDeleteModal] = useState<{
    show: boolean;
    competencia: Competencia | null;
  }>({ show: false, competencia: null });

  const { data: competencias, isLoading } = useQuery({
    queryKey: ['competencias', filtroEstado],
    queryFn: () => {
      const params: Record<string, string> = {};
      if (filtroEstado !== 'todos') params.estado = filtroEstado;
      return competenciaService.getAll(params).then((r) => r.data);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => competenciaService.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['competencias'] });
      setDeleteModal({ show: false, competencia: null });
      addToast('Competencia eliminada correctamente', 'success');
    },
    onError: () => addToast('Error al eliminar la competencia', 'error'),
  });

  const filterCompetencias = competencias?.filter((c: Competencia) =>
    c.nombre.toLowerCase().includes(search.toLowerCase())
  );

  const getEstadoColor = (estado: string) => {
    switch (estado) {
      case 'PROXIMA': return 'bg-blue-100 text-blue-700';
      case 'EN_CURSO': return 'bg-yellow-100 text-yellow-700';
      case 'FINALIZADA': return 'bg-green-100 text-green-700';
      case 'CANCELADA': return 'bg-red-100 text-red-700';
      default: return 'bg-slate-100 text-slate-700';
    }
  };

  const getTipoColor = (tipo: string) => {
    switch (tipo) {
      case 'LOCAL': return 'bg-slate-100 text-slate-700';
      case 'REGIONAL': return 'bg-purple-100 text-purple-700';
      case 'NACIONAL': return 'bg-indigo-100 text-indigo-700';
      case 'INTERNACIONAL': return 'bg-orange-100 text-orange-700';
      default: return 'bg-slate-100 text-slate-700';
    }
  };

  if (isLoading) return <div className="text-center py-8 text-slate-500">Cargando...</div>;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h1 className="text-xl sm:text-2xl font-bold text-slate-800">Competencias</h1>
        <Link
          to="/competencias/nueva"
          className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-blue-700 transition-colors shrink-0"
        >
          + Nueva Competencia
        </Link>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <input
          type="text"
          placeholder="Buscar por nombre..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="flex-1 p-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <select
          value={filtroEstado}
          onChange={(e) => setFiltroEstado(e.target.value)}
          className="p-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="todos">Todos</option>
          <option value="PROXIMA">Próximas</option>
          <option value="EN_CURSO">En Curso</option>
          <option value="FINALIZADA">Finalizadas</option>
          <option value="CANCELADA">Canceladas</option>
        </select>
      </div>

      <div className="bg-white rounded-lg shadow-sm border border-slate-200 overflow-x-auto">
        <table className="w-full text-left min-w-[800px] hidden sm:table">
          <thead className="bg-slate-50">
            <tr>
              <th className="p-3 text-sm font-medium text-slate-600">Nombre</th>
              <th className="p-3 text-sm font-medium text-slate-600">Tipo</th>
              <th className="p-3 text-sm font-medium text-slate-600">Fechas</th>
              <th className="p-3 text-sm font-medium text-slate-600">Lugar</th>
              <th className="p-3 text-sm font-medium text-slate-600">Participantes</th>
              <th className="p-3 text-sm font-medium text-slate-600">Estado</th>
              <th className="p-3 text-sm font-medium text-slate-600">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {filterCompetencias?.map((c: Competencia) => (
              <tr key={c.id} className="border-t border-slate-100 hover:bg-slate-50">
                <td className="p-3">
                  <div className="font-medium text-slate-800">{c.nombre}</div>
                  {c.piscina && <div className="text-xs text-slate-500">{c.piscina}</div>}
                </td>
                <td className="p-3">
                  <span className={`px-2 py-1 rounded text-xs font-medium ${getTipoColor(c.tipo)}`}>
                    {c.tipo}
                  </span>
                </td>
                <td className="p-3 text-sm text-slate-600">
                  <div>{new Date(c.fecha_inicio).toLocaleDateString()}</div>
                  <div className="text-xs text-slate-400">al {new Date(c.fecha_fin).toLocaleDateString()}</div>
                </td>
                <td className="p-3 text-sm text-slate-600">{c.lugar || '—'}</td>
                <td className="p-3">
                  <span className="px-2 py-1 bg-slate-100 rounded text-sm text-slate-700">
                    {c.participantes_count}
                  </span>
                </td>
                <td className="p-3">
                  <span className={`px-2 py-1 rounded text-xs font-medium ${getEstadoColor(c.estado)}`}>
                    {c.estado.replace('_', ' ')}
                  </span>
                </td>
                <td className="p-3">
                  <div className="flex flex-col sm:flex-row gap-1 sm:gap-3">
                    <button
                      onClick={() => navigate(`/competencias/${c.id}`)}
                      className="text-slate-600 text-sm hover:underline text-left"
                    >
                      Ver
                    </button>
                    <button
                      onClick={() => navigate(`/competencias/${c.id}/editar`)}
                      className="text-blue-600 text-sm hover:underline text-left"
                    >
                      Editar
                    </button>
                    <button
                      onClick={() => setDeleteModal({ show: true, competencia: c })}
                      className="text-red-600 text-sm hover:underline text-left"
                    >
                      Eliminar
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="sm:hidden divide-y divide-slate-100">
          {filterCompetencias?.map((c: Competencia) => (
            <div key={c.id} className="p-4 space-y-2">
              <div className="flex items-start justify-between">
                <div>
                  <div className="font-medium text-slate-800">{c.nombre}</div>
                  <div className="text-xs text-slate-500">
                    {new Date(c.fecha_inicio).toLocaleDateString()} - {new Date(c.fecha_fin).toLocaleDateString()}
                  </div>
                </div>
                <span className={`px-2 py-1 rounded text-xs font-medium ${getEstadoColor(c.estado)}`}>
                  {c.estado.replace('_', ' ')}
                </span>
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                <button onClick={() => navigate(`/competencias/${c.id}`)} className="text-slate-600 text-sm hover:underline">Ver</button>
                <button onClick={() => navigate(`/competencias/${c.id}/editar`)} className="text-blue-600 text-sm hover:underline">Editar</button>
                <button onClick={() => setDeleteModal({ show: true, competencia: c })} className="text-red-600 text-sm hover:underline">Eliminar</button>
              </div>
            </div>
          ))}
        </div>

        {(!filterCompetencias || filterCompetencias.length === 0) && (
          <div className="p-8 text-center text-slate-500">
            No hay competencias registradas
          </div>
        )}
      </div>

      <ConfirmModal
        show={deleteModal.show}
        onClose={() => setDeleteModal({ show: false, competencia: null })}
        onConfirm={() => {
          if (deleteModal.competencia) deleteMutation.mutate(deleteModal.competencia.id);
        }}
        title="Eliminar Competencia"
        message={`¿Estás seguro que quieres eliminar "${deleteModal.competencia?.nombre}"?`}
        warningText="Esta acción no se puede deshacer."
        confirmLabel="Sí, eliminar"
        variant="danger"
        isPending={deleteMutation.isPending}
      />
    </div>
  );
}
