import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { clubService } from '../services/api';
import { useToast } from '../hooks/useToast';
import { ConfirmModal } from '../components/ui/ConfirmModal';
import type { Club } from '../types';

export function ClubesPage() {
  const [searchTerm, setSearchTerm] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [filtroActivo, setFiltroActivo] = useState<string>('todos');
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { addToast } = useToast();

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSearchQuery(searchTerm.trim());
  };

  const [deleteModal, setDeleteModal] = useState<{
    show: boolean;
    club: Club | null;
  }>({ show: false, club: null });

  const [statusModal, setStatusModal] = useState<{
    show: boolean;
    club: Club | null;
  }>({ show: false, club: null });

  const { data: clubes, isLoading } = useQuery({
    queryKey: ['clubes', filtroActivo, searchQuery],
    queryFn: () => {
      const params: Record<string, string> = {};
      if (filtroActivo === 'activos') params.activo = 'true';
      else if (filtroActivo === 'inactivos') params.activo = 'false';
      if (searchQuery) params.buscar = searchQuery;
      return clubService.getAll(params).then((r) => r.data);
    },
  });

  const toggleActivoMutation = useMutation({
    mutationFn: ({ id, activo }: { id: number; activo: boolean }) =>
      clubService.update(id, { activo: !activo }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['clubes'] });
      addToast('Estado del club actualizado', 'success');
    },
    onError: () => addToast('Error al cambiar estado del club', 'error'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => clubService.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['clubes'] });
      addToast('Club eliminado correctamente', 'success');
    },
    onError: () => addToast('Error al eliminar el club', 'error'),
  });

  if (isLoading) return <div className="text-center py-8 text-slate-500">Cargando...</div>;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h1 className="text-xl sm:text-2xl font-bold text-slate-800">Clubes</h1>
        <Link
          to="/clubes/nuevo"
          className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-blue-700 transition-colors shrink-0"
        >
          + Nuevo Club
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
          value={filtroActivo}
          onChange={(e) => setFiltroActivo(e.target.value)}
          className="p-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="todos">Todos</option>
          <option value="activos">Activos</option>
          <option value="inactivos">Inactivos</option>
        </select>
      </div>

      <div className="bg-white rounded-lg shadow-sm border border-slate-200 overflow-x-auto">
        <table className="w-full text-left min-w-[600px] hidden sm:table">
          <thead className="bg-slate-50">
            <tr>
              <th className="p-3 text-sm font-medium text-slate-600">Club</th>
              <th className="p-3 text-sm font-medium text-slate-600">Descripción</th>
              <th className="p-3 text-sm font-medium text-slate-600">Deportistas</th>
              <th className="p-3 text-sm font-medium text-slate-600">Estado</th>
              <th className="p-3 text-sm font-medium text-slate-600">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {clubes?.map((c: Club) => (
              <tr key={c.id} className={`border-t border-slate-100 hover:bg-slate-50 ${!c.activo ? 'opacity-60' : ''}`}>
                <td className="p-3">
                  <div className="flex items-center gap-3">
                    {c.logo_url ? (
                      <img src={c.logo_url} alt={c.nombre} className="w-10 h-10 rounded-lg object-cover border border-slate-200 shrink-0" />
                    ) : (
                      <div className="w-10 h-10 rounded-lg bg-slate-100 flex items-center justify-center text-slate-400 text-sm font-bold shrink-0">
                        {c.nombre.charAt(0)}
                      </div>
                    )}
                    <div>
                      <div className="font-medium text-slate-800">
                        {c.nombre}
                        {c.es_liga_cantonal && (
                          <span className="ml-2 inline-block px-2 py-0.5 bg-purple-100 text-purple-700 rounded text-xs font-medium align-middle">
                            Liga Cantonal
                          </span>
                        )}
                      </div>
                      {c.direccion && (
                        <div className="text-xs text-slate-500">{c.direccion}</div>
                      )}
                    </div>
                  </div>
                </td>
                <td className="p-3 text-sm text-slate-600 max-w-[200px] truncate">
                  {c.descripcion || '—'}
                </td>
                <td className="p-3">
                  <span className="px-2 py-1 bg-slate-100 rounded text-sm text-slate-700">
                    {c.deportistas_count ?? 0}
                  </span>
                </td>
                <td className="p-3">
                  {c.activo ? (
                    <span className="px-2 py-1 bg-green-100 text-green-700 rounded text-sm font-medium">Activo</span>
                  ) : (
                    <span className="px-2 py-1 bg-red-100 text-red-700 rounded text-sm font-medium">Inactivo</span>
                  )}
                </td>
                <td className="p-3">
                  <div className="flex flex-col sm:flex-row gap-1 sm:gap-3">
                    <button
                      onClick={() => navigate(`/clubes/${c.id}/editar`)}
                      className="text-blue-600 text-sm hover:underline text-left"
                    >
                      Editar
                    </button>
                    <button
                      onClick={() => setStatusModal({ show: true, club: c })}
                      className={`text-sm hover:underline text-left ${c.activo ? 'text-red-600' : 'text-green-600'}`}
                    >
                      {c.activo ? 'Desactivar' : 'Activar'}
                    </button>
                    <button
                      onClick={() => setDeleteModal({ show: true, club: c })}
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
          {clubes?.map((c: Club) => (
            <div key={c.id} className={`p-4 space-y-2 ${!c.activo ? 'opacity-60' : ''}`}>
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  {c.logo_url ? (
                    <img src={c.logo_url} alt={c.nombre} className="w-12 h-12 rounded-lg object-cover border border-slate-200 shrink-0" />
                  ) : (
                    <div className="w-12 h-12 rounded-lg bg-slate-100 flex items-center justify-center text-slate-400 text-lg font-bold shrink-0">
                      {c.nombre.charAt(0)}
                    </div>
                  )}
                  <div>
                    <div className="font-medium text-slate-800">
                      {c.nombre}
                      {c.es_liga_cantonal && (
                        <span className="ml-2 inline-block px-2 py-0.5 bg-purple-100 text-purple-700 rounded text-xs font-medium align-middle">
                          Liga Cantonal
                        </span>
                      )}
                    </div>
                    {c.direccion && (
                      <div className="text-xs text-slate-500">{c.direccion}</div>
                    )}
                  </div>
                </div>
                <span className="px-2 py-1 bg-slate-100 rounded text-xs text-slate-700">
                  {c.deportistas_count ?? 0} deportistas
                </span>
              </div>
              {c.descripcion && (
                <p className="text-sm text-slate-500 line-clamp-2">{c.descripcion}</p>
              )}
              <div className="flex flex-wrap gap-2 pt-1">
                {c.activo ? (
                  <span className="px-2 py-0.5 bg-green-100 text-green-700 rounded text-xs font-medium">Activo</span>
                ) : (
                  <span className="px-2 py-0.5 bg-red-100 text-red-700 rounded text-xs font-medium">Inactivo</span>
                )}
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  onClick={() => navigate(`/clubes/${c.id}/editar`)}
                  className="text-blue-600 text-sm hover:underline"
                >
                  Editar
                </button>
                <button
                  onClick={() => setStatusModal({ show: true, club: c })}
                  className={`text-sm hover:underline ${c.activo ? 'text-red-600' : 'text-green-600'}`}
                >
                  {c.activo ? 'Desactivar' : 'Activar'}
                </button>
                <button
                  onClick={() => setDeleteModal({ show: true, club: c })}
                  className="text-red-600 text-sm hover:underline"
                >
                  Eliminar
                </button>
              </div>
            </div>
          ))}
        </div>

        {(!clubes || clubes.length === 0) && (
          <div className="p-8 text-center text-slate-500">
            No hay clubes registrados
          </div>
        )}
      </div>

      <ConfirmModal
        show={deleteModal.show}
        onClose={() => setDeleteModal({ show: false, club: null })}
        onConfirm={() => {
          if (deleteModal.club) deleteMutation.mutate(deleteModal.club.id);
        }}
        title="Eliminar Club"
        message={`¿Estás seguro que quieres eliminar "${deleteModal.club?.nombre}"?`}
        warningText="Esta acción no se puede deshacer. Los deportistas asociados a este club quedarán sin club asignado."
        confirmLabel="Sí, eliminar"
        variant="danger"
        isPending={deleteMutation.isPending}
      />

      <ConfirmModal
        show={statusModal.show}
        onClose={() => setStatusModal({ show: false, club: null })}
        onConfirm={() => {
          if (statusModal.club) toggleActivoMutation.mutate({ id: statusModal.club.id, activo: statusModal.club.activo });
        }}
        title={statusModal.club?.activo ? 'Desactivar Club' : 'Activar Club'}
        message={statusModal.club?.activo
          ? `¿Estás seguro que quieres desactivar "${statusModal.club?.nombre}"?`
          : `¿Estás seguro que quieres activar "${statusModal.club?.nombre}"?`
        }
        warningText={statusModal.club?.activo
          ? 'El club no estará disponible para asignar a nuevos deportistas.'
          : 'El club volverá a estar disponible para asignar deportistas.'
        }
        confirmLabel={statusModal.club?.activo ? 'Sí, desactivar' : 'Sí, activar'}
        variant="danger"
        isPending={toggleActivoMutation.isPending}
      />
    </div>
  );
}
