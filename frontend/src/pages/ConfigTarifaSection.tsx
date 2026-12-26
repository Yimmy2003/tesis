import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { tarifaService } from '../services/api';
import { useToast } from '../hooks/useToast';
import { Icon } from '../components/ui/Icon';
import { Modal } from '../components/ui/Modal';
import { Skeleton } from '../components/ui/Skeleton';
import type { Tarifa } from '../types';

export function ConfigTarifaSection() {
  const [monto, setMonto] = useState('');
  const [montoSemanal, setMontoSemanal] = useState('');
  const [montoSesion, setMontoSesion] = useState('');
  const [diaLimite, setDiaLimite] = useState('');
  const [institucionBancaria, setInstitucionBancaria] = useState('');
  const [tipoCuenta, setTipoCuenta] = useState<'AHORROS' | 'CORRIENTE'>('AHORROS');
  const [datosCuentaTitular, setDatosCuentaTitular] = useState('');
  const [datosCuentaNumero, setDatosCuentaNumero] = useState('');
  const [activa, setActiva] = useState(true);
  const [showConfirm, setShowConfirm] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const queryClient = useQueryClient();
  const { addToast } = useToast();

  const { data: config, isLoading } = useQuery({
    queryKey: ['config-pago'],
    queryFn: () => tarifaService.get().then((r) => r.data as Tarifa),
  });

  const updateMutation = useMutation({
    mutationFn: (data: { monto_mensual: number; monto_semanal?: number; monto_sesion?: number; dia_limite_pagos: number; institucion_bancaria: string; tipo_cuenta: string; datos_cuenta: { titular: string; numero: string; tipo: string }; activa: boolean }) =>
      tarifaService.update(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['config-pago'] });
      addToast('Tarifa actualizada correctamente', 'success');
      setMonto('');
      setDiaLimite('');
      setInstitucionBancaria('');
      setShowConfirm(false);
      setConfirmText('');
    },
    onError: () => addToast('Error al actualizar la tarifa', 'error'),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (monto) setShowConfirm(true);
  };

  if (isLoading) {
    return (
      <div className="max-w-2xl space-y-4">
        <div className="bg-white p-6 rounded-lg shadow-sm border border-slate-200 space-y-4">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-slate-800">Configuración de Tarifa</h2>
        <p className="text-sm text-slate-500 mt-1">
          Define el monto mensual, día límite, datos bancarios y estado de la tarifa para novatos.
        </p>
      </div>

      <div className="bg-white p-6 rounded-lg shadow-sm border border-slate-200">
        <div className="mb-4 p-4 bg-blue-50 rounded-lg flex flex-col sm:flex-row sm:items-center gap-3">
          <Icon name="info" className="w-5 h-5 text-blue-600 shrink-0" />
          <p className="text-sm text-blue-700">
            Tarifa actual: <span className="font-bold text-lg">${config?.monto_mensual || 0}</span> / Semanal: <span className="font-bold">${config?.monto_semanal || 0}</span> / Sesión: <span className="font-bold">${config?.monto_sesion || 0}</span> • Día límite: <span className="font-bold">{config?.dia_limite_pagos || 10}</span> • Estado: <span className={config?.activa ? 'text-green-700' : 'text-red-700'}>{config?.activa ? 'Activa' : 'Inactiva'}</span>
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Monto mensual ($)
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={monto}
              onChange={(e) => setMonto(e.target.value)}
              className="w-full p-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Ej: 500.00"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Monto semanal ($)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={montoSemanal}
                onChange={(e) => setMontoSemanal(e.target.value)}
                className="w-full p-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Ej: 125.00"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Monto por sesión ($)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={montoSesion}
                onChange={(e) => setMontoSesion(e.target.value)}
                className="w-full p-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Ej: 30.00"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Día límite de pago del mes
            </label>
            <input
              type="number"
              min="1"
              max="28"
              value={diaLimite}
              onChange={(e) => setDiaLimite(e.target.value)}
              className="w-full p-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder={`Ej: ${config?.dia_limite_pagos ?? 10}`}
            />
            <p className="text-xs text-slate-500 mt-1">
              Actual: {config?.dia_limite_pagos ?? 10}. El Dashboard avisará cuántos días quedan para cobrar.
            </p>
          </div>

          <div className="border-t border-slate-200 pt-4">
            <h3 className="text-sm font-semibold text-slate-700 mb-3">Datos Bancarios</h3>
            <div className="space-y-3">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Institución Bancaria
                </label>
                <input
                  type="text"
                  value={institucionBancaria}
                  onChange={(e) => setInstitucionBancaria(e.target.value)}
                  className="w-full p-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Ej: Banco del Pacífico, Banco Pichincha, etc."
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Tipo de Cuenta
                  </label>
                  <select
                    value={tipoCuenta}
                    onChange={(e) => setTipoCuenta(e.target.value as 'AHORROS' | 'CORRIENTE')}
                    className="w-full p-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="AHORROS">Ahorros</option>
                    <option value="CORRIENTE">Corriente</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Titular de la Cuenta
                  </label>
                  <input
                    type="text"
                    value={datosCuentaTitular}
                    onChange={(e) => setDatosCuentaTitular(e.target.value)}
                    className="w-full p-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="Nombre completo del titular"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Número de Cuenta
                </label>
                <input
                  type="text"
                  value={datosCuentaNumero}
                  onChange={(e) => setDatosCuentaNumero(e.target.value)}
                  className="w-full p-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Número de cuenta"
                />
              </div>
            </div>
          </div>

          <div className="border-t border-slate-200 pt-4">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={activa}
                onChange={(e) => setActiva(e.target.checked)}
                className="w-4 h-4 text-blue-600 border-slate-300 rounded focus:ring-blue-500"
              />
              <span className="text-sm font-medium text-slate-700">Tarifa activa</span>
            </label>
          </div>

          <button
            type="submit"
            disabled={updateMutation.isPending || !monto}
            className="w-full py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
          >
            {updateMutation.isPending ? 'Guardando...' : 'Actualizar Tarifa'}
          </button>
        </form>
      </div>

      <Modal
        show={showConfirm}
        onClose={() => { setShowConfirm(false); setConfirmText(''); }}
        title="Confirmar cambio de tarifa"
      >
        <p className="text-slate-600 mb-2">
          ¿Estás seguro que quieres cambiar la tarifa?
          <br/>Mensual: <strong>${config?.monto_mensual || 0}</strong> → <strong>${parseFloat(monto).toFixed(2)}</strong>
          <br/>Semanal: <strong>${config?.monto_semanal || 0}</strong> → <strong>${montoSemanal ? parseFloat(montoSemanal).toFixed(2) : '0.00'}</strong>
          <br/>Sesión: <strong>${config?.monto_sesion || 0}</strong> → <strong>${montoSesion ? parseFloat(montoSesion).toFixed(2) : '0.00'}</strong>
          {diaLimite && (
            <> • Día límite: <strong>{diaLimite}</strong></>
          )}
        </p>
        <p className="text-sm text-slate-500 mb-4 flex items-center gap-1">
          <Icon name="warning" className="w-4 h-4 text-amber-500" />
          Esto afectará a todos los novatos.
        </p>
        <p className="text-slate-600 mb-2 text-sm">
          Escribe <strong>"confirmar"</strong> para continuar:
        </p>
        <input
          type="text"
          value={confirmText}
          onChange={(e) => setConfirmText(e.target.value)}
          placeholder="Escribe confirmar"
          className="w-full p-3 border rounded-lg mb-4 focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <div className="flex gap-2">
          <button
            onClick={() => { setShowConfirm(false); setConfirmText(''); }}
            className="flex-1 py-2 bg-slate-200 text-slate-700 rounded-lg hover:bg-slate-300 transition-colors"
          >
            Cancelar
          </button>
          <button
            onClick={() => {
              if (confirmText.toLowerCase().trim() === 'confirmar') {
                updateMutation.mutate({
                  monto_mensual: parseFloat(monto),
                  monto_semanal: montoSemanal ? parseFloat(montoSemanal) : undefined,
                  monto_sesion: montoSesion ? parseFloat(montoSesion) : undefined,
                  dia_limite_pagos: diaLimite ? parseInt(diaLimite, 10) : config?.dia_limite_pagos ?? 10,
                  institucion_bancaria: institucionBancaria,
                  tipo_cuenta: tipoCuenta,
                  datos_cuenta: {
                    titular: datosCuentaTitular,
                    numero: datosCuentaNumero,
                    tipo: tipoCuenta,
                  },
                  activa,
                });
              }
            }}
            disabled={updateMutation.isPending || confirmText.toLowerCase().trim() !== 'confirmar'}
            className="flex-1 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
          >
            {updateMutation.isPending ? 'Guardando...' : 'Confirmar Cambio'}
          </button>
        </div>
      </Modal>
    </div>
  );
}