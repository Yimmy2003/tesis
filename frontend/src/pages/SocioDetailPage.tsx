import { useParams, useNavigate, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { socioService } from '../services/api';
import { useToast } from '../hooks/useToast';

export function SocioDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { addToast } = useToast();

  const { data: socio, isLoading } = useQuery({
    queryKey: ['socio', id],
    queryFn: () => socioService.getById(Number(id)).then((r) => r.data),
  });

  const desactivarMutation = useMutation({
    mutationFn: () => socioService.desactivar(Number(id), 'Desactivado por administrador'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['socio', id] });
      addToast('Socio desactivado', 'success');
    },
    onError: () => addToast('Error al desactivar socio', 'error'),
  });

  if (isLoading) return <div className="text-center py-8 text-slate-500">Cargando...</div>;
  if (!socio) return <div className="text-center py-8 text-slate-500">Socio no encontrado</div>;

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
        <h2 className="text-lg font-semibold text-slate-800 mb-4">
          Deportistas Asociados ({socio.deportistas_asociados.length})
        </h2>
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
          <p className="text-slate-500">No tiene deportistas asociados</p>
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
    </div>
  );
}
