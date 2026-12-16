import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { deportivoService, asistenciaService } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { ConfirmModal } from '../components/ui/ConfirmModal';
import { AuthImage } from '../components/AuthImage';
import { TiempoEstadisticas } from '../components/TiempoEstadisticas';
import { TiempoEvolucionChart } from '../components/TiempoEvolucionChart';
import { TiempoHistorialLista } from '../components/TiempoHistorialLista';
import type { Asistencia, Tiempo } from '../types';

const estilos = ['libre', 'espalda', 'mariposa', 'pecho'] as const;

export function DeportistaDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const isAdmin = user?.rol === 'admin';
  const { addToast } = useToast();
  const [showNovatoConfirm, setShowNovatoConfirm] = useState(false);
  const [showStatusConfirm, setShowStatusConfirm] = useState(false);
  const [showPhotoModal, setShowPhotoModal] = useState(false);

  const { data: deportista } = useQuery({
    queryKey: ['deportista', id],
    queryFn: () => Number(id) ? deportivoService.getById(Number(id)).then((r) => r.data) : Promise.resolve(null),
  });

  const { data: tiempos } = useQuery({
    queryKey: ['tiempos', id],
    queryFn: () => Number(id) ? deportivoService.getTiempos(Number(id)).then((r) => r.data) : Promise.resolve([]),
  });

  const { data: estadisticasAsistencia } = useQuery({
    queryKey: ['asistencias', 'estadisticas', id],
    queryFn: () => Number(id) ? asistenciaService.getEstadisticas(Number(id)).then((r) => r.data) : Promise.resolve(null),
  });

  const { data: historialAsistencia = [] } = useQuery({
    queryKey: ['asistencias', 'historial', id],
    queryFn: () => Number(id) ? asistenciaService.getAll({ deportista_id: String(id) }).then((r) => r.data) : Promise.resolve([]),
  });

  const setNovatoMutation = useMutation({
    mutationFn: () =>
      deportivoService.setNovato(Number(id), 'promover'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['deportista'] });
      queryClient.invalidateQueries({ queryKey: ['deportistas'] });
      setShowNovatoConfirm(false);
      addToast('Deportista marcado como novato', 'success');
    },
  });

  const toggleActivoMutation = useMutation({
    mutationFn: () => deportivoService.toggleActivo(Number(id)),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['deportista'] });
      queryClient.invalidateQueries({ queryKey: ['deportistas'] });
      setShowStatusConfirm(false);
      const nuevoEstado = res.data.activo;
      addToast(
        nuevoEstado ? 'Deportista reactivado' : 'Deportista desactivado',
        'success'
      );
    },
    onError: () => addToast('Error al cambiar estado', 'error'),
  });

  if (!deportista) return <div className="text-center py-8 text-slate-500">Cargando...</div>;

  const latestTiempos: Record<string, Tiempo | undefined> = {
    libre: tiempos?.filter((t: Tiempo) => t.estilo === 'libre').sort((a: Tiempo, b: Tiempo) => a.tiempo_segundos - b.tiempo_segundos)[0],
    espalda: tiempos?.filter((t: Tiempo) => t.estilo === 'espalda').sort((a: Tiempo, b: Tiempo) => a.tiempo_segundos - b.tiempo_segundos)[0],
    mariposa: tiempos?.filter((t: Tiempo) => t.estilo === 'mariposa').sort((a: Tiempo, b: Tiempo) => a.tiempo_segundos - b.tiempo_segundos)[0],
    pecho: tiempos?.filter((t: Tiempo) => t.estilo === 'pecho').sort((a: Tiempo, b: Tiempo) => a.tiempo_segundos - b.tiempo_segundos)[0],
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-4">
          {deportista.foto_url ? (
            <button
              onClick={() => setShowPhotoModal(true)}
              className="relative group shrink-0 cursor-pointer"
              title="Ver foto de perfil"
            >
              <AuthImage
                src={deportista.foto_url}
                alt={`${deportista.nombre} ${deportista.apellido}`}
                className="w-16 h-16 sm:w-20 sm:h-20 object-cover rounded-full border-2 border-slate-200 group-hover:border-blue-400 transition-all group-hover:shadow-lg"
                fallback={
                  <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 text-2xl font-bold">
                    {deportista.nombre.charAt(0)}{deportista.apellido.charAt(0)}
                  </div>
                }
              />
              <div className="absolute inset-0 rounded-full bg-black/0 group-hover:bg-black/20 transition-all flex items-center justify-center">
                <svg className="w-5 h-5 text-white opacity-0 group-hover:opacity-100 transition-opacity" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM10 7v3m0 0v3m0-3h3m-3 0H7" />
                </svg>
              </div>
            </button>
          ) : (
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 text-2xl font-bold shrink-0">
              {deportista.nombre.charAt(0)}{deportista.apellido.charAt(0)}
            </div>
          )}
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
            {deportista.club_info && (
              <span className="px-2 py-0.5 rounded text-sm font-medium bg-blue-100 text-blue-700 flex items-center gap-1.5">
                {deportista.club_info.logo_url && (
                  <img src={deportista.club_info.logo_url} alt="" className="w-4 h-4 rounded object-cover" />
                )}
                {deportista.club_info.nombre}
              </span>
            )}
          </div>
        </div>
        </div>
        <div className="flex gap-2 self-start sm:self-auto">
          {isAdmin && (
            <button
              onClick={() => navigate(`/deportistas/${id}/editar`)}
              className="bg-slate-600 text-white px-4 py-2.5 rounded-lg text-sm hover:bg-slate-700 transition-colors"
            >
              Editar
            </button>
          )}
          <button
            onClick={() => navigate(`/tiempos?deportista=${id}`)}
            className="bg-blue-600 text-white px-4 py-2.5 rounded-lg text-sm hover:bg-blue-700 transition-colors"
          >
            + Registrar Tiempo
          </button>
        </div>
      </div>

      <div className="bg-white p-4 rounded-lg shadow-sm border border-slate-200">
        <h2 className="font-semibold text-slate-800 mb-3">Información Personal</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div>
            <span className="text-slate-500">Fecha de nacimiento:</span>
            <p className="font-medium">{new Date(deportista.fecha_nacimiento).toLocaleDateString()}</p>
          </div>
          <div>
            <span className="text-slate-500">Inicio entrenamiento:</span>
            <p className="font-medium">{new Date(deportista.fecha_inicio_entrenamiento).toLocaleDateString()}</p>
          </div>
          {deportista.direccion && (
            <div>
              <span className="text-slate-500">Dirección:</span>
              <p className="font-medium">{deportista.direccion}</p>
            </div>
          )}
          {deportista.tipo_sangre && (
            <div>
              <span className="text-slate-500">Tipo de sangre:</span>
              <p className="font-medium">{deportista.tipo_sangre}</p>
            </div>
          )}
          {deportista.club_info && (
            <div>
              <span className="text-slate-500">Club:</span>
              <div className="flex items-center gap-2 mt-0.5">
                {deportista.club_info.logo_url && (
                  <img src={deportista.club_info.logo_url} alt="" className="w-6 h-6 rounded object-cover" />
                )}
                <p className="font-medium text-blue-600">{deportista.club_info.nombre}</p>
              </div>
            </div>
          )}
          {deportista.email_contacto && (
            <div>
              <span className="text-slate-500">Correo electrónico:</span>
              <p className="font-medium">{deportista.email_contacto}</p>
            </div>
          )}
          {deportista.telefono && (
            <div>
              <span className="text-slate-500">Teléfono:</span>
              <p className="font-medium">{deportista.telefono}</p>
            </div>
          )}
          {deportista.tiempo_en_novato && (
            <div>
              <span className="text-slate-500">Tiempo en novato:</span>
              <p className="font-medium text-green-600">{deportista.tiempo_en_novato}</p>
            </div>
          )}
        </div>
        {deportista.observaciones_medicas && (
          <div className="mt-4">
            <span className="text-slate-500 text-sm">Observaciones médicas:</span>
            <p className="font-medium text-sm bg-amber-50 border border-amber-200 rounded p-2 mt-1">
              {deportista.observaciones_medicas}
            </p>
          </div>
        )}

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
            deportista.requiere_revision_novato ? (
              <div className="p-3 bg-orange-50 border border-orange-200 rounded-lg flex-1">
                <p className="text-sm text-orange-800 font-medium">⚠ Este deportista lleva demasiado tiempo como novato</p>
                {deportista.tiempo_en_novato && (
                  <p className="text-xs text-orange-600 mt-1">Tiempo como novato: {deportista.tiempo_en_novato}</p>
                )}
                <p className="text-xs text-orange-600 mt-1">¿Deseas promoverlo a nadador o mantenerlo como novato?</p>
                {isAdmin && (
                  <button
                    onClick={() => setShowNovatoConfirm(true)}
                    className="mt-2 px-3 py-1 bg-orange-600 text-white rounded text-xs hover:bg-orange-700 transition-colors"
                  >
                    Promover a Nadador
                  </button>
                )}
              </div>
            ) : (
              <div className="p-3 bg-yellow-50 border border-yellow-200 rounded-lg flex-1">
                <p className="text-sm text-yellow-800 font-medium">✓ Este deportista es novato</p>
                {deportista.tiempo_en_novato && (
                  <p className="text-xs text-yellow-600 mt-1">Tiempo como novato: {deportista.tiempo_en_novato}</p>
                )}
              </div>
            )
          ) : null}
        </div>
      </div>

      {/* Representantes / Contactos de Emergencia */}
      {deportista.representantes && deportista.representantes.length > 0 && (
        <div className="bg-white p-4 rounded-lg shadow-sm border border-slate-200">
          <h2 className="font-semibold text-slate-800 mb-3">
            {deportista.representantes[0]?.tipo === 'legal'
              ? 'Representantes Legales'
              : 'Contactos de Emergencia'}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {deportista.representantes.map((rep, idx) => (
              <div key={rep.id || idx} className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-xs font-medium text-white bg-blue-600 px-2 py-0.5 rounded">
                    {rep.es_principal ? 'Principal' : 'Secundario'}
                  </span>
                </div>
                <p className="font-medium text-slate-800">{rep.nombre} {rep.apellido}</p>
                <p className="text-sm text-slate-600">Relación: {rep.relacion}</p>
                <p className="text-sm text-slate-600">Teléfono: {rep.telefono}</p>
                {rep.email && <p className="text-sm text-slate-600">Email: {rep.email}</p>}
              </div>
            ))}
          </div>
        </div>
      )}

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
        <>
          <TiempoEstadisticas tiempos={tiempos} />
          <TiempoEvolucionChart tiempos={tiempos} />
          <TiempoHistorialLista tiempos={tiempos} />
        </>
      )}

      {/* Horarios habituales */}
      {deportista.horarios_info && deportista.horarios_info.length > 0 && (
        <div className="bg-white p-4 rounded-lg shadow-sm border border-slate-200">
          <h2 className="font-semibold text-slate-800 mb-3">Horarios Habituales</h2>
          <div className="flex flex-wrap gap-2">
            {deportista.horarios_info.map((h) => (
              <span
                key={h.id}
                className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50"
              >
                <span className="w-8 h-8 rounded bg-blue-600 text-white flex items-center justify-center text-xs font-bold">
                  {h.hora.slice(0, 5)}
                </span>
                <span>
                  <span className="block text-xs font-medium text-slate-800">
                    {h.etiqueta || 'Sin etiqueta'}
                  </span>
                  <span className="block text-[10px] text-slate-500">{h.dias_semana.join(', ')}</span>
                </span>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Asistencia */}
      {estadisticasAsistencia && (
        <div className="bg-white p-4 rounded-lg shadow-sm border border-slate-200">
          <h2 className="font-semibold text-slate-800 mb-3">Asistencia</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
            <div className="p-3 bg-slate-50 rounded text-center">
              <div className="text-2xl font-bold text-slate-800">{estadisticasAsistencia.total}</div>
              <div className="text-xs text-slate-500">Total registros</div>
            </div>
            <div className="p-3 bg-green-50 rounded text-center">
              <div className="text-2xl font-bold text-green-600">{estadisticasAsistencia.presentes}</div>
              <div className="text-xs text-slate-500">Presentes</div>
            </div>
            <div className="p-3 bg-red-50 rounded text-center">
              <div className="text-2xl font-bold text-red-600">{estadisticasAsistencia.ausentes}</div>
              <div className="text-xs text-slate-500">Ausentes</div>
            </div>
            <div className="p-3 bg-blue-50 rounded text-center">
              <div className="text-2xl font-bold text-blue-600">{estadisticasAsistencia.porcentaje}%</div>
              <div className="text-xs text-slate-500">Asistencia</div>
            </div>
          </div>

          {historialAsistencia.length > 0 && (
            <div>
              <h3 className="text-sm font-medium text-slate-600 mb-2">Últimos registros</h3>
              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {historialAsistencia.slice(0, 15).map((a: Asistencia) => (
                  <div key={a.id} className="flex items-center justify-between text-sm p-2 bg-slate-50 rounded gap-2">
                    <div className="flex items-center gap-2 shrink-0">
                      <span className={`w-2.5 h-2.5 rounded-full ${a.presente ? 'bg-green-500' : 'bg-red-400'}`} />
                      <span className="font-medium text-xs sm:text-sm">
                        {new Date(a.fecha + 'T12:00:00').toLocaleDateString('es-MX', { day: '2-digit', month: 'short' })}
                      </span>
                      {a.horario_nombre && (
                        <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
                          {a.horario_nombre}
                        </span>
                      )}
                    </div>
                    <span className={`text-xs font-medium px-1.5 py-0.5 rounded ${
                      a.presente ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-600'
                    }`}>
                      {a.presente ? 'Presente' : 'Ausente'}
                    </span>
                    {a.observaciones && (
                      <span className="text-xs text-slate-400 hidden sm:inline truncate">{a.observaciones}</span>
                    )}
                    <span className="text-xs text-slate-400 shrink-0">
                      {new Date(a.fecha_registro).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Modal foto de perfil */}
      {showPhotoModal && deportista.foto_url && (
        <div
          className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50"
          onClick={() => setShowPhotoModal(false)}
          role="dialog"
          aria-modal="true"
        >
          <div className="relative max-w-lg w-full" onClick={(e) => e.stopPropagation()}>
            <button
              onClick={() => setShowPhotoModal(false)}
              className="absolute -top-12 right-0 text-white/80 hover:text-white transition-colors p-1"
              aria-label="Cerrar"
            >
              <svg className="w-7 h-7" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
            <AuthImage
              src={deportista.foto_url}
              alt={`${deportista.nombre} ${deportista.apellido}`}
              className="w-full rounded-2xl shadow-2xl object-cover"
              fallback={
                <div className="w-full py-16 rounded-2xl bg-slate-800 text-slate-300 text-center">
                  No se pudo cargar la foto
                </div>
              }
            />
            <div className="text-center mt-3">
              <p className="text-white font-semibold text-lg">{deportista.nombre} {deportista.apellido}</p>
              <p className="text-white/60 text-sm">Foto de perfil</p>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        show={showNovatoConfirm}
        onClose={() => setShowNovatoConfirm(false)}
        onConfirm={() => setNovatoMutation.mutate()}
        title="⚠️ Advertencia"
        message={`¿Estás seguro que quieres promover a ${deportista.nombre} ${deportista.apellido} a nadador?`}
        warningText="Esta acción finaliza su período de novato. El deportista pasará a ser nadador activo."
        confirmLabel="Sí, promover a nadador"
        variant="danger"
        isPending={setNovatoMutation.isPending}
      />

      <ConfirmModal
        show={showStatusConfirm}
        onClose={() => setShowStatusConfirm(false)}
        onConfirm={() => toggleActivoMutation.mutate()}
        title={deportista.activo ? 'Desactivar Deportista' : 'Reactivar Deportista'}
        message={deportista.activo
          ? `¿Estás seguro que quieres desactivar a ${deportista.nombre} ${deportista.apellido}?`
          : `¿Estás seguro que quieres reactivar a ${deportista.nombre} ${deportista.apellido}?`
        }
        warningText={deportista.activo
          ? 'El deportista dejará de aparecer en la lista general.'
          : 'El deportista volverá a estar disponible en la lista general.'
        }
        confirmLabel={deportista.activo ? 'Sí, desactivar' : 'Sí, reactivar'}
        variant="danger"
        isPending={toggleActivoMutation.isPending}
      />
    </div>
  );
}
