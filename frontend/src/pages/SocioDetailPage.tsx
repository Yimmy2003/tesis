import { useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { socioService, deportivoService } from '../services/api';
import { useToast } from '../hooks/useToast';
import { SearchableSelect } from '../components/ui/SearchableSelect';
import { Modal } from '../components/ui/Modal';

interface ConflictoReasignacion {
  deportista: { id: number; nombre: string; apellido: string };
  socio_actual: { id: number; nombre: string; apellido: string };
  socio_destino: { id: number; nombre: string; apellido: string };
}

export function SocioDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { addToast } = useToast();
  const [showVincularModal, setShowVincularModal] = useState(false);
  const [deportistaSeleccionado, setDeportistaSeleccionado] = useState<number | null>(null);
  const [conflicto, setConflicto] = useState<ConflictoReasignacion | null>(null);

  const { data: socio, isLoading } = useQuery({
    queryKey: ['socio', id],
    queryFn: () => socioService.getById(Number(id)).then((r) => r.data),
  });

  const { data: deportistasData } = useQuery({
    queryKey: ['deportistas-all'],
    queryFn: () => deportivoService.getAll({ activo: 'true' }).then((r) => r.data),
    enabled: showVincularModal,
  });

  const vincularMutation = useMutation({
    mutationFn: ({ deportistaId, confirmar }: { deportistaId: number; confirmar?: boolean }) =>
      socioService.vincularDeportista(Number(id), deportistaId, confirmar),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['socio', id] });
      setShowVincularModal(false);
      setDeportistaSeleccionado(null);
      setConflicto(null);
      addToast('Deportista vinculado exitosamente', 'success');
    },
    onError: (error: { response?: { status?: number; data?: ConflictoReasignacion } }) => {
      if (error.response?.status === 409 && error.response?.data) {
        setConflicto(error.response.data);
        return;
      }
      const msg = error.response?.data
        ? Object.values(error.response.data as unknown as Record<string, string[]>).flat().join(', ')
        : 'Error al vincular deportista';
      addToast(msg, 'error');
    },
  });

  const desactivarMutation = useMutation({
    mutationFn: () => socioService.desactivar(Number(id), 'Desactivado por administrador'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['socio', id] });
      addToast('Socio desactivado', 'success');
    },
    onError: () => addToast('Error al desactivar socio', 'error'),
  });

  const handleVincular = () => {
    if (deportistaSeleccionado) {
      vincularMutation.mutate({ deportistaId: deportistaSeleccionado });
    }
  };

  const handleConfirmarReasignacion = () => {
    if (conflicto) {
      vincularMutation.mutate({
        deportistaId: conflicto.deportista.id,
        confirmar: true,
      });
    }
  };

  const cerrarConflictModal = () => {
    setConflicto(null);
  };

  if (isLoading) return <div className="text-center py-8 text-slate-500">Cargando...</div>;
  if (!socio) return <div className="text-center py-8 text-slate-500">Socio no encontrado</div>;

  const deportistasArray = Array.isArray(deportistasData) ? deportistasData : [];
  const idsVinculados = new Set(socio.deportistas_asociados.map((d) => d.id));
  const deportistasDisponibles = deportistasArray
    .filter((d) => !idsVinculados.has(d.id))
    .map((d) => ({
      id: d.id,
      label: `${d.nombre} ${d.apellido}`,
    }));

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h1 className="text-xl sm:text-2xl font-bold text-slate-800">
          {socio.nombre} {socio.apellido}
        </h1>
        <div className="flex gap-2">
          <Link
            to={`/socios/${id}/editar`}
            className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-blue-700 transition-colors"
          >
            Editar
          </Link>
          {socio.estado === 'ACTIVO' && (
            <button
              onClick={() => desactivarMutation.mutate()}
              className="bg-red-100 text-red-700 px-4 py-2 rounded-lg text-sm hover:bg-red-200 transition-colors"
            >
              Desactivar
            </button>
          )}
        </div>
      </div>

      <div className="bg-white rounded-lg shadow-sm border border-slate-200 p-6">
        <h2 className="text-lg font-semibold text-slate-800 mb-4">Información Personal</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-sm text-slate-500">Documento</label>
            <p className="text-slate-800">{socio.numero_documento}</p>
          </div>
          <div>
            <label className="text-sm text-slate-500">Edad</label>
            <p className="text-slate-800">{socio.edad} años</p>
          </div>
          <div>
            <label className="text-sm text-slate-500">Email</label>
            <p className="text-slate-800">{socio.email || '—'}</p>
          </div>
          <div>
            <label className="text-sm text-slate-500">Teléfono</label>
            <p className="text-slate-800">{socio.telefono || '—'}</p>
          </div>
          <div className="sm:col-span-2">
            <label className="text-sm text-slate-500">Dirección</label>
            <p className="text-slate-800">{socio.direccion || '—'}</p>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow-sm border border-slate-200 p-6">
        <h2 className="text-lg font-semibold text-slate-800 mb-4">Estado</h2>
        <div className="flex items-center gap-3">
          {socio.estado === 'ACTIVO' ? (
            <span className="px-3 py-1 bg-green-100 text-green-700 rounded text-sm font-medium">Activo</span>
          ) : (
            <span className="px-3 py-1 bg-red-100 text-red-700 rounded text-sm font-medium">{socio.estado}</span>
          )}
          <span className="text-sm text-slate-500">
            Registrado el {new Date(socio.fecha_registro).toLocaleDateString()}
          </span>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow-sm border border-slate-200 p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-slate-800">
            Deportistas Asociados ({socio.deportistas_asociados.length})
          </h2>
          <div className="flex gap-3">
            <button
              onClick={() => setShowVincularModal(true)}
              className="text-sm text-green-600 hover:text-green-800 font-medium"
            >
              + Vincular existente
            </button>
            <Link
              to={`/deportistas/nuevo?socio_id=${id}`}
              className="text-sm text-blue-600 hover:text-blue-800 font-medium"
            >
              + Crear nuevo
            </Link>
          </div>
        </div>
        {socio.deportistas_asociados.length > 0 ? (
          <div className="space-y-2">
            {socio.deportistas_asociados.map((d) => (
              <div key={d.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                <div>
                  <span className="font-medium text-slate-800">{d.nombre} {d.apellido}</span>
                  <span className="ml-2 text-xs text-slate-500">({d.tipo_responsabilidad})</span>
                  {d.es_principal && (
                    <span className="ml-2 px-2 py-0.5 bg-blue-100 text-blue-700 rounded text-xs">Principal</span>
                  )}
                </div>
                <Link to={`/deportistas/${d.id}`} className="text-blue-600 text-sm hover:underline">
                  Ver
                </Link>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-4">
            <p className="text-slate-500 mb-3">No tiene deportistas asociados</p>
            <Link
              to={`/deportistas/nuevo?socio_id=${id}`}
              className="text-sm text-blue-600 hover:text-blue-800 font-medium"
            >
              + Asociar primer deportista
            </Link>
          </div>
        )}
      </div>

      <div className="bg-white rounded-lg shadow-sm border border-slate-200 p-6">
        <h2 className="text-lg font-semibold text-slate-800 mb-4">Clubes</h2>
        {socio.clubes.length > 0 ? (
          <div className="space-y-2">
            {socio.clubes.map((c) => (
              <div key={c.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                <span className="font-medium text-slate-800">{c.nombre}</span>
                <span className={`px-2 py-0.5 rounded text-xs font-medium ${
                  c.estado === 'ACTIVO' ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-600'
                }`}>
                  {c.estado}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-slate-500">No pertenece a ningún club</p>
        )}
      </div>

      <button
        onClick={() => navigate('/socios')}
        className="text-slate-600 text-sm hover:underline"
      >
        ← Volver a la lista
      </button>

      {showVincularModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-md">
            <div className="p-6">
              <h3 className="text-lg font-semibold text-slate-800 mb-4">
                Vincular deportista existente
              </h3>
              <p className="text-sm text-slate-500 mb-4">
                Busca y selecciona un deportista para asociarlo a este socio.
              </p>
              <SearchableSelect
                options={deportistasDisponibles}
                value={deportistaSeleccionado}
                onChange={setDeportistaSeleccionado}
                placeholder="Buscar deportista por nombre..."
                nullLabel="Seleccionar deportista..."
              />
            </div>
            <div className="flex justify-end gap-3 p-6 border-t border-slate-200">
              <button
                onClick={() => {
                  setShowVincularModal(false);
                  setDeportistaSeleccionado(null);
                }}
                className="px-4 py-2 text-sm text-slate-600 hover:text-slate-800"
              >
                Cancelar
              </button>
              <button
                onClick={handleVincular}
                disabled={!deportistaSeleccionado || vincularMutation.isPending}
                className="px-4 py-2 bg-green-600 text-white rounded-lg text-sm hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {vincularMutation.isPending ? 'Vinculando...' : 'Vincular'}
              </button>
            </div>
          </div>
        </div>
      )}

      <Modal show={!!conflicto} onClose={cerrarConflictModal} title="Confirmar reasignación" size="sm">
        {conflicto && (
          <>
            <p className="text-slate-600 mb-4">
              El deportista <strong>{conflicto.deportista.nombre} {conflicto.deportista.apellido}</strong>{' '}
              ya está vinculado al socio{' '}
              <strong>{conflicto.socio_actual.nombre} {conflicto.socio_actual.apellido}</strong>.
            </p>
            <p className="text-slate-600 mb-6">
              ¿Deseas reasignarlo a <strong>{conflicto.socio_destino.nombre} {conflicto.socio_destino.apellido}</strong>?
            </p>
            <div className="flex gap-3">
              <button
                onClick={cerrarConflictModal}
                className="flex-1 py-2.5 bg-slate-200 text-slate-700 rounded-lg hover:bg-slate-300 transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={handleConfirmarReasignacion}
                disabled={vincularMutation.isPending}
                className="flex-1 py-2.5 bg-amber-600 text-white rounded-lg hover:bg-amber-700 disabled:opacity-50 transition-colors"
              >
                {vincularMutation.isPending ? 'Reasignando...' : 'Sí, reasignar'}
              </button>
            </div>
          </>
        )}
      </Modal>
    </div>
  );
}
