import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { deportivoService } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';

const categorias = ['6', '7', '8', '9', '10', '11', '12', '13-14', '15-17', '18-24', '25+', 'novato'];

export function DeportistasPage() {
  const [categoria, setCategoria] = useState<string>('');
  const [filtroActivo, setFiltroActivo] = useState<string>('todos');
  const [search, setSearch] = useState('');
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

  const { data: response, isLoading } = useQuery({
    queryKey: ['deportistas', categoria, filtroActivo],
    queryFn: () => {
      const params: Record<string, string> = {};
      if (categoria === 'novato') params.es_novato = 'true';
      else if (categoria) params.categoria = categoria;
      if (filtroActivo === 'activos') params.activo = 'true';
      else if (filtroActivo === 'inactivos') params.activo = 'false';
      return deportivoService.getAll(params).then((r) => r.data);
    },
  });

  const deportistas = (response as any)?.results || (response as any) || [];

  const setNovatoMutation = useMutation({
    mutationFn: ({ id, action }: { id: number; action: 'asignar' | 'quitar' }) =>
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

  const filterDeportistas = deportistas?.filter(
    (d: any) =>
      d.nombre.toLowerCase().includes(search.toLowerCase()) ||
      d.apellido.toLowerCase().includes(search.toLowerCase())
  );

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

      <div className="flex flex-col sm:flex-row gap-3">
        <input
          type="text"
          placeholder="Buscar por nombre..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="flex-1 p-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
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
      </div>

      <div className="bg-white rounded-lg shadow-sm border border-slate-200 overflow-x-auto">
        <table className="w-full text-left min-w-[650px]">
          <thead className="bg-slate-50">
            <tr>
              <th className="p-3 text-sm font-medium text-slate-600">Nombre</th>
              <th className="p-3 text-sm font-medium text-slate-600">Categoría</th>
              <th className="p-3 text-sm font-medium text-slate-600">Estado</th>
              <th className="p-3 text-sm font-medium text-slate-600">Novato</th>
              <th className="p-3 text-sm font-medium text-slate-600">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {filterDeportistas?.map((d: any) => (
              <tr key={d.id} className={`border-t border-slate-100 hover:bg-slate-50 ${!d.activo ? 'opacity-60' : ''}`}>
                <td className="p-3">
                  <div className="font-medium text-slate-800">{d.nombre} {d.apellido}</div>
                  <div className="text-xs text-slate-500">
                    Inicio: {new Date(d.fecha_inicio_entrenamiento).toLocaleDateString()}
                  </div>
                </td>
                <td className="p-3">
                  <span className="px-2 py-1 bg-slate-100 rounded text-sm text-slate-700">
                    {d.categoria}
                  </span>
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
                    <span className="text-green-600 text-sm font-medium">✓ Novato</span>
                  ) : (
                    <button
                      onClick={() => setConfirmModal({
                        show: true,
                        nombre: `${d.nombre} ${d.apellido}`,
                        id: d.id,
                        textoConfirmacion: ''
                      })}
                      className="text-blue-600 text-sm hover:underline"
                    >
                      Hacer novato
                    </button>
                  )}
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
        {(!filterDeportistas || filterDeportistas.length === 0) && (
          <div className="p-8 text-center text-slate-500">
            No hay deportistas registrados
          </div>
        )}
      </div>

      {confirmModal.show && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md">
            <h2 className="text-xl font-bold text-red-700 mb-4">⚠️ Advertencia</h2>
            <p className="text-slate-800 mb-2">
              Estás a punto de marcar a <strong>{confirmModal.nombre}</strong> como novato.
            </p>
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg mb-4">
              <p className="text-sm text-red-700 font-medium">
                Esta acción es <strong>permanente e irreversible</strong>.
              </p>
              <p className="text-sm text-red-600 mt-1">
                Una vez que un deportista es designado novato, no podrá revertirse.
              </p>
            </div>
            <p className="text-slate-600 mb-2 text-sm">
              Escribe <strong>"confirmar"</strong> para continuar:
            </p>
            <input
              type="text"
              value={confirmModal.textoConfirmacion}
              onChange={(e) => setConfirmModal({ ...confirmModal, textoConfirmacion: e.target.value })}
              placeholder="Escribe confirmar"
              className="w-full p-2 border rounded mb-4"
            />
            <div className="flex gap-2">
              <button
                onClick={() => setConfirmModal({ show: false, nombre: '', id: 0, textoConfirmacion: '' })}
                className="flex-1 py-2 bg-slate-200 text-slate-700 rounded hover:bg-slate-300"
              >
                Cancelar
              </button>
              <button
                onClick={() => {
                  if (confirmModal.textoConfirmacion.toLowerCase() === 'confirmar') {
                    setNovatoMutation.mutate({ id: confirmModal.id, action: 'asignar' });
                    setConfirmModal({ show: false, nombre: '', id: 0, textoConfirmacion: '' });
                  }
                }}
                disabled={confirmModal.textoConfirmacion.toLowerCase() !== 'confirmar'}
                className="flex-1 py-2 bg-red-600 text-white rounded hover:bg-red-700 disabled:opacity-50"
              >
                {setNovatoMutation.isPending ? 'Procesando...' : 'Sí, hacer novato'}
              </button>
            </div>
          </div>
        </div>
      )}

      {statusModal.show && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md">
            <h2 className="text-xl font-bold mb-4 text-slate-800">
              {statusModal.activo ? 'Desactivar Deportista' : 'Reactivar Deportista'}
            </h2>
            <p className="text-slate-600 mb-2">
              {statusModal.activo ? (
                <>¿Estás seguro que quieres desactivar a <strong>{statusModal.nombre}</strong>?</>
              ) : (
                <>¿Estás seguro que quieres reactivar a <strong>{statusModal.nombre}</strong>?</>
              )}
            </p>
            <p className="text-sm text-slate-500 mb-4">
              {statusModal.activo
                ? 'Los deportistas inactivos no se muestran en la lista por defecto.'
                : 'El deportista volverá a aparecer en la lista general.'}
            </p>
            <p className="text-slate-600 mb-2 text-sm">
              Escribe <strong>"confirmar"</strong> para continuar:
            </p>
            <input
              type="text"
              value={statusModal.textoConfirmacion}
              onChange={(e) => setStatusModal({ ...statusModal, textoConfirmacion: e.target.value })}
              placeholder="Escribe confirmar"
              className="w-full p-2 border rounded mb-4"
            />
            <div className="flex gap-2">
              <button
                onClick={() => setStatusModal({ show: false, nombre: '', id: 0, activo: true, textoConfirmacion: '' })}
                className="flex-1 py-2 bg-slate-200 text-slate-700 rounded hover:bg-slate-300"
              >
                Cancelar
              </button>
              <button
                onClick={() => {
                  if (statusModal.textoConfirmacion.toLowerCase() === 'confirmar') {
                    toggleActivoMutation.mutate(statusModal.id);
                  }
                }}
                disabled={toggleActivoMutation.isPending || statusModal.textoConfirmacion.toLowerCase() !== 'confirmar'}
                className={`flex-1 py-2 text-white rounded disabled:opacity-50 ${
                  statusModal.activo ? 'bg-red-600 hover:bg-red-700' : 'bg-green-600 hover:bg-green-700'
                }`}
              >
                {toggleActivoMutation.isPending ? 'Procesando...' : statusModal.activo ? 'Sí, desactivar' : 'Sí, reactivar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
