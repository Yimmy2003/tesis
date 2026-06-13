import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { configPagoService } from '../services/api';
import { useToast } from '../hooks/useToast';
import { Icon } from '../components/ui/Icon';
import { Modal } from '../components/ui/Modal';
import { Skeleton } from '../components/ui/Skeleton';
import type { ConfigPago } from '../types';

export function ConfigPage() {
  const [monto, setMonto] = useState('');
  const [showConfirm, setShowConfirm] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const queryClient = useQueryClient();
  const { addToast } = useToast();

  const { data: config, isLoading } = useQuery({
    queryKey: ['config-pago'],
    queryFn: () => configPagoService.get().then((r) => r.data as ConfigPago),
  });

  const updateMutation = useMutation({
    mutationFn: (monto: number) => configPagoService.update({ monto_mensual: monto }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['config-pago'] });
      addToast('Monto mensual actualizado correctamente', 'success');
      setMonto('');
      setShowConfirm(false);
      setConfirmText('');
    },
    onError: () => addToast('Error al actualizar el monto', 'error'),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (monto) setShowConfirm(true);
  };

  if (isLoading) {
    return (
      <div className="max-w-md mx-auto space-y-4">
        <Skeleton className="h-8 w-48" />
        <div className="bg-white p-6 rounded-lg shadow-sm border border-slate-200 space-y-4">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto space-y-4">
      <h1 className="text-2xl font-bold text-slate-800">Configuración</h1>

      <div className="bg-white p-6 rounded-lg shadow-sm border border-slate-200">
        <div className="mb-4 p-4 bg-blue-50 rounded-lg flex items-center gap-3">
          <Icon name="info" className="w-5 h-5 text-blue-600 shrink-0" />
          <p className="text-sm text-blue-700">
            Monto mensual actual: <span className="font-bold text-lg">${config?.monto_mensual || 0}</span>
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Nuevo monto mensual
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

          <button
            type="submit"
            disabled={updateMutation.isPending || !monto}
            className="w-full py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
          >
            {updateMutation.isPending ? 'Guardando...' : 'Actualizar Monto'}
          </button>
        </form>
      </div>

      <Modal
        show={showConfirm}
        onClose={() => { setShowConfirm(false); setConfirmText(''); }}
        title="Confirmar cambio de monto"
      >
        <p className="text-slate-600 mb-2">
          ¿Estás seguro que quieres cambiar el monto mensual de{' '}
          <strong>${config?.monto_mensual || 0}</strong> a{' '}
          <strong>${parseFloat(monto).toFixed(2)}</strong>?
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
                updateMutation.mutate(parseFloat(monto));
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
