import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { deportivoService } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';

const estilos = ['libre', 'espalda', 'mariposa', 'pecho'] as const;

export function DeportistaDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const isAdmin = user?.rol === 'admin';
  const { addToast } = useToast();
  const [showNovatoConfirm, setShowNovatoConfirm] = useState(false);
  const [novatoConfirmText, setNovatoConfirmText] = useState('');
  const [showStatusConfirm, setShowStatusConfirm] = useState(false);
  const [statusConfirmText, setStatusConfirmText] = useState('');

  const { data: deportista } = useQuery({
    queryKey: ['deportista', id],
    queryFn: () => Number(id) ? deportivoService.getById(Number(id)).then((r) => r.data) : Promise.resolve(null),
  });

  const { data: tiempos } = useQuery({
    queryKey: ['tiempos', id],
    queryFn: () => Number(id) ? deportivoService.getTiempos(Number(id)).then((r) => r.data) : Promise.resolve([]),
  });

  const setNovatoMutation = useMutation({
    mutationFn: () =>
      deportivoService.setNovato(Number(id), 'asignar'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['deportista'] });
      queryClient.invalidateQueries({ queryKey: ['deportistas'] });
      setShowNovatoConfirm(false);
      setNovatoConfirmText('');
      addToast('Deportista marcado como novato', 'success');
    },
  });

  const toggleActivoMutation = useMutation({
    mutationFn: () => deportivoService.toggleActivo(Number(id)),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['deportista'] });
      queryClient.invalidateQueries({ queryKey: ['deportistas'] });
      setShowStatusConfirm(false);
      setStatusConfirmText('');
      const nuevoEstado = res.data.activo;
      addToast(
        nuevoEstado ? 'Deportista reactivado' : 'Deportista desactivado',
        'success'
      );
    },
    onError: () => addToast('Error al cambiar estado', 'error'),
  });

  if (!deportista) return <div className="text-center py-8 text-slate-500">Cargando...</div>;

  const latestTiempos = {
    libre: tiempos?.find((t: any) => t.estilo === 'libre'),
    espalda: tiempos?.find((t: any) => t.estilo === 'espalda'),
    mariposa: tiempos?.find((t: any) => t.estilo === 'mariposa'),
    pecho: tiempos?.find((t: any) => t.estilo === 'pecho'),
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-800">
            {deportista.nombre} {deportista.apellido}
          </h1>
          <div className="flex flex-wrap gap-2 mt-1">
            <span className={`px-2 py-0.5 rounded text-sm font-medium ${
              deportista.activo
                ? 'bg-green-100 text-green-700'
                : 'bg-red-100 text-red-700'
            }`}>
              {deportista.activo ? 'Activo' : 'Inactivo'}
            </span>
            <span className="text-sm text-slate-500">
              Categoría: <span className="font-semibold">{deportista.categoria}</span>
            </span>
          </div>
        </div>
        <button
          onClick={() => navigate(`/tiempos?deportista=${id}`)}
          className="bg-blue-600 text-white px-4 py-2.5 rounded-lg text-sm hover:bg-blue-700 transition-colors self-start sm:self-auto"
        >
          + Registrar Tiempo
        </button>
      </div>

      <div className="bg-white p-4 rounded-lg shadow-sm border border-slate-200">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div>
            <span className="text-slate-500">Fecha de nacimiento:</span>
            <p className="font-medium">{new Date(deportista.fecha_nacimiento).toLocaleDateString()}</p>
          </div>
          <div>
            <span className="text-slate-500">Inicio entrenamiento:</span>
            <p className="font-medium">{new Date(deportista.fecha_inicio_entrenamiento).toLocaleDateString()}</p>
          </div>
          {deportista.tiempo_en_novato && (
            <div>
              <span className="text-slate-500">Tiempo en novato:</span>
              <p className="font-medium text-green-600">{deportista.tiempo_en_novato}</p>
            </div>
          )}
        </div>

        <div className="mt-4 flex flex-col sm:flex-row gap-2">
          {isAdmin && (
            <button
              onClick={() => setShowStatusConfirm(true)}
              disabled={toggleActivoMutation.isPending}
              className={`px-3 py-1 rounded text-sm transition-colors ${
                deportista.activo
                  ? 'bg-red-100 text-red-700 hover:bg-red-200'
                  : 'bg-green-100 text-green-700 hover:bg-green-200'
              }`}
            >
              {toggleActivoMutation.isPending ? '...' : deportista.activo ? 'Desactivar' : 'Reactivar'}
            </button>
          )}

          {deportista.es_novato ? (
            <div className="p-3 bg-yellow-50 border border-yellow-200 rounded-lg flex-1">
              <p className="text-sm text-yellow-800 font-medium">✓ Este deportista es novato</p>
              <p className="text-xs text-yellow-600 mt-1">Designación permanente e irreversible.</p>
              {deportista.tiempo_en_novato && (
                <p className="text-xs text-yellow-600 mt-1">Tiempo como novato: {deportista.tiempo_en_novato}</p>
              )}
            </div>
          ) : (
            <button
              onClick={() => setShowNovatoConfirm(true)}
              className="px-4 py-2 bg-green-600 text-white rounded-lg text-sm hover:bg-green-700 transition-colors"
            >
              Hacer Novato
            </button>
          )}
        </div>
      </div>

      <div className="bg-white p-4 rounded-lg shadow-sm border border-slate-200">
        <h2 className="font-semibold text-slate-800 mb-3">Mejores Tiempos</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {estilos.map((estilo) => (
            <div key={estilo} className="p-3 bg-slate-50 rounded">
              <div className="text-sm text-slate-600 capitalize">
                {estilo === 'libre' ? 'Crol' : estilo}
              </div>
              <div className="text-lg font-bold text-slate-800">
                {latestTiempos[estilo]
                  ? `${latestTiempos[estilo]?.tiempo_segundos}s`
                  : '—'}
              </div>
            </div>
          ))}
        </div>
      </div>

      {tiempos && tiempos.length > 0 && (
        <div className="bg-white p-4 rounded-lg shadow-sm border border-slate-200">
          <h2 className="font-semibold text-slate-800 mb-3">Historial de Tiempos</h2>
          <div className="space-y-2 max-h-60 overflow-y-auto">
            {tiempos.map((t: any) => (
              <div
                key={t.id}
                className="flex justify-between text-sm p-2 bg-slate-50 rounded"
              >
                <span className="capitalize font-medium">
                  {t.estilo === 'libre' ? 'Crol' : t.estilo}
                </span>
                <span className="font-mono">{t.tiempo_segundos}s</span>
                <span className="text-slate-500">
                  {new Date(t.fecha_registro).toLocaleDateString()}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {showNovatoConfirm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-lg shadow-xl max-w-md mx-4">
            <h2 className="text-xl font-bold text-red-700 mb-4">⚠️ Advertencia</h2>
            <p className="text-slate-800 mb-2">
              Estás a punto de marcar a <strong>{deportista.nombre} {deportista.apellido}</strong> como novato.
            </p>
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg mb-4">
              <p className="text-sm text-red-700 font-medium">
                Esta acción es <strong>permanente e irreversible</strong>.
              </p>
              <p className="text-sm text-red-600 mt-1">
                Una vez que un deportista es designado novato, no podrá revertirse.
              </p>
            </div>
            <p className="text-slate-600 text-sm mb-2">
              Escribe <strong>"confirmar"</strong> para continuar:
            </p>
            <input
              type="text"
              value={novatoConfirmText}
              onChange={(e) => setNovatoConfirmText(e.target.value)}
              placeholder="Escribe confirmar"
              className="w-full p-2 border rounded mb-4"
            />
            <div className="flex gap-2">
              <button
                onClick={() => { setShowNovatoConfirm(false); setNovatoConfirmText(''); }}
                className="flex-1 py-2 bg-slate-200 text-slate-700 rounded hover:bg-slate-300"
              >
                Cancelar
              </button>
              <button
                onClick={() => {
                  if (novatoConfirmText.toLowerCase() === 'confirmar') {
                    setNovatoMutation.mutate();
                  }
                }}
                disabled={setNovatoMutation.isPending || novatoConfirmText.toLowerCase() !== 'confirmar'}
                className="flex-1 py-2 bg-red-600 text-white rounded hover:bg-red-700 disabled:opacity-50"
              >
                {setNovatoMutation.isPending ? 'Procesando...' : 'Sí, hacer novato'}
              </button>
            </div>
          </div>
        </div>
      )}

      {showStatusConfirm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-lg shadow-xl max-w-md mx-4">
            <h2 className="text-xl font-bold mb-4 text-slate-800">
              {deportista.activo ? 'Desactivar Deportista' : 'Reactivar Deportista'}
            </h2>
            <p className="text-slate-600 mb-2">
              {deportista.activo ? (
                <>¿Estás seguro que quieres desactivar a <strong>{deportista.nombre} {deportista.apellido}</strong>?</>
              ) : (
                <>¿Estás seguro que quieres reactivar a <strong>{deportista.nombre} {deportista.apellido}</strong>?</>
              )}
            </p>
            <p className="text-sm text-slate-500 mb-4">
              {deportista.activo
                ? 'El deportista dejará de aparecer en la lista general.'
                : 'El deportista volverá a estar disponible en la lista general.'}
            </p>
            <p className="text-slate-600 text-sm mb-2">
              Escribe <strong>"confirmar"</strong> para continuar:
            </p>
            <input
              type="text"
              value={statusConfirmText}
              onChange={(e) => setStatusConfirmText(e.target.value)}
              placeholder="Escribe confirmar"
              className="w-full p-2 border rounded mb-4"
            />
            <div className="flex gap-2">
              <button
                onClick={() => { setShowStatusConfirm(false); setStatusConfirmText(''); }}
                className="flex-1 py-2 bg-slate-200 text-slate-700 rounded hover:bg-slate-300"
              >
                Cancelar
              </button>
              <button
                onClick={() => {
                  if (statusConfirmText.toLowerCase() === 'confirmar') {
                    toggleActivoMutation.mutate();
                  }
                }}
                disabled={toggleActivoMutation.isPending || statusConfirmText.toLowerCase() !== 'confirmar'}
                className={`flex-1 py-2 text-white rounded disabled:opacity-50 ${
                  deportista.activo ? 'bg-red-600 hover:bg-red-700' : 'bg-green-600 hover:bg-green-700'
                }`}
              >
                {toggleActivoMutation.isPending ? 'Procesando...' : deportista.activo ? 'Sí, desactivar' : 'Sí, reactivar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
