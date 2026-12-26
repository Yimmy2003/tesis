import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation } from '@tanstack/react-query';
import { participacionEventoService } from '../services/api';
import { useToast } from '../hooks/useToast';

export function ResponderEventoPage() {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const { addToast } = useToast();

  const [estado, setEstado] = useState<'CONFIRMADO' | 'RECHAZADO' | ''>('');
  const [observaciones, setObservaciones] = useState('');
  const [resultado, setResultado] = useState<'CONFIRMADO' | 'RECHAZADO' | null>(null);

  const { data: participacion, isLoading, error } = useQuery({
    queryKey: ['participacion', 'responder', token],
    queryFn: () => participacionEventoService.getByToken(token!).then((r) => r.data),
    enabled: !!token,
    retry: false,
  });

  const responderMutation = useMutation({
    mutationFn: (data: { estado: 'CONFIRMADO' | 'RECHAZADO'; observaciones?: string }) =>
      participacionEventoService.responder(token!, data),
    onSuccess: (_res, vars) => {
      addToast('Respuesta registrada correctamente', 'success');
      setResultado(vars.estado);
    },
    onError: (err: { response?: { data?: { detail?: string } } }) => {
      addToast(err.response?.data?.detail || 'Error al registrar respuesta', 'error');
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!estado) return;
    responderMutation.mutate({ estado, observaciones });
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="bg-white p-8 rounded-xl shadow-lg max-w-md w-full mx-4 text-center">
          <img src="/logo-institucional.webp" alt="Logo institucional" className="h-16 w-auto object-contain mx-auto mb-4" />
          <div className="animate-spin rounded-full h-12 w-12 border-4 border-blue-600 border-t-transparent mx-auto mb-4"></div>
          <p className="text-slate-600">Cargando invitación...</p>
        </div>
      </div>
    );
  }

  if (error || !participacion) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="bg-white p-8 rounded-xl shadow-lg max-w-md w-full mx-4 text-center">
          <img src="/logo-institucional.webp" alt="Logo institucional" className="h-16 w-auto object-contain mx-auto mb-4" />
          <svg className="w-16 h-16 mx-auto text-red-500 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
          <h2 className="text-xl font-bold text-slate-800 mb-2">Invitación no encontrada</h2>
          <p className="text-slate-600 mb-6">
            El enlace de invitación no es válido o ha expirado.
          </p>
          <button
            onClick={() => navigate('/')}
            className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 transition-colors"
          >
            Volver al inicio
          </button>
        </div>
      </div>
    );
  }

  const estadoFinal = resultado || ((participacion.estado === 'CONFIRMADO' || participacion.estado === 'RECHAZADO') ? participacion.estado : null);
  if (estadoFinal) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="bg-white p-8 rounded-xl shadow-lg max-w-md w-full mx-4 text-center">
          <img src="/logo-institucional.webp" alt="Logo institucional" className="h-16 w-auto object-contain mx-auto mb-4" />
          <div className={`w-16 h-16 mx-auto mb-4 rounded-full flex items-center justify-center ${
            estadoFinal === 'CONFIRMADO' ? 'bg-green-100 text-green-600' : 'bg-red-100 text-red-600'
          }`}>
            <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              {estadoFinal === 'CONFIRMADO' ? (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              ) : (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m-2 2l2 2m-2 2l-2-2" />
              )}
            </svg>
          </div>
          <h2 className="text-xl font-bold text-slate-800 mb-2">
            {estadoFinal === 'CONFIRMADO' ? '¡Gracias por confirmar!' : 'Respuesta registrada'}
          </h2>
          <p className="text-slate-600 mb-6">
            {estadoFinal === 'CONFIRMADO'
              ? 'Tu participación en el evento ha sido confirmada. Te esperamos.'
              : 'Tu respuesta ha sido registrada como rechazada.'}
          </p>
          <div className="bg-slate-50 p-4 rounded-lg text-left mb-6">
            <p className="font-medium text-slate-800">{participacion.evento_info.nombre}</p>
            <p className="text-sm text-slate-600">{new Date(participacion.evento_info.fecha_inicio).toLocaleDateString()} - {new Date(participacion.evento_info.fecha_fin).toLocaleDateString()}</p>
            <p className="text-sm text-slate-600">{participacion.evento_info.lugar}</p>
          </div>
          <p className="text-sm text-slate-500">Fecha de respuesta: {participacion.fecha_respuesta ? new Date(participacion.fecha_respuesta).toLocaleString() : 'Ahora'}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 py-12 px-4">
      <div className="bg-white p-8 rounded-xl shadow-lg max-w-md w-full">
        <div className="text-center mb-6">
          <svg className="w-16 h-16 mx-auto text-blue-600 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 18l-6-6M6 18l6-6M12 6v12" />
          </svg>
          <h1 className="text-2xl font-bold text-slate-800">Invitación a Evento</h1>
          <p className="text-slate-600 mt-2">Se te invita a participar en el siguiente evento</p>
        </div>

        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
          <h3 className="font-semibold text-blue-800 mb-2">{participacion.evento_info.nombre}</h3>
          <div className="space-y-2 text-sm text-blue-700">
            <p><strong>Fechas:</strong> {new Date(participacion.evento_info.fecha_inicio).toLocaleDateString()} - {new Date(participacion.evento_info.fecha_fin).toLocaleDateString()}</p>
            <p><strong>Lugar:</strong> {participacion.evento_info.lugar || 'Por confirmar'}</p>
            {participacion.evento_info.piscina && <p><strong>Piscina:</strong> {participacion.evento_info.piscina}</p>}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">Tu respuesta *</label>
            <div className="grid grid-cols-2 gap-3">
              <label className={`flex items-center justify-center p-4 border-2 rounded-lg cursor-pointer transition-colors ${estado === 'CONFIRMADO' ? 'border-green-500 bg-green-50' : 'border-slate-200 hover:border-green-300'}`}>
                <input
                  type="radio"
                  name="estado"
                  value="CONFIRMADO"
                  checked={estado === 'CONFIRMADO'}
                  onChange={() => setEstado('CONFIRMADO')}
                  className="sr-only"
                />
                <div className="flex flex-col items-center gap-1">
                  <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <span className="font-medium text-slate-700">Confirmar</span>
                </div>
              </label>
              <label className={`flex items-center justify-center p-4 border-2 rounded-lg cursor-pointer transition-colors ${estado === 'RECHAZADO' ? 'border-red-500 bg-red-50' : 'border-slate-200 hover:border-red-300'}`}>
                <input
                  type="radio"
                  name="estado"
                  value="RECHAZADO"
                  checked={estado === 'RECHAZADO'}
                  onChange={() => setEstado('RECHAZADO')}
                  className="sr-only"
                />
                <div className="flex flex-col items-center gap-1">
                  <svg className="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m-2 2l2 2m-2 2l-2-2" />
                  </svg>
                  <span className="font-medium text-slate-700">Rechazar</span>
                </div>
              </label>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Observaciones (opcional)</label>
            <textarea
              value={observaciones}
              onChange={(e) => setObservaciones(e.target.value)}
              className="w-full p-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              rows={3}
              placeholder="Comentario adicional..."
            />
          </div>

          <button
            type="submit"
            disabled={!estado || responderMutation.isPending}
            className="w-full py-3 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {responderMutation.isPending ? 'Enviando...' : 'Enviar Respuesta'}
          </button>
        </form>

        <p className="text-center text-xs text-slate-400 mt-6">
          Esta invitación es personal e intransferible. Tu respuesta será notificada a los organizadores.
        </p>
      </div>
    </div>
  );
}