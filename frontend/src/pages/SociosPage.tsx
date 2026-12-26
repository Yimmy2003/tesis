import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { socioService, clubService } from '../services/api';
import { useToast } from '../hooks/useToast';
import { ConfirmModal } from '../components/ui/ConfirmModal';
import type { Socio, Club } from '../types';

export function SociosPage() {
  const [searchTerm, setSearchTerm] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [filtroEstado, setFiltroEstado] = useState<string>('todos');
  const [filtroClub, setFiltroClub] = useState<string>('');
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { addToast } = useToast();

  const [deleteModal, setDeleteModal] = useState<{
    show: boolean;
    socio: Socio | null;
  }>({ show: false, socio: null });

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSearchQuery(searchTerm.trim());
  };

  const { data: clubes = [] } = useQuery({
    queryKey: ['clubs'],
    queryFn: () => clubService.getAll().then((r) => r.data),
  });

  const { data: socios, isLoading } = useQuery({
    queryKey: ['socios', filtroEstado, filtroClub, searchQuery],
    queryFn: () => {
      const params: Record<string, string> = {};
      if (filtroEstado === 'activos') params.activo = 'true';
      else if (filtroEstado === 'inactivos') params.activo = 'false';
      if (filtroClub) params.club_id = filtroClub;
      if (searchQuery) params.buscar = searchQuery;
      return socioService.getAll(params).then((r) => r.data);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => socioService.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['socios'] });
      setDeleteModal({ show: false, socio: null });
      addToast('Socio eliminado correctamente', 'success');
    },
    onError: () => addToast('Error al eliminar el socio', 'error'),
  });

  if (isLoading) return <div className="text-center py-8 text-slate-500">Cargando...</div>;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h1 className="text-xl sm:text-2xl font-bold text-slate-800">Socios</h1>
        <Link
          to="/socios/nuevo"
          className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-blue-700 transition-colors shrink-0"
        >
          + Nuevo Socio
        </Link>
      </div>

      <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-3 w-full">
        <div className="flex-1 flex gap-2">
          <input
            type="text"
            placeholder="Buscar por nombre o documento..."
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
          value={filtroClub}
          onChange={(e) => setFiltroClub(e.target.value)}
          className="p-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">Todos los clubes</option>
          {clubes.map((club: Club) => (
            <option key={club.id} value={String(club.id)}>{club.nombre}</option>
          ))}
        </select>
        <select
          value={filtroEstado}
          onChange={(e) => setFiltroEstado(e.target.value)}
          className="p-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="todos">Todos</option>
          <option value="activos">Activos</option>
          <option value="inactivos">Inactivos</option>
        </select>
      </div>

      <div className="bg-white rounded-lg shadow-sm border border-slate-200 overflow-x-auto">
        <table className="w-full text-left min-w-[700px] hidden sm:table">
          <thead className="bg-slate-50">
            <tr>
              <th className="p-3 text-sm font-medium text-slate-600">Nombre</th>
              <th className="p-3 text-sm font-medium text-slate-600">Documento</th>
              <th className="p-3 text-sm font-medium text-slate-600">Edad</th>
              <th className="p-3 text-sm font-medium text-slate-600">Teléfono</th>
              <th className="p-3 text-sm font-medium text-slate-600">Estado</th>
              <th className="p-3 text-sm font-medium text-slate-600">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {socios?.map((s: Socio) => (
              <tr key={s.id} className={`border-t border-slate-100 hover:bg-slate-50 ${s.estado !== 'ACTIVO' ? 'opacity-60' : ''}`}>
                <td className="p-3">
                  <div className="font-medium text-slate-800">{s.nombre} {s.apellido}</div>
                  {s.email && <div className="text-xs text-slate-500">{s.email}</div>}
                </td>
                <td className="p-3 text-sm text-slate-600">{s.numero_documento}</td>
                <td className="p-3 text-sm text-slate-600">{s.edad} años</td>
                <td className="p-3 text-sm text-slate-600">{s.telefono || '—'}</td>
                <td className="p-3">
                  {s.estado === 'ACTIVO' ? (
                    <span className="px-2 py-1 bg-green-100 text-green-700 rounded text-sm font-medium">Activo</span>
                  ) : (
                    <span className="px-2 py-1 bg-red-100 text-red-700 rounded text-sm font-medium">{s.estado}</span>
                  )}
                </td>
                <td className="p-3">
                  <div className="flex flex-col sm:flex-row gap-1 sm:gap-3">
                    <button
                      onClick={() => navigate(`/socios/${s.id}`)}
                      className="text-slate-600 text-sm hover:underline text-left"
                    >
                      Ver
                    </button>
                    <button
                      onClick={() => navigate(`/socios/${s.id}/editar`)}
                      className="text-blue-600 text-sm hover:underline text-left"
                    >
                      Editar
                    </button>
                    <button
                      onClick={() => setDeleteModal({ show: true, socio: s })}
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
          {socios?.map((s: Socio) => (
            <div key={s.id} className={`p-4 space-y-2 ${s.estado !== 'ACTIVO' ? 'opacity-60' : ''}`}>
              <div className="flex items-start justify-between">
                <div>
                  <div className="font-medium text-slate-800">{s.nombre} {s.apellido}</div>
                  <div className="text-xs text-slate-500">Doc: {s.numero_documento}</div>
                </div>
                <span className="px-2 py-1 bg-slate-100 rounded text-xs text-slate-700">
                  {s.edad} años
                </span>
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                {s.estado === 'ACTIVO' ? (
                  <span className="px-2 py-0.5 bg-green-100 text-green-700 rounded text-xs font-medium">Activo</span>
                ) : (
                  <span className="px-2 py-0.5 bg-red-100 text-red-700 rounded text-xs font-medium">{s.estado}</span>
                )}
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                <button onClick={() => navigate(`/socios/${s.id}`)} className="text-slate-600 text-sm hover:underline">Ver</button>
                <button onClick={() => navigate(`/socios/${s.id}/editar`)} className="text-blue-600 text-sm hover:underline">Editar</button>
                <button onClick={() => setDeleteModal({ show: true, socio: s })} className="text-red-600 text-sm hover:underline">Eliminar</button>
              </div>
            </div>
          ))}
        </div>

        {(!socios || socios.length === 0) && (
          <div className="p-8 text-center text-slate-500">
            No hay socios registrados
          </div>
        )}
      </div>

      <ConfirmModal
        show={deleteModal.show}
        onClose={() => setDeleteModal({ show: false, socio: null })}
        onConfirm={() => {
          if (deleteModal.socio) deleteMutation.mutate(deleteModal.socio.id);
        }}
        title="Eliminar Socio"
        message={`¿Estás seguro que quieres eliminar a "${deleteModal.socio?.nombre} {deleteModal.socio?.apellido}"?`}
        warningText="Esta acción no se puede deshacer."
        confirmLabel="Sí, eliminar"
        variant="danger"
        isPending={deleteMutation.isPending}
      />
    </div>
  );
}
