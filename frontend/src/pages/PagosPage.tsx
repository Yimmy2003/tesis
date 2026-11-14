import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { deportivoService, configPagoService, pagoHistorialService } from '../services/api';
import { useToast } from '../hooks/useToast';
import { useAuth } from '../hooks/useAuth';
import { downloadCSV } from '../utils/csv';
import { Icon } from '../components/ui/Icon';
import { AuthImage } from '../components/AuthImage';
import { Modal } from '../components/ui/Modal';
import { CardSkeleton, TableSkeleton } from '../components/ui/Skeleton';
import type { PagoNovatoResponse, ConfigPago, PagoHistorial, CobranzaResponse } from '../types';

interface PagoModalState {
  show: boolean;
  id: number;
  nombre: string;
  monto: number;
  mesCorrespondiente: string;
  metodo: 'efectivo' | 'transferencia';
  notas: string;
  numeroComprobante: string;
  comprobanteImagen: File | null;
}

const METODOS_PAGO = ['efectivo', 'transferencia'] as const;

const initialPagoModal: PagoModalState = {
  show: false, id: 0, nombre: '', monto: 0,
  mesCorrespondiente: '', metodo: 'efectivo', notas: '', numeroComprobante: '', comprobanteImagen: null,
};

const MESES_ES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

function formatMes(fecha: string): string {
  const [y, m] = fecha.split('-');
  return `${MESES_ES[parseInt(m, 10) - 1]} ${y}`;
}

function getMesesOptions(mesesAdeudados: string[]): { value: string; label: string }[] {
  return mesesAdeudados.map((m) => ({ value: m, label: formatMes(m) + ' (pendiente)' }));
}

export function PagosPage() {
  const [search, setSearch] = useState('');
  const queryClient = useQueryClient();
  const { addToast } = useToast();
  const { user } = useAuth();
  const isAdmin = user?.rol === 'admin';

  const [pagoModal, setPagoModal] = useState<PagoModalState>(initialPagoModal);
  const [historialDeportistaId, setHistorialDeportistaId] = useState<number | null>(null);
  const [imagenModal, setImagenModal] = useState<string | null>(null);

  const { data: response, isLoading } = useQuery({
    queryKey: ['deportistas-pagos'],
    queryFn: () => deportivoService.getAll({}).then((r) => r.data),
  });

  const { data: cobranza } = useQuery({
    queryKey: ['cobranza'],
    queryFn: () => pagoHistorialService.cobranza().then((r) => r.data as CobranzaResponse),
    enabled: isAdmin,
  });

  const { data: config } = useQuery({
    queryKey: ['config-pago'],
    queryFn: () => configPagoService.get().then((r) => r.data as ConfigPago),
  });

  const { data: historial } = useQuery({
    queryKey: ['historial-pagos', historialDeportistaId],
    queryFn: () => pagoHistorialService.getByDeportista(historialDeportistaId!).then((r) => r.data as PagoHistorial[]),
    enabled: historialDeportistaId !== null,
  });

  const { data: resumen } = useQuery({
    queryKey: ['resumen-financiero'],
    queryFn: () => pagoHistorialService.resumenFinanciero().then((r) => r.data),
  });

  const results = response && 'results' in response ? response.results : (Array.isArray(response) ? response : []);
  const deportistas = (results || []) as PagoNovatoResponse[];
  const totalDeportistas = response && 'count' in response ? response.count : deportistas.length;

  const registrarPagoMutation = useMutation({
    mutationFn: (data: { id: number; monto: number; mes_correspondiente: string; metodo: string; notas: string; numeroComprobante: string; comprobanteImagen: File | null }) =>
      deportivoService.pagar(data.id, {
        monto: data.monto,
        mes_correspondiente: data.mes_correspondiente,
        metodo_pago: data.metodo,
        notas: data.notas,
        numero_comprobante: data.numeroComprobante,
        comprobante_imagen: data.comprobanteImagen,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['deportistas-pagos'] });
      queryClient.invalidateQueries({ queryKey: ['cobranza'] });
      addToast('Pago registrado correctamente', 'success');
      setPagoModal(initialPagoModal);
    },
    onError: () => addToast('Error al registrar el pago', 'error'),
  });

  const anularMutation = useMutation({
    mutationFn: (data: { id: number; motivo: string }) =>
      pagoHistorialService.anular(data.id, data.motivo),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['historial-pagos'] });
      queryClient.invalidateQueries({ queryKey: ['deportistas-pagos'] });
      queryClient.invalidateQueries({ queryKey: ['cobranza'] });
      addToast('Pago anulado correctamente', 'success');
    },
    onError: () => addToast('Error al anular el pago', 'error'),
  });

  const handleExportCSV = () => {
    if (!deportistas.length) return;
    const data = deportistas.map((d) => ({
      Nombre: `${d.nombre} ${d.apellido}`,
      'Estado Pago': d.estado_pago ? 'Pagado' : 'Moroso',
      'Meses Adeudados': d.meses_adeudados_count > 0 ? d.meses_adeudados_count : 0,
      'Último Pago': d.ultimo_pago_fecha
        ? new Date(d.ultimo_pago_fecha).toLocaleDateString()
        : '',
      'Monto Último Pago': d.ultimo_pago_monto ? `$${d.ultimo_pago_monto}` : '',
      Novato: d.es_novato ? 'Sí' : 'No',
    }));
    downloadCSV(data, 'pagos_deportistas');
    addToast('CSV exportado correctamente', 'success');
  };

  const filtered = deportistas.filter((d) =>
    `${d.nombre} ${d.apellido}`.toLowerCase().includes(search.toLowerCase())
  );

  const morososPagina1 = deportistas.filter((d) => d.es_novato && d.meses_adeudados_count > 0).length;
  const stats =
    isAdmin && cobranza
      ? {
          total: totalDeportistas,
          pagados: Math.max(totalDeportistas - cobranza.count, 0),
          morosos: cobranza.count,
          cartera: `$${Number(cobranza.cartera_total).toLocaleString()}`,
        }
      : {
          total: totalDeportistas,
          pagados: deportistas.filter((d) => !d.es_novato || d.meses_adeudados_count === 0).length,
          morosos: morososPagina1,
          cartera: null as string | null,
        };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="h-8 w-24 bg-slate-200 rounded animate-pulse" />
          <div className="h-10 w-32 bg-slate-200 rounded animate-pulse" />
        </div>
        <CardSkeleton count={3} />
        <TableSkeleton rows={5} cols={4} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h1 className="text-xl sm:text-2xl font-bold text-slate-800">Pagos</h1>
        <button
          onClick={handleExportCSV}
          disabled={!deportistas.length}
          className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg text-sm hover:bg-green-700 disabled:opacity-50 transition-colors shrink-0"
        >
          <Icon name="csv" className="w-4 h-4" />
          Exportar CSV
        </button>
      </div>

      <div className={`grid grid-cols-1 ${stats.cartera !== null ? 'sm:grid-cols-4' : 'sm:grid-cols-3'} gap-4`}>
        <StatCard label="Total Deportistas" value={stats.total} />
        <StatCard label="Pagados" value={stats.pagados} color="green" />
        <StatCard label="Morosos" value={stats.morosos} color="red" />
        {stats.cartera !== null && <StatCard label="Cartera Total" value={stats.cartera} color="blue" />}
      </div>

      {resumen && (
        <div className="bg-white p-5 rounded-lg shadow-sm border border-slate-200">
          <h3 className="font-semibold text-slate-800 mb-3">Resumen Financiero</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
            <div className="p-4 bg-blue-50 rounded text-center">
              <div className="text-2xl font-bold text-blue-600">${resumen.semana.total.toLocaleString()}</div>
              <div className="text-xs text-slate-500">Esta semana</div>
              <div className="text-xs text-slate-400">{resumen.semana.cantidad} pagos</div>
            </div>
            <div className="p-4 bg-green-50 rounded text-center">
              <div className="text-2xl font-bold text-green-600">${resumen.mes.total.toLocaleString()}</div>
              <div className="text-xs text-slate-500">Este mes</div>
              <div className="text-xs text-slate-400">{resumen.mes.cantidad} pagos</div>
            </div>
            <div className="p-4 bg-slate-50 rounded text-center">
              <div className="text-2xl font-bold text-slate-700">${resumen.total_general.toLocaleString()}</div>
              <div className="text-xs text-slate-500">Últimos 12 meses</div>
            </div>
          </div>
          {resumen.por_metodo.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
              {resumen.por_metodo.map((m) => (
                <div key={m.metodo_pago} className="flex items-center justify-between p-3 bg-slate-50 rounded">
                  <span className="text-sm text-slate-600">{m.metodo_pago === 'efectivo' ? 'Efectivo' : 'Transferencia'}</span>
                  <span className="font-medium text-slate-800">${m.total.toLocaleString()} ({m.cantidad})</span>
                </div>
              ))}
            </div>
          )}
          {resumen.por_mes.length > 0 && (
            <div className="space-y-1">
              <h4 className="text-sm font-medium text-slate-600 mb-1">Por mes</h4>
              {resumen.por_mes.slice().reverse().map((item) => (
                <div key={item.mes} className="flex items-center justify-between text-sm py-1 border-b border-slate-100 last:border-0">
                  <span className="text-slate-600">{item.mes}</span>
                  <span className="font-medium text-slate-800">${item.total.toLocaleString()} ({item.cantidad} pagos)</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="relative">
        <Icon name="search" className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <input
          type="text"
          placeholder="Buscar deportista..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full pl-10 p-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>

      <div className="bg-white rounded-lg shadow-sm border border-slate-200 overflow-x-auto">
        <table className="w-full text-left min-w-[700px] hidden sm:table">
          <thead className="bg-slate-50">
            <tr>
              <th className="p-3 text-sm font-medium text-slate-600">Nombre</th>
              <th className="p-3 text-sm font-medium text-slate-600">Estado</th>
              <th className="p-3 text-sm font-medium text-slate-600">Meses Adeudados</th>
              <th className="p-3 text-sm font-medium text-slate-600">Último Pago</th>
              <th className="p-3 text-sm font-medium text-slate-600">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((d) => (
              <tr key={d.id} className="border-t border-slate-100 hover:bg-slate-50">
                <td className="p-3">
                  <div className="font-medium text-slate-800">{d.nombre} {d.apellido}</div>
                  {d.es_novato && <span className="text-xs text-green-600">Novato</span>}
                </td>
                <td className="p-3">
                  {!d.es_novato ? (
                    <span className="inline-flex items-center gap-1 px-2 py-1 bg-slate-100 text-slate-600 rounded text-sm font-medium">
                      <Icon name="check" className="w-3.5 h-3.5" />
                      Nadador
                    </span>
                  ) : d.meses_adeudados_count === 0 ? (
                    <span className="inline-flex items-center gap-1 px-2 py-1 bg-green-100 text-green-700 rounded text-sm font-medium">
                      <Icon name="check" className="w-3.5 h-3.5" />
                      Al día
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2 py-1 bg-red-100 text-red-700 rounded text-sm font-medium">
                      <Icon name="warning" className="w-3.5 h-3.5" />
                      Debe {d.meses_adeudados_count} mes{d.meses_adeudados_count !== 1 ? 'es' : ''}
                    </span>
                  )}
                </td>
                <td className="p-3">
                  {!d.es_novato ? (
                    <span className="text-sm text-slate-400">
                      {d.meses_adeudados_count > 0
                        ? `Histórico: ${d.meses_adeudados_count} mes${d.meses_adeudados_count !== 1 ? 'es' : ''}`
                        : '—'}
                    </span>
                  ) : d.meses_adeudados_count > 0 ? (
                    <div className="text-sm">
                      <span className="inline-flex items-center gap-1 px-2 py-1 bg-amber-100 text-amber-700 rounded font-medium">
                        {d.meses_adeudados_count} mes{d.meses_adeudados_count !== 1 ? 'es' : ''}
                      </span>
                      <span className="text-xs text-slate-500 ml-1">
                        ({d.meses_adeudados.slice(0, 3).map(formatMes).join(', ')}{d.meses_adeudados.length > 3 ? '...' : ''})
                      </span>
                    </div>
                  ) : (
                    <span className="text-sm text-green-600 font-medium">Al día</span>
                  )}
                </td>
                <td className="p-3 text-sm text-slate-600">
                  {d.ultimo_pago_fecha
                    ? `${new Date(d.ultimo_pago_fecha).toLocaleDateString()} - $${d.ultimo_pago_monto}`
                    : '—'}
                </td>
                <td className="p-3">
                  <div className="flex flex-col sm:flex-row gap-1 sm:gap-2">
                    {d.es_novato && d.meses_adeudados.length > 0 && (
                      <button
                        onClick={() =>
                          setPagoModal({
                            show: true, id: d.id, nombre: `${d.nombre} ${d.apellido}`,
                            monto: Number(config?.monto_mensual) || 0,
                            mesCorrespondiente: d.meses_adeudados[0],
                            metodo: 'efectivo',
                            notas: '',
                            numeroComprobante: '', comprobanteImagen: null,
                          })
                        }
                        disabled={registrarPagoMutation.isPending || !config}
                        className="flex items-center gap-1.5 px-3 py-2 bg-blue-600 text-white rounded text-sm hover:bg-blue-700 disabled:opacity-50 transition-colors"
                      >
                        <Icon name="money" className="w-4 h-4" />
                        Registrar Pago
                      </button>
                    )}
                    <button
                      onClick={() => setHistorialDeportistaId(d.id)}
                      className="flex items-center gap-1.5 px-3 py-2 bg-slate-100 text-slate-700 rounded text-sm hover:bg-slate-200 transition-colors"
                    >
                      <Icon name="history" className="w-4 h-4" />
                      Historial
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="sm:hidden divide-y divide-slate-100">
          {filtered.map((d) => (
            <div key={d.id} className="p-4 space-y-2">
              <div className="flex items-start justify-between">
                <div>
                  <div className="font-medium text-slate-800">{d.nombre} {d.apellido}</div>
                  {d.es_novato && <span className="text-xs text-green-600">Novato</span>}
                </div>
                {!d.es_novato ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-slate-100 text-slate-600 rounded text-xs font-medium">
                    Nadador
                  </span>
                ) : d.meses_adeudados_count === 0 ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-green-100 text-green-700 rounded text-xs font-medium">
                    Al día
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-red-100 text-red-700 rounded text-xs font-medium">
                    Debe {d.meses_adeudados_count} mes{d.meses_adeudados_count !== 1 ? 'es' : ''}
                  </span>
                )}
              </div>
              {d.es_novato && d.meses_adeudados_count > 0 && (
                <div className="text-xs text-amber-700 bg-amber-50 rounded px-2 py-1">
                  Debe {d.meses_adeudados_count} mes{d.meses_adeudados_count !== 1 ? 'es' : ''} ({d.meses_adeudados.slice(0, 2).map(formatMes).join(', ')}{d.meses_adeudados.length > 2 ? '...' : ''})
                </div>
              )}
              {d.ultimo_pago_fecha && (
                <div className="text-xs text-slate-500">
                  Último pago: {new Date(d.ultimo_pago_fecha).toLocaleDateString()} - ${d.ultimo_pago_monto}
                </div>
              )}
              <div className="flex flex-wrap gap-2 pt-1">
                {d.es_novato && d.meses_adeudados.length > 0 && (
                  <button
                    onClick={() =>
                      setPagoModal({
                        show: true, id: d.id, nombre: `${d.nombre} ${d.apellido}`,
                        monto: Number(config?.monto_mensual) || 0,
                        mesCorrespondiente: d.meses_adeudados[0],
                        metodo: 'efectivo',
                        notas: '',
                        numeroComprobante: '', comprobanteImagen: null,
                      })
                    }
                    disabled={registrarPagoMutation.isPending || !config}
                    className="flex items-center gap-1.5 px-3 py-2 bg-blue-600 text-white rounded text-sm hover:bg-blue-700 disabled:opacity-50 transition-colors"
                  >
                    <Icon name="money" className="w-4 h-4" />
                    Registrar Pago
                  </button>
                )}
                <button
                  onClick={() => setHistorialDeportistaId(d.id)}
                  className="flex items-center gap-1.5 px-3 py-2 bg-slate-100 text-slate-700 rounded text-sm hover:bg-slate-200 transition-colors"
                >
                  <Icon name="history" className="w-4 h-4" />
                  Historial
                </button>
              </div>
            </div>
          ))}
        </div>

        {filtered.length === 0 && (
          <div className="p-8 text-center text-slate-500">
            {search ? 'No hay resultados' : 'No hay deportistas registrados'}
          </div>
        )}
      </div>

      <Modal
        show={historialDeportistaId !== null}
        onClose={() => setHistorialDeportistaId(null)}
        title="Historial de Pagos"
        size="lg"
      >
        {!historial || historial.length === 0 ? (
          <div className="text-center py-8 text-slate-500">Sin pagos registrados</div>
        ) : (
          <div className="overflow-y-auto space-y-3">
            {[...historial].reverse().map((p) => (
              <div key={p.id} className={`p-4 rounded-lg border ${p.anulado ? 'bg-red-50 border-red-200' : 'bg-slate-50 border-slate-200'}`}>
                <div className="flex items-start justify-between">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className={`text-lg font-bold ${p.anulado ? 'text-red-400 line-through' : 'text-slate-800'}`}>${p.monto}</span>
                      {p.anulado ? (
                        <span className="px-2 py-0.5 rounded text-xs font-medium bg-red-100 text-red-700">Anulado</span>
                      ) : (
                        <span className={`px-2 py-0.5 rounded text-xs font-medium inline-flex items-center gap-1 ${
                          p.metodo_pago === 'transferencia'
                            ? 'bg-blue-100 text-blue-700'
                            : 'bg-green-100 text-green-700'
                        }`}>
                          <Icon name={p.metodo_pago === 'transferencia' ? 'bank' : 'money'} className="w-3 h-3" />
                          {p.metodo_pago === 'transferencia' ? 'Transferencia' : 'Efectivo'}
                        </span>
                      )}
                    </div>
                    {p.mes_correspondiente && (
                      <p className="text-sm font-medium text-slate-700">
                        Mes: {formatMes(p.mes_correspondiente)}
                      </p>
                    )}
                    <p className="text-sm text-slate-500">
                      {new Date(p.fecha_pago).toLocaleString()}
                    </p>
                    {p.numero_comprobante && (
                      <p className="text-sm text-slate-600">
                        <span className="font-medium">Comprobante:</span> {p.numero_comprobante}
                      </p>
                    )}
                    {p.notas && (
                      <p className="text-sm text-slate-500">{p.notas}</p>
                    )}
                    {p.anulado && (
                      <p className="text-sm text-red-600 font-medium">Motivo anulación: {p.motivo_anulacion}</p>
                    )}
                    {p.anulado && (
                      <p className="text-xs text-red-400 font-medium">
                        Anulado por {p.anulado_por_nombre || '—'} el {p.fecha_anulacion ? new Date(p.fecha_anulacion).toLocaleString() : '—'}
                      </p>
                    )}
                  </div>
                  <div className="flex items-start gap-2 shrink-0 ml-4">
                    {p.comprobante_imagen && (
                      <button onClick={() => setImagenModal(p.comprobante_imagen)} className="shrink-0">
                        <AuthImage
                          src={p.comprobante_imagen}
                          alt="Comprobante"
                          className="w-16 h-16 object-cover rounded-lg border border-slate-300 hover:opacity-80 transition-opacity cursor-pointer"
                          fallback={
                            <div className="w-16 h-16 rounded-lg border border-slate-300 bg-slate-100 flex items-center justify-center">
                              <Icon name="document" className="w-6 h-6 text-slate-400" />
                            </div>
                          }
                        />
                      </button>
                    )}
                    {!p.anulado && isAdmin && (
                      <button
                        onClick={() => {
                          const motivo = prompt('Motivo de anulación:');
                          if (motivo !== null) {
                            anularMutation.mutate({ id: p.id, motivo });
                          }
                        }}
                        className="text-red-600 text-xs hover:underline mt-1"
                      >
                        Anular
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Modal>

      {imagenModal && (
        <div
          className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-[60] cursor-pointer"
          onClick={() => setImagenModal(null)}
        >
          <AuthImage
            src={imagenModal}
            alt="Comprobante"
            className="max-w-full max-h-[90vh] object-contain rounded-lg"
            fallback={
              <div className="px-8 py-12 rounded-lg bg-slate-800 text-slate-300">
                No se pudo cargar el comprobante
              </div>
            }
          />
        </div>
      )}

      <Modal
        show={pagoModal.show}
        onClose={() => setPagoModal(initialPagoModal)}
        title="Registrar Pago"
      >
        <p className="text-slate-600 mb-4">
          Cobrar a <strong>{pagoModal.nombre}</strong>
        </p>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Monto</label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={pagoModal.monto}
              onChange={(e) => setPagoModal({ ...pagoModal, monto: parseFloat(e.target.value) || 0 })}
              className="w-full p-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            {config && pagoModal.monto > 0 && Math.abs(pagoModal.monto - Number(config.monto_mensual)) > 0.004 && (
              <p className="text-xs text-amber-600 mt-1">
                La mensualidad vigente es de $ {config.monto_mensual}. El monto debe coincidir exactamente.
              </p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Mes que cubre este pago</label>
            <select
              value={pagoModal.mesCorrespondiente}
              onChange={(e) => setPagoModal({ ...pagoModal, mesCorrespondiente: e.target.value })}
              className="w-full p-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">Seleccionar mes...</option>
              {(() => {
                const deportista = deportistas.find((d) => d.id === pagoModal.id);
                const opts = deportista ? getMesesOptions(deportista.meses_adeudados) : [];
                return opts.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ));
              })()}
            </select>
            {pagoModal.mesCorrespondiente && (
              <p className="text-xs text-slate-500 mt-1">
                Este pago quedará registrado para {formatMes(pagoModal.mesCorrespondiente)}
              </p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Método de pago</label>
            <select
              value={pagoModal.metodo}
              onChange={(e) => setPagoModal({
                ...pagoModal, metodo: e.target.value as 'efectivo' | 'transferencia',
                numeroComprobante: '', comprobanteImagen: null,
              })}
              className="w-full p-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {METODOS_PAGO.map((m) => (
                <option key={m} value={m}>
                  {m === 'efectivo' ? 'Efectivo' : 'Transferencia'}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Notas <span className="text-slate-400">(opcional)</span>
            </label>
            <textarea
              value={pagoModal.notas}
              onChange={(e) => setPagoModal({ ...pagoModal, notas: e.target.value })}
              className="w-full p-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              rows={2}
              placeholder="Ej: Pago correspondiente a enero 2026"
            />
          </div>

          {pagoModal.metodo === 'transferencia' && (
            <div className="space-y-4 p-4 bg-blue-50 rounded-lg border border-blue-200">
              <p className="text-sm font-medium text-blue-700 flex items-center gap-1">
                <Icon name="info" className="w-4 h-4" />
                Datos de la transferencia
              </p>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Número de comprobante <span className="text-slate-400">(opcional)</span>
                </label>
                <input
                  type="text"
                  value={pagoModal.numeroComprobante}
                  onChange={(e) => setPagoModal({ ...pagoModal, numeroComprobante: e.target.value })}
                  className="w-full p-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Ej: REF-123456"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Imagen del comprobante <span className="text-slate-400">(opcional)</span>
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0] || null;
                    setPagoModal({ ...pagoModal, comprobanteImagen: file });
                  }}
                  className="w-full text-sm text-slate-600 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-medium file:bg-blue-100 file:text-blue-700 hover:file:bg-blue-200"
                />
                {pagoModal.comprobanteImagen && (
                  <p className="text-xs text-green-600 mt-1">
                    ✓ {pagoModal.comprobanteImagen.name}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="flex gap-2 mt-6">
          <button
            onClick={() => setPagoModal(initialPagoModal)}
            className="flex-1 py-2 bg-slate-200 text-slate-700 rounded-lg hover:bg-slate-300 transition-colors"
          >
            Cancelar
          </button>
          <button
            onClick={() =>
              registrarPagoMutation.mutate({
                id: pagoModal.id,
                monto: pagoModal.monto,
                mes_correspondiente: pagoModal.mesCorrespondiente,
                metodo: pagoModal.metodo,
                notas: pagoModal.notas,
                numeroComprobante: pagoModal.numeroComprobante,
                comprobanteImagen: pagoModal.comprobanteImagen,
              })
            }
            disabled={registrarPagoMutation.isPending || pagoModal.monto <= 0 || !pagoModal.mesCorrespondiente || (config ? Math.abs(pagoModal.monto - Number(config.monto_mensual)) > 0.004 : true)}
            className="flex-1 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
          >
            {registrarPagoMutation.isPending ? 'Procesando...' : 'Confirmar Pago'}
          </button>
        </div>
      </Modal>
    </div>
  );
}

function StatCard({ label, value, color = 'slate' }: { label: string; value: number | string; color?: string }) {
  const colorClasses: Record<string, string> = {
    slate: 'text-slate-800',
    green: 'text-green-600',
    red: 'text-red-600',
    blue: 'text-blue-600',
  };
  return (
    <div className="bg-white p-4 rounded-lg shadow-sm border border-slate-200 text-center">
      <div className={`text-3xl font-bold ${colorClasses[color] || colorClasses.slate}`}>{value}</div>
      <div className="text-slate-500 text-sm">{label}</div>
    </div>
  );
}
