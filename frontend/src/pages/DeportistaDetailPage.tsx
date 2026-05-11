import { useState } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { deportivoService } from '../services/api';
import { useAuth } from '../hooks/useAuth';

export function DeportistaDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [showConfirm, setShowConfirm] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const { user } = useAuth();
  const isAdmin = user?.rol === 'admin';

  const { data: deportita } = useQuery({
    queryKey: ['deportista', id],
    queryFn: () => Number(id) ? deportivoService.getById(Number(id)).then((r) => r.data) : Promise.resolve(null),
  });

  const { data: tiempos } = useQuery({
    queryKey: ['tiempos', id],
    queryFn: () => Number(id) ? deportivoService.getTiempos(Number(id)).then((r) => r.data) : Promise.resolve([]),
  });

  const setNovatoMutation = useMutation({
    mutationFn: (action: 'asignar' | 'quitar') =>
      deportivoService.setNovato(Number(id), action),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['deportista'] });
      queryClient.invalidateQueries({ queryKey: ['deportistas'] });
      setShowConfirm(false);
    },
  });

  const handleQuitarNovato = () => {
    if (showConfirm) {
      setNovatoMutation.mutate('quitar');
    } else {
      setShowConfirm(true);
      setTimeout(() => setShowConfirm(false), 5000);
    }
  };

  if (!deportita) return <div className="p-4">Cargando...</div>;

  const latestTiempos = {
    libre: tiempos?.find((t) => t.estilo === 'libre'),
    espalda: tiempos?.find((t) => t.estilo === 'espalda'),
    mariposa: tiempos?.find((t) => t.estilo === 'mariposa'),
    pecho: tiempos?.find((t) => t.estilo === 'pecho'),
  };

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="bg-blue-600 text-white p-4 flex justify-between items-center">
        <Link to="/deportistas" className="text-xl font-bold">← AquaTrack</Link>
        <button
          onClick={() => navigate(`/tiempos?deportista=${id}`)}
          className="bg-white text-blue-600 px-3 py-1 rounded text-sm"
        >
          + Tiempo
        </button>
      </header>

      <main className="p-4 space-y-4">
        <div className="bg-white p-4 rounded-lg shadow">
          <h1 className="text-xl font-bold text-slate-800">
            {deportita.nombre} {deportita.apellido}
          </h1>
          <div className="text-slate-600 text-sm mt-1 space-y-1">
            <p>
              Categoría: <span className="font-semibold">{deportita.categoria}</span>
            </p>
            <p>
              Fecha de nacimiento: {new Date(deportita.fecha_nacimiento).toLocaleDateString()}
            </p>
            <p>
              Inicio de entrenamiento:{' '}
              {new Date(deportita.fecha_inicio_entrenamiento).toLocaleDateString()}
            </p>
            {deportita.tiempo_en_novato && (
              <p>
                Tiempo en novato: <span className="font-semibold">{deportita.tiempo_en_novato}</span>
              </p>
            )}
          </div>

          <div className="mt-4 flex gap-2">
            {deportita.es_novato ? (
              <>
                {showConfirm && (
                  <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                    <div className="bg-white p-6 rounded-lg shadow-xl max-w-sm mx-4">
                      <p className="text-lg text-center mb-4">
                        ¿Estás seguro que quieres quitar a <strong>{deportita.nombre}</strong> de la categoría novato?
                      </p>
                      <p className="text-sm text-slate-500 text-center mb-4">
                        Esta acción no se puede deshacer.
                      </p>
                      <div className="flex gap-2">
                        <button
                          onClick={() => setShowConfirm(false)}
                          className="flex-1 py-2 bg-slate-200 text-slate-700 rounded"
                        >
                          Cancelar
                        </button>
                        <button
                          onClick={() => setNovatoMutation.mutate('quitar')}
                          disabled={setNovatoMutation.isPending}
                          className="flex-1 py-2 bg-red-600 text-white rounded"
                        >
                          {setNovatoMutation.isPending ? '...' : 'Sí, quitar'}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
                <button
                  onClick={handleQuitarNovato}
                  disabled={setNovatoMutation.isPending}
                  className="px-3 py-1 bg-red-100 text-red-700 rounded text-sm"
                >
                  {setNovatoMutation.isPending ? '...' : 'Quitar Novato'}
                </button>
              </>
            ) : (
              <button
                onClick={() => setNovatoMutation.mutate('asignar')}
                disabled={setNovatoMutation.isPending}
                className="px-3 py-1 bg-green-100 text-green-700 rounded text-sm"
              >
                {setNovatoMutation.isPending ? '...' : 'Hacer Novato'}
              </button>
            )}
          </div>
        </div>

        <div className="bg-white p-4 rounded-lg shadow">
          <h2 className="font-semibold text-slate-800 mb-3">Tiempos Recientes</h2>
          <div className="grid grid-cols-2 gap-3">
            {(['libre', 'espalda', 'mariposa', 'pecho'] as const).map((estilo) => (
              <div key={estilo} className="p-3 bg-slate-50 rounded">
                <div className="text-sm text-slate-600 capitalize">{estilo}</div>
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
          <div className="bg-white p-4 rounded-lg shadow">
            <h2 className="font-semibold text-slate-800 mb-3">Historial</h2>
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {tiempos.slice(0, 10).map((t: any) => (
                <div
                  key={t.id}
                  className="flex justify-between text-sm p-2 bg-slate-50 rounded"
                >
                  <span className="capitalize">{t.estilo}</span>
                  <span className="font-medium">{t.tiempo_segundos}s</span>
                  <span className="text-slate-500">
                    {new Date(t.fecha_registro).toLocaleDateString()}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}