import { useParams, useNavigate, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { competenciaService } from '../services/api';
import { useToast } from '../hooks/useToast';

export function CompetenciaDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { addToast } = useToast();

  const { data: competencia, isLoading } = useQuery({
    queryKey: ['competencia', id],
    queryFn: () => competenciaService.getById(Number(id)).then((r) => r.data),
  });

  const { data: participaciones } = useQuery({
    queryKey: ['participaciones', id],
    queryFn: () => competenciaService.getParticipaciones(Number(id)).then((r) => r.data),
  });

  const finalizarMutation = useMutation({
    mutationFn: () => competenciaService.finalizar(Number(id)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['competencia', id] });
      addToast('Competencia finalizada', 'success');
    },
    onError: () => addToast('Error al finalizar', 'error'),
  });

  if (isLoading) return <div className="text-center py-8 text-slate-500">Cargando...</div>;
  if (!competencia) return <div className="text-center py-8 text-slate-500">Competencia no encontrada</div>;

  const getEstadoColor = (estado: string) => {
    switch (estado) {
      case 'PROXIMA': return 'bg-blue-100 text-blue-700';
      case 'EN_CURSO': return 'bg-yellow-100 text-yellow-700';
      case 'FINALIZADA': return 'bg-green-100 text-green-700';
      case 'CANCELADA': return 'bg-red-100 text-red-700';
      default: return 'bg-slate-100 text-slate-700';
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h1 className="text-xl sm:text-2xl font-bold text-slate-800">{competencia.nombre}</h1>
        <div className="flex gap-2">
          <Link
            to={`/competencias/${id}/editar`}
            className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-blue-700 transition-colors"
          >
            Editar
          </Link>
          {competencia.estado === 'EN_CURSO' && (
            <button
              onClick={() => finalizarMutation.mutate()}
              className="bg-green-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-green-700 transition-colors"
            >
              Finalizar
            </button>
          )}
        </div>
      </div>

      <div className="bg-white rounded-lg shadow-sm border border-slate-200 p-6">
        <h2 className="text-lg font-semibold text-slate-800 mb-4">Información General</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-sm text-slate-500">Tipo</label>
            <p className="text-slate-800">{competencia.tipo}</p>
          </div>
          <div>
            <label className="text-sm text-slate-500">Estado</label>
            <p>
              <span className={`px-2 py-1 rounded text-xs font-medium ${getEstadoColor(competencia.estado)}`}>
                {competencia.estado.replace('_', ' ')}
              </span>
            </p>
          </div>
          <div>
            <label className="text-sm text-slate-500">Fecha Inicio</label>
            <p className="text-slate-800">{new Date(competencia.fecha_inicio).toLocaleDateString()}</p>
          </div>
          <div>
            <label className="text-sm text-slate-500">Fecha Fin</label>
            <p className="text-slate-800">{new Date(competencia.fecha_fin).toLocaleDateString()}</p>
          </div>
          {competencia.fecha_limite_inscripcion && (
            <div>
              <label className="text-sm text-slate-500">Fecha Límite Inscripción</label>
              <p className="text-slate-800">{new Date(competencia.fecha_limite_inscripcion).toLocaleDateString()}</p>
            </div>
          )}
          <div>
            <label className="text-sm text-slate-500">Piscina</label>
            <p className="text-slate-800">{competencia.piscina || '—'}</p>
          </div>
          <div className="sm:col-span-2">
            <label className="text-sm text-slate-500">Lugar</label>
            <p className="text-slate-800">{competencia.lugar || '—'}</p>
          </div>
          {competencia.club_organizador_info && (
            <div className="sm:col-span-2">
              <label className="text-sm text-slate-500">Club Organizador</label>
              <p className="text-slate-800">{competencia.club_organizador_info.nombre}</p>
            </div>
          )}
        </div>
      </div>

      <div className="bg-white rounded-lg shadow-sm border border-slate-200 p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-slate-800">
            Participaciones ({participaciones?.length || 0})
          </h2>
          {competencia.estado !== 'FINALIZADA' && competencia.estado !== 'CANCELADA' && (
            <Link
              to={`/competencias/${id}/inscribir`}
              className="bg-green-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-green-700 transition-colors"
            >
              + Inscribir Deportista
            </Link>
          )}
        </div>
        {participaciones && participaciones.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left min-w-[600px]">
              <thead className="bg-slate-50">
                <tr>
                  <th className="p-3 text-sm font-medium text-slate-600">Deportista</th>
                  <th className="p-3 text-sm font-medium text-slate-600">Prueba</th>
                  <th className="p-3 text-sm font-medium text-slate-600">Tiempo</th>
                  <th className="p-3 text-sm font-medium text-slate-600">Posición</th>
                  <th className="p-3 text-sm font-medium text-slate-600">Estado</th>
                </tr>
              </thead>
              <tbody>
                {participaciones.map((p) => (
                  <tr key={p.id} className="border-t border-slate-100">
                    <td className="p-3 text-sm text-slate-800">
                      {p.deportista_info.nombre} {p.deportista_info.apellido}
                    </td>
                    <td className="p-3 text-sm text-slate-600">{p.prueba}</td>
                    <td className="p-3 text-sm text-slate-600">
                      {p.tiempo_segundos ? `${p.tiempo_segundos}s` : '—'}
                    </td>
                    <td className="p-3 text-sm text-slate-600">{p.posicion || '—'}</td>
                    <td className="p-3">
                      {p.descalificado ? (
                        <span className="px-2 py-1 bg-red-100 text-red-700 rounded text-xs">Descalificado</span>
                      ) : p.completado ? (
                        <span className="px-2 py-1 bg-green-100 text-green-700 rounded text-xs">Completado</span>
                      ) : (
                        <span className="px-2 py-1 bg-slate-100 text-slate-600 rounded text-xs">Pendiente</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-slate-500">No hay participaciones registradas</p>
        )}
      </div>

      <button
        onClick={() => navigate('/competencias')}
        className="text-slate-600 text-sm hover:underline"
      >
        ← Volver a la lista
      </button>
    </div>
  );
}
