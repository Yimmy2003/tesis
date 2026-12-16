import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { horarioService } from '../services/api';
import { useToast } from '../hooks/useToast';
import { Modal } from '../components/ui/Modal';
import { ConfirmModal } from '../components/ui/ConfirmModal';
import { Icon } from '../components/ui/Icon';
import type { Horario } from '../types';

const DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'] as const;
const DIA_FIELDS = ['lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo'] as const;
const DIA_ABREV = ['L', 'M', 'X', 'J', 'V', 'S', 'D'] as const;
const MAX_HORARIOS = 5;

interface FormState {
  hora: string;
  etiqueta: string;
  activo: boolean;
  dias: Record<string, boolean>;
}

const formVacio = (): FormState => ({
  hora: '',
  etiqueta: '',
  activo: true,
  dias: { lunes: true, martes: true, miercoles: true, jueves: true, viernes: true, sabado: false, domingo: false },
});

export function HorariosSection() {
  const { addToast } = useToast();
  const queryClient = useQueryClient();
  const [modalAbierto, setModalAbierto] = useState(false);
  const [editando, setEditando] = useState<Horario | null>(null);
  const [form, setForm] = useState<FormState>(formVacio());
  const [eliminando, setEliminando] = useState<Horario | null>(null);

  const { data: horarios = [], isLoading } = useQuery({
    queryKey: ['horarios'],
    queryFn: () => horarioService.getAll().then((r) => r.data),
  });

  const activos = horarios.filter((h) => h.activo).length;

  const invalidar = () => {
    queryClient.invalidateQueries({ queryKey: ['horarios'] });
    queryClient.invalidateQueries({ queryKey: ['asistencias'] });
    queryClient.invalidateQueries({ queryKey: ['deportistas'] });
  };

  interface ApiError {
    response?: {
      data?: {
        detail?: string;
        lunes?: string[];
        hora?: string[];
      };
    };
  }

  const guardarMutation = useMutation({
    mutationFn: (payload: Partial<Horario>) => {
      if (editando) return horarioService.update(editando.id, payload);
      return horarioService.create(payload as Omit<Horario, 'id' | 'dias_semana' | 'nombre'>);
    },
    onSuccess: () => {
      invalidar();
      setModalAbierto(false);
      addToast(editando ? 'Horario actualizado' : 'Horario creado', 'success');
    },
    onError: (err: ApiError) => {
      const detail = err?.response?.data?.detail || err?.response?.data?.lunes?.[0] || err?.response?.data?.hora?.[0];
      addToast(detail || 'Error al guardar el horario', 'error');
    },
  });

  const toggleEstadoMutation = useMutation({
    mutationFn: (h: Horario) => horarioService.update(h.id, { activo: !h.activo }),
    onSuccess: () => {
      invalidar();
      addToast('Estado actualizado', 'success');
    },
    onError: () => addToast('Error al actualizar el estado', 'error'),
  });

  const eliminarMutation = useMutation({
    mutationFn: (id: number) => horarioService.remove(id),
    onSuccess: () => {
      invalidar();
      setEliminando(null);
      addToast('Horario eliminado', 'success');
    },
    onError: (err: ApiError) => {
      setEliminando(null);
      const detail = err?.response?.data?.detail || err?.response?.data;
      addToast(typeof detail === 'string' ? detail : 'Error al eliminar el horario', 'error');
    },
  });

  const abrirNuevo = () => {
    setEditando(null);
    setForm(formVacio());
    setModalAbierto(true);
  };

  const abrirEditar = (h: Horario) => {
    setEditando(h);
    setForm({
      hora: h.hora.slice(0, 5),
      etiqueta: h.etiqueta || '',
      activo: h.activo,
      dias: DIA_FIELDS.reduce((acc, d) => ({ ...acc, [d]: h[d as keyof typeof h] }), {}),
    });
    setModalAbierto(true);
  };

  const toggleDia = (campo: string) => {
    setForm((prev) => ({ ...prev, dias: { ...prev.dias, [campo]: !prev.dias[campo] } }));
  };

  const enviarForm = () => {
    if (!form.hora) {
      addToast('Indicá una hora', 'error');
      return;
    }
    const diasSeleccionados = DIA_FIELDS.filter((d) => form.dias[d]);
    if (diasSeleccionados.length === 0) {
      addToast('Seleccioná al menos un día de la semana', 'error');
      return;
    }
    const payload: Partial<Horario> = {
      hora: form.hora,
      etiqueta: form.etiqueta,
      activo: form.activo,
    };
    DIA_FIELDS.forEach((d) => { (payload as Record<string, boolean>)[d] = form.dias[d]; });
    guardarMutation.mutate(payload);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-800">Horarios de Entrenamiento</h2>
          <p className="text-sm text-slate-500 mt-1">
            Los horarios son globales y aplican a todos los clubes.
          </p>
        </div>
        <button
          onClick={abrirNuevo}
          disabled={activos >= MAX_HORARIOS}
          className="px-4 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors text-sm font-medium flex items-center gap-2"
        >
          <Icon name="add-user" className="w-4 h-4" />
          Nuevo Horario
        </button>
      </div>

      <div className="bg-white p-4 rounded-lg shadow-sm border border-slate-200 flex items-center gap-3">
        <span className="text-slate-500 text-sm">Horarios activos:</span>
        <span className="font-semibold text-blue-600">{activos}/{MAX_HORARIOS}</span>
        <span className="text-xs text-slate-400">(sugerencia, no es un límite estricto)</span>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          <div className="h-28 bg-slate-100 rounded-lg animate-pulse" />
          <div className="h-28 bg-slate-100 rounded-lg animate-pulse" />
        </div>
      ) : horarios.length === 0 ? (
        <div className="bg-white p-12 rounded-lg shadow-sm border border-slate-200 text-center">
          <div className="text-slate-400 text-4xl mb-3">⏰</div>
          <p className="text-slate-500">No hay horarios configurados. Creá el primero.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {horarios.map((h) => (
            <div
              key={h.id}
              className={`bg-white rounded-lg shadow-sm border p-4 ${
                h.activo ? 'border-slate-200' : 'border-slate-200 opacity-70'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <div className={`w-14 h-14 rounded-xl flex items-center justify-center ${
                    h.activo ? 'bg-blue-100 text-blue-700' : 'bg-slate-100 text-slate-500'
                  }`}>
                    <Icon name="clock" className="w-7 h-7" />
                  </div>
                  <div>
                    <div className="text-lg font-bold text-slate-800">{h.hora.slice(0, 5)}</div>
                    <div className="text-sm text-slate-500">{h.etiqueta || 'Sin etiqueta'}</div>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => abrirEditar(h)}
                    className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                    title="Editar"
                  >
                    <Icon name="edit" className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setEliminando(h)}
                    className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                    title="Eliminar"
                  >
                    <Icon name="delete" className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap gap-1.5">
                {DIAS.map((dia, i) => {
                  const activoDia = h[DIA_FIELDS[i] as keyof typeof h];
                  return (
                    <span
                      key={dia}
                      title={dia}
                      className={`w-7 h-7 rounded-md flex items-center justify-center text-xs font-semibold ${
                        activoDia
                          ? 'bg-blue-600 text-white'
                          : 'bg-slate-100 text-slate-400'
                      }`}
                    >
                      {DIA_ABREV[i]}
                    </span>
                  );
                })}
              </div>

              <div className="mt-3 flex items-center justify-between">
                <span className={`text-xs font-medium px-2 py-1 rounded ${
                  h.activo ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-500'
                }`}>
                  <Icon name={h.activo ? 'check' : 'close'} className="w-3.5 h-3.5 inline mr-1" />
                  {h.activo ? 'Activo' : 'Inactivo'}
                </span>
                <button
                  onClick={() => toggleEstadoMutation.mutate(h)}
                  disabled={toggleEstadoMutation.isPending}
                  className={`text-xs font-medium px-3 py-1.5 rounded-lg transition-colors ${
                    h.activo
                      ? 'bg-amber-50 text-amber-700 hover:bg-amber-100'
                      : 'bg-green-50 text-green-700 hover:bg-green-100'
                  }`}
                >
                  {h.activo ? 'Desactivar' : 'Activar'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        show={modalAbierto}
        onClose={() => setModalAbierto(false)}
        title={editando ? 'Editar Horario' : 'Nuevo Horario'}
        size="md"
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Hora *</label>
              <input
                type="time"
                value={form.hora}
                onChange={(e) => setForm((p) => ({ ...p, hora: e.target.value }))}
                className="w-full p-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              {!form.hora && (
                <p className="text-xs text-red-500 mt-1">La hora es requerida</p>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Etiqueta</label>
              <input
                type="text"
                value={form.etiqueta}
                onChange={(e) => setForm((p) => ({ ...p, etiqueta: e.target.value }))}
                placeholder="Ej: Turno mañana"
                className="w-full p-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">
              Días de la semana *
            </label>
            <div className="flex gap-1.5">
              {DIAS.map((dia, i) => {
                const campo = DIA_FIELDS[i];
                const activoDia = form.dias[campo];
                return (
                  <button
                    key={campo}
                    type="button"
                    onClick={() => toggleDia(campo)}
                    title={dia}
                    className={`flex-1 py-2 rounded-lg text-sm font-semibold transition-colors ${
                      activoDia
                        ? 'bg-blue-600 text-white shadow-sm'
                        : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                    }`}
                  >
                    {DIA_ABREV[i]}
                  </button>
                );
              })}
            </div>
            {DIA_FIELDS.every((d) => !form.dias[d]) && (
              <p className="text-xs text-red-500 mt-1">Seleccioná al menos un día</p>
            )}
          </div>
        </div>

        <div className="flex gap-2 mt-6">
          <button
            onClick={() => setModalAbierto(false)}
            className="flex-1 py-2.5 bg-slate-200 text-slate-700 rounded-lg hover:bg-slate-300 transition-colors"
          >
            Cancelar
          </button>
          <button
            onClick={enviarForm}
            disabled={guardarMutation.isPending}
            className="flex-1 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
          >
            {guardarMutation.isPending ? 'Guardando...' : editando ? 'Guardar cambios' : 'Crear horario'}
          </button>
        </div>
      </Modal>

      <ConfirmModal
        show={!!eliminando}
        onClose={() => setEliminando(null)}
        onConfirm={() => eliminando && eliminarMutation.mutate(eliminando.id)}
        title="Eliminar horario"
        message={`Seguro que querés eliminar "${eliminando?.nombre || ''}"?`}
        warningText="Si el horario tiene asistencias asociadas no se podrá eliminar. En ese caso, desactívalo para conservar el historial."
        confirmLabel="Eliminar"
        variant="danger"
        isPending={eliminarMutation.isPending}
      />
    </div>
  );
}