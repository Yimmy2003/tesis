import { useState, useEffect } from 'react';
import { Modal } from './Modal';
import { Icon } from './Icon';

interface ConfirmModalProps {
  show: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  warningText?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'warning' | 'info';
  isPending?: boolean;
  requireConfirmationText?: boolean;
}

export function ConfirmModal({
  show,
  onClose,
  onConfirm,
  title,
  message,
  warningText,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  variant = 'danger',
  isPending = false,
  requireConfirmationText = true,
}: ConfirmModalProps) {
  const [confirmText, setConfirmText] = useState('');

  useEffect(() => {
    if (!show) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setConfirmText('');
    }
  }, [show]);

  const isConfirmed = !requireConfirmationText || confirmText.toLowerCase().trim() === 'confirmar';

  return (
    <Modal show={show} onClose={onClose} title={title}>
      <p className="text-slate-600 mb-2">{message}</p>

      {warningText && (
        <div className={`p-3 rounded-lg mb-4 ${
          variant === 'danger'
            ? 'bg-red-50 border border-red-200'
            : variant === 'warning'
            ? 'bg-amber-50 border border-amber-200'
            : 'bg-blue-50 border border-blue-200'
        }`}>
          <p className={`text-sm font-medium flex items-center gap-1 ${
            variant === 'danger' ? 'text-red-700' : variant === 'warning' ? 'text-amber-700' : 'text-blue-700'
          }`}>
            <Icon name="warning" className="w-4 h-4 shrink-0" />
            {warningText}
          </p>
        </div>
      )}

      {requireConfirmationText && (
        <>
          <p className="text-slate-600 mb-2 text-sm">
            Escribe <strong>"confirmar"</strong> para continuar:
          </p>
          <input
            type="text"
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
            placeholder="Escribe confirmar"
            className="w-full p-3 border border-slate-300 rounded-lg mb-4 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </>
      )}

      <div className="flex gap-2">
        <button
          onClick={onClose}
          className="flex-1 py-2.5 bg-slate-200 text-slate-700 rounded-lg hover:bg-slate-300 transition-colors"
        >
          {cancelLabel}
        </button>
        <button
          onClick={() => {
            if (isConfirmed) onConfirm();
          }}
          disabled={!isConfirmed || isPending}
          className={`flex-1 py-2.5 text-white rounded-lg disabled:opacity-50 transition-colors ${
            variant === 'danger'
              ? 'bg-red-600 hover:bg-red-700'
              : variant === 'warning'
              ? 'bg-amber-600 hover:bg-amber-700'
              : 'bg-blue-600 hover:bg-blue-700'
          }`}
        >
          {isPending ? 'Procesando...' : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
