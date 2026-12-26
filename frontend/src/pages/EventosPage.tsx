import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { eventoService } from '../services/api';
import { useToast } from '../hooks/useToast';
import { ConfirmModal } from '../components/ui/ConfirmModal';
import type { Evento } from '../types';

export function EventosPage() {
  const [searchTerm, setSearchTerm] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [filtroEstado, setFiltroEstado] = useState<string>('todos');
  const [filtroTipo, setFiltroTipo] = useState<string>('todos');
  const queryClient = useQueryClient();
  const { addToast } = useToast();

  const [deleteModal, setDeleteModal] = useState<{
    show: boolean;
    evento: Evento | null;
  }>({ show: false, evento: null });

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSearchQuery(searchTerm.trim());
  };

  const { data: eventos, isLoading } = useQuery({
    queryKey: ['eventos', filtroEstado, filtroTipo, searchQuery],
    queryFn: () => {
      const params: Record<string, string> = {};
      if (filtroEstado !== 'todos') params.estado = filtroEstado;
      if (filtroTipo !== 'todos') params.tipo = filtroTipo;
      if (searchQuery) params.buscar = searchQuery;
      return eventoService.getAll(params).then((r) => r.data);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => eventoService.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['eventos'] });
      setDeleteModal({ show: false, evento: null });
      addToast('Evento eliminado correctamente', 'success');
    },
    onError: () => addToast('Error al eliminar el evento', 'error'),
  });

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

  const getTipoColor = (tipo: string) => {
    switch (tipo) {
      case 'COMPETENCIA': return 'bg-red-100 text-red-700';
      case 'ENTRENAMIENTO': return 'bg-blue-100 text-blue-700';
      case 'CLINICA': return 'bg-purple-100 text-purple-700';
      case 'OTRO': return 'bg-slate-100 text-slate-700';
      default: return 'bg-slate-100 text-slate-700';
    }
  };

  if (isLoading) return <div className="text-center py-8 text-slate-500">Cargando...</div>;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h1 className="text-xl sm:text-2xl font-bold text-slate-800">Eventos y Competencias</h1>
        <Link
          to="/eventos/nuevo"
          className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-blue-700 transition-colors shrink-0"
        >
          + Nuevo Evento
        </Link>
      </div>

      <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-3 w-full">
        <div className="flex-1 flex gap-2">
          <input
            type="text"
            placeholder="Buscar por nombre..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="flex-1 p-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <button
            type="submit"
            className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors flex items-center justify-center"
            title="Buscar"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </button>
        </div>
      </form>
      <div className="flex flex-col sm:flex-row gap-3 w-full">
        <select
          value={filtroEstado}
          onChange={(e) => setFiltroEstado(e.target.value)}
          className="p-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="todos">Todos los estados</option>
          <option value="BORRADOR">Borrador</option>
          <option value="PUBLICADO">Publicado</option>
          <option value="EN_CURSO">En Curso</option>
          <option value="FINALIZADO">Finalizado</option>
          <option value="CANCELADO">Cancelado</option>
        </select>
        <select
          value={filtroTipo}
          onChange={(e) => setFiltroTipo(e.target.value)}
          className="p-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="todos">Todos los tipos</option>
          <option value="COMPETENCIA">Competencia</option>
          <option value="ENTRENAMIENTO">Entrenamiento</option>
          <option value="CLINICA">Clínica/Taller</option>
          <option value="OTRO">Otro</option>
        </select>
      </div>

      <div className="bg-white rounded-lg shadow-sm border border-slate-200 overflow-x-auto">
        <table className="w-full text-left min-w-[900px] hidden sm:table">
          <thead className="bg-slate-50">
            <tr>
              <th className="p-3 text-sm font-medium text-slate-600">Nombre</th>
              <th className="p-3 text-sm font-medium text-slate-600">Tipo</th>
              <th className="p-3 text-sm font-medium text-slate-600">Fechas</th>
              <th className="p-3 text-sm font-medium text-slate-600">Lugar</th>
              <th className="p-3 text-sm font-medium text-slate-600">Estado</th>
              <th className="p-3 text-sm font-medium text-slate-600">Invitados</th>
              <th className="p-3 text-sm font-medium text-slate-600">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {eventos?.map((e: Evento) => (
              <tr key={e.id} className="border-t border-slate-100 hover:bg-slate-50">
                <td className="p-3">
                  <div className="font-medium text-slate-800">{e.nombre}</div>
                  {e.descripcion && <div className="text-xs text-slate-500 line-clamp-1">{e.descripcion}</div>}
                </td>
                <td className="p-3">
                  <span className={`px-2 py-1 rounded text-xs font-medium ${getTipoColor(e.tipo)}`}>
                    {e.tipo}
                  </span>
                </td>
                <td className="p-3 text-sm text-slate-600">
                  <div>{new Date(e.fecha_inicio).toLocaleDateString()}</div>
                  <div className="text-xs text-slate-400">al {new Date(e.fecha_fin).toLocaleDateString()}</div>
                </td>
                <td className="p-3 text-sm text-slate-600">{e.lugar || '—'}</td>
                <td className="p-3">
                  <span className={`px-2 py-1 rounded text-xs font-medium ${getEstadoColor(e.estado)}`}>
                    {e.estado.replace('_', ' ')}
                  </span>
                </td>
                <td className="p-3">
                  <span className="px-2 py-1 bg-slate-100 rounded text-sm text-slate-700">
                    {e.participaciones_count || 0}
                  </span>
                </td>
                <td className="p-3">
                  <div className="flex flex-col sm:flex-row gap-1 sm:gap-3">
                    <Link
                      to={`/eventos/${e.id}`}
                      className="text-slate-600 text-sm hover:underline text-left"
                    >
                      Ver / Gestionar
                    </Link>
                    <Link
                      to={`/eventos/${e.id}/editar`}
                      className="text-blue-600 text-sm hover:underline text-left"
                    >
                      Editar
                    </Link>
                    <button
                      onClick={() => setDeleteModal({ show: true, evento: e })}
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
          {eventos?.map((e: Evento) => (
            <div key={e.id} className="p-4 space-y-2">
              <div className="flex items-start justify-between">
                <div>
                  <div className="font-medium text-slate-800">{e.nombre}</div>
                  <div className="text-xs text-slate-500">
                    {new Date(e.fecha_inicio).toLocaleDateString()} - {new Date(e.fecha_fin).toLocaleDateString()}
                  </div>
                </div>
                <span className={`px-2 py-1 rounded text-xs font-medium ${getEstadoColor(e.estado)}`}>
                  {e.estado.replace('_', ' ')}
                </span>
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                <Link to={`/eventos/${e.id}`} className="text-slate-600 text-sm hover:underline">Ver</Link>
                <Link to={`/eventos/${e.id}/editar`} className="text-blue-600 text-sm hover:underline">Editar</Link>
                <button onClick={() => setDeleteModal({ show: true, evento: e })} className="text-red-600 text-sm hover:underline">Eliminar</button>
              </div>
            </div>
          ))}
        </div>

        {(!eventos || eventos.length === 0) && (
          <div className="p-8 text-center text-slate-500">
            No hay eventos registrados
          </div>
        )}
      </div>

      <ConfirmModal
        show={deleteModal.show}
        onClose={() => setDeleteModal({ show: false, evento: null })}
        onConfirm={() => {
          if (deleteModal.evento) deleteMutation.mutate(deleteModal.evento.id);
        }}
        title="Eliminar Evento"
        message={`¿Estás seguro que quieres eliminar "${deleteModal.evento?.nombre}"?`}
        warningText="Esta acción no se puede deshacer."
        confirmLabel="Sí, eliminar"
        variant="danger"
        isPending={deleteMutation.isPending}
      />
    </div>
  );
}