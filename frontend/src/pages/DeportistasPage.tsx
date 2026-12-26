import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { deportivoService, clubService } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { ConfirmModal } from '../components/ui/ConfirmModal';
import type { Deportista } from '../types';

const categorias = ['6', '7', '8', '9', '10', '11', '12', '13-14', '15-17', '18-24', '25+', 'novato'];

export function DeportistasPage() {
  const [categoria, setCategoria] = useState<string>('');
  const [filtroActivo, setFiltroActivo] = useState<string>('todos');
  const [filtroClub, setFiltroClub] = useState<string>('');
  const [searchTerm, setSearchTerm] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const isAdmin = user?.rol === 'admin';
  const { addToast } = useToast();

  const [confirmModal, setConfirmModal] = useState<{
    show: boolean;
    nombre: string;
    id: number;
    textoConfirmacion: string;
  }>({ show: false, nombre: '', id: 0, textoConfirmacion: '' });

  const [statusModal, setStatusModal] = useState<{
    show: boolean;
    nombre: string;
    id: number;
    activo: boolean;
    textoConfirmacion: string;
  }>({ show: false, nombre: '', id: 0, activo: true, textoConfirmacion: '' });

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSearchQuery(searchTerm.trim());
  };

  const { data: response, isLoading } = useQuery({
    queryKey: ['deportistas', categoria, filtroActivo, filtroClub, searchQuery],
    queryFn: () => {
      const params: Record<string, string> = {};
      if (categoria === 'novato') params.es_novato = 'true';
      else if (categoria) params.categoria = categoria;
      if (filtroActivo === 'activos') params.activo = 'true';
      else if (filtroActivo === 'inactivos') params.activo = 'false';
      if (filtroClub) params.club = filtroClub;
      if (searchQuery) params.buscar = searchQuery;
      return deportivoService.getAll(params).then((r) => r.data);
    },
  });

  const { data: clubes = [] } = useQuery({
    queryKey: ['clubes', 'activos'],
    queryFn: () => clubService.getActivos().then((r) => r.data),
  });

  const deportistas: Deportista[] = Array.isArray(response) ? response : (response?.results ?? []);

  const setNovatoMutation = useMutation({
    mutationFn: ({ id, action }: { id: number; action: 'asignar' | 'quitar' | 'promover' }) =>
      deportivoService.setNovato(id, action),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['deportistas'] });
      addToast('Estado novato actualizado correctamente', 'success');
    },
  });

  const toggleActivoMutation = useMutation({
    mutationFn: (id: number) => deportivoService.toggleActivo(id),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['deportistas'] });
      const nuevoEstado = res.data.activo;
      addToast(
        nuevoEstado ? 'Deportista reactivado correctamente' : 'Deportista desactivado correctamente',
        'success'
      );
      setStatusModal({ show: false, nombre: '', id: 0, activo: true, textoConfirmacion: '' });
    },
    onError: () => {
      addToast('Error al cambiar estado del deportista', 'error');
    },
  });

  const filterDeportistas = deportistas;

  if (isLoading) return <div className="text-center py-8 text-slate-500">Cargando...</div>;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h1 className="text-xl sm:text-2xl font-bold text-slate-800">Deportistas</h1>
        {isAdmin && (
          <Link
            to="/deportistas/nuevo"
            className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-blue-700 transition-colors shrink-0"
          >
            + Nuevo Deportista
          </Link>
        )}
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
        <select
          value={categoria}
          onChange={(e) => setCategoria(e.target.value)}
          className="p-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">Todas las categorías</option>
          {categorias.map((cat) => (
            <option key={cat} value={cat}>
              {cat === 'novato' ? 'Novatos' : `Categoría ${cat}`}
            </option>
          ))}
        </select>
        <select
          value={filtroClub}
          onChange={(e) => setFiltroClub(e.target.value)}
          className="p-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">Todos los clubes</option>
          {clubes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nombre}
            </option>
          ))}
        </select>
      </div>

      <div className="bg-white rounded-lg shadow-sm border border-slate-200 overflow-x-auto">
        <table className="w-full text-left min-w-[650px] hidden sm:table">
          <thead className="bg-slate-50">
            <tr>
              <th className="p-3 text-sm font-medium text-slate-600">Nombre</th>
              <th className="p-3 text-sm font-medium text-slate-600">Club</th>
              <th className="p-3 text-sm font-medium text-slate-600">Categoría</th>
              <th className="p-3 text-sm font-medium text-slate-600">Última Asistencia</th>
              <th className="p-3 text-sm font-medium text-slate-600">Estado</th>
              <th className="p-3 text-sm font-medium text-slate-600">Novato</th>
              <th className="p-3 text-sm font-medium text-slate-600">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {filterDeportistas?.map((d: Deportista) => (
              <tr key={d.id} className={`border-t border-slate-100 hover:bg-slate-50 ${!d.activo ? 'opacity-60' : ''}`}>
                <td className="p-3">
                  <div className="font-medium text-slate-800">{d.nombre} {d.apellido}</div>
                  <div className="text-xs text-slate-500">
                    Inicio: {new Date(d.fecha_inicio_entrenamiento).toLocaleDateString()}
                  </div>
                </td>
                <td className="p-3">
                  {d.club_info ? (
                    <div className="flex items-center gap-2">
                      {d.club_info.logo_url && (
                        <img src={d.club_info.logo_url} alt="" className="w-6 h-6 rounded object-cover" />
                      )}
                      <span className="px-2 py-1 bg-blue-50 rounded text-sm text-blue-700">
                        {d.club_info.nombre}
                      </span>
                      {d.club_info.es_liga_cantonal && (
                        <span className="px-1.5 py-0.5 bg-purple-100 text-purple-700 rounded text-xs font-medium">
                          LC
                        </span>
                      )}
                    </div>
                  ) : (
                    <span className="text-slate-400 text-sm">—</span>
                  )}
                </td>
                <td className="p-3">
                  <span className="px-2 py-1 bg-slate-100 rounded text-sm text-slate-700">
                    {d.categoria}
                  </span>
                </td>
                <td className="p-3">
                  {d.ultima_asistencia ? (
                    <div className="flex items-center gap-2">
                      <span className={`w-2.5 h-2.5 rounded-full ${d.ultima_asistencia.presente ? 'bg-green-500' : 'bg-red-400'}`} />
                      <div>
                        <div className="text-sm text-slate-700">
                          {new Date(d.ultima_asistencia.fecha + 'T12:00:00').toLocaleDateString('es-MX', { day: '2-digit', month: 'short' })}
                        </div>
                        <div className="text-xs text-slate-400">
                          {d.ultima_asistencia.presente ? 'Presente' : 'Ausente'}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <span className="text-slate-400 text-sm">Sin registros</span>
                  )}
                </td>
                <td className="p-3">
                  {d.activo ? (
                    <span className="px-2 py-1 bg-green-100 text-green-700 rounded text-sm font-medium">Activo</span>
                  ) : (
                    <span className="px-2 py-1 bg-red-100 text-red-700 rounded text-sm font-medium">Inactivo</span>
                  )}
                </td>
                <td className="p-3">
                  {d.es_novato ? (
                    d.requiere_revision_novato ? (
                      <div className="flex items-center gap-1">
                        <span className="text-orange-600 text-sm font-medium">⚠ Novato vencido</span>
                        {isAdmin && (
                          <button
                            onClick={() => setConfirmModal({
                              show: true,
                              nombre: `${d.nombre} ${d.apellido}`,
                              id: d.id,
                              textoConfirmacion: ''
                            })}
                            className="text-blue-600 text-xs hover:underline"
                          >
                            Promover
                          </button>
                        )}
                      </div>
                    ) : (
                      <span className="text-green-600 text-sm font-medium">✓ Novato</span>
                    )
                  ) : null}
                </td>
                <td className="p-3">
                  <div className="flex flex-col sm:flex-row gap-1 sm:gap-3">
                    <button
                      onClick={() => navigate(`/deportistas/${d.id}`)}
                      className="text-blue-600 text-sm hover:underline text-left"
                    >
                      Ver más
                    </button>
                    {isAdmin && (
                      <button
                        onClick={() => setStatusModal({
                          show: true,
                          nombre: `${d.nombre} ${d.apellido}`,
                          id: d.id,
                          activo: d.activo,
                          textoConfirmacion: ''
                        })}
                        className={`text-sm hover:underline text-left ${d.activo ? 'text-red-600' : 'text-green-600'}`}
                      >
                        {d.activo ? 'Desactivar' : 'Reactivar'}
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="sm:hidden divide-y divide-slate-100">
          {filterDeportistas?.map((d: Deportista) => (
            <div key={d.id} className={`p-4 space-y-2 ${!d.activo ? 'opacity-60' : ''}`}>
              <div className="flex items-start justify-between">
                <div>
                  <div className="font-medium text-slate-800">{d.nombre} {d.apellido}</div>
                  <div className="text-xs text-slate-500">
                    Inicio: {new Date(d.fecha_inicio_entrenamiento).toLocaleDateString()}
                  </div>
                </div>
                <span className="px-2 py-1 bg-slate-100 rounded text-xs text-slate-700">
                  {d.categoria}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {d.club_info && (
                  <span className="px-2 py-0.5 bg-blue-50 text-blue-700 rounded text-xs font-medium flex items-center gap-1">
                    {d.club_info.logo_url && (
                      <img src={d.club_info.logo_url} alt="" className="w-3.5 h-3.5 rounded object-cover" />
                    )}
                    {d.club_info.nombre}
                  </span>
                )}
                {d.ultima_asistencia && (
                  <span className={`px-2 py-0.5 rounded text-xs font-medium flex items-center gap-1 ${
                    d.ultima_asistencia.presente ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-600'
                  }`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${d.ultima_asistencia.presente ? 'bg-green-500' : 'bg-red-400'}`} />
                    {new Date(d.ultima_asistencia.fecha + 'T12:00:00').toLocaleDateString('es-MX', { day: '2-digit', month: 'short' })}
                  </span>
                )}
                {d.activo ? (
                  <span className="px-2 py-0.5 bg-green-100 text-green-700 rounded text-xs font-medium">Activo</span>
                ) : (
                  <span className="px-2 py-0.5 bg-red-100 text-red-700 rounded text-xs font-medium">Inactivo</span>
                )}
                {d.es_novato && d.requiere_revision_novato && (
                  <span className="text-orange-600 text-xs font-medium">⚠ Novato vencido</span>
                )}
                {d.es_novato && !d.requiere_revision_novato && (
                  <span className="text-green-600 text-xs font-medium">✓ Novato</span>
                )}
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  onClick={() => navigate(`/deportistas/${d.id}`)}
                  className="text-blue-600 text-sm hover:underline"
                >
                  Ver más
                </button>
                {d.es_novato && d.requiere_revision_novato && isAdmin && (
                  <button
                    onClick={() => setConfirmModal({
                      show: true,
                      nombre: `${d.nombre} ${d.apellido}`,
                      id: d.id,
                      textoConfirmacion: ''
                    })}
                    className="text-blue-600 text-sm hover:underline"
                  >
                    Promover
                  </button>
                )}
                {isAdmin && (
                  <button
                    onClick={() => setStatusModal({
                      show: true,
                      nombre: `${d.nombre} ${d.apellido}`,
                      id: d.id,
                      activo: d.activo,
                      textoConfirmacion: ''
                    })}
                    className={`text-sm hover:underline ${d.activo ? 'text-red-600' : 'text-green-600'}`}
                  >
                    {d.activo ? 'Desactivar' : 'Reactivar'}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        {(!filterDeportistas || filterDeportistas.length === 0) && (
          <div className="p-8 text-center text-slate-500">
            No hay deportistas registrados
          </div>
        )}
      </div>

      <ConfirmModal
        show={confirmModal.show}
        onClose={() => setConfirmModal({ show: false, nombre: '', id: 0, textoConfirmacion: '' })}
        onConfirm={() => {
          setNovatoMutation.mutate({ id: confirmModal.id, action: 'promover' });
          setConfirmModal({ show: false, nombre: '', id: 0, textoConfirmacion: '' });
        }}
        title="⚠️ Advertencia"
        message={`¿Estás seguro que quieres promover a ${confirmModal.nombre} a nadador?`}
        warningText="Esta acción finaliza su período de novato. El deportista pasará a ser nadador activo."
        confirmLabel="Sí, promover a nadador"
        variant="danger"
        isPending={setNovatoMutation.isPending}
      />

      <ConfirmModal
        show={statusModal.show}
        onClose={() => setStatusModal({ show: false, nombre: '', id: 0, activo: true, textoConfirmacion: '' })}
        onConfirm={() => toggleActivoMutation.mutate(statusModal.id)}
        title={statusModal.activo ? 'Desactivar Deportista' : 'Reactivar Deportista'}
        message={statusModal.activo
          ? `¿Estás seguro que quieres desactivar a ${statusModal.nombre}?`
          : `¿Estás seguro que quieres reactivar a ${statusModal.nombre}?`
        }
        warningText={statusModal.activo
          ? 'Los deportistas inactivos no se muestran en la lista por defecto.'
          : 'El deportista volverá a aparecer en la lista general.'
        }
        confirmLabel={statusModal.activo ? 'Sí, desactivar' : 'Sí, reactivar'}
        variant="danger"
        isPending={toggleActivoMutation.isPending}
      />
    </div>
  );
}
