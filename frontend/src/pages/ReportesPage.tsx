import { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { reporteService, clubService, eventoService } from '../services/api';
import { useToast } from '../hooks/useToast';
import type { ReporteRecaudacion, ReporteInscripciones, ReporteAsistencia, Club, Evento, FiltrosReporte } from '../types';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  PieChart, Pie, Cell, ResponsiveContainer
} from 'recharts';

type TabType = 'recaudacion' | 'inscripciones' | 'asistencia';

export function ReportesPage() {
  const [activeTab, setActiveTab] = useState<TabType>('recaudacion');
  const [showFilters, setShowFilters] = useState(false);
  const { addToast } = useToast();

  // Filtros comunes
  const [fechaDesde, setFechaDesde] = useState<string>('');
  const [fechaHasta, setFechaHasta] = useState<string>('');
  const [clubId, setClubId] = useState<number | ''>('');

  // Filtros específicos recaudación
  const [metodoPago, setMetodoPago] = useState<string>('');
  const [categoriaRec, setCategoriaRec] = useState<string>('');
  const [estadoPago, setEstadoPago] = useState<string>('');

  // Filtros específicos inscripciones
  const [competenciaId, setCompetenciaId] = useState<number | ''>(''); // evento
  const [categoriaIns, setCategoriaIns] = useState<string>('');
  const [estadoIns, setEstadoIns] = useState<string>('');

  const { data: clubes = [] } = useQuery({
    queryKey: ['clubes', 'activos'],
    queryFn: () => clubService.getActivos().then((r) => r.data as Club[]),
  });

  const { data: competencias = [] } = useQuery({
    queryKey: ['eventos', 'all'],
    queryFn: () => eventoService.getAll({}).then((r) => r.data as Evento[]),
  });

  // Reporte Recaudación
  const filtrosRecaudacion: FiltrosReporte = {
    fecha_desde: fechaDesde || undefined,
    fecha_hasta: fechaHasta || undefined,
    club: clubId || undefined,
    metodo_pago: metodoPago || undefined,
    categoria: categoriaRec || undefined,
    estado_pago: estadoPago || undefined,
  };

  const { data: recaudacion, isLoading: loadingRecaudacion, refetch: refetchRecaudacion } = useQuery({
    queryKey: ['reportes', 'recaudacion', filtrosRecaudacion],
    queryFn: () => reporteService.recaudacion(filtrosRecaudacion).then((r) => r.data as ReporteRecaudacion),
  });

  // Reporte Inscripciones
  const filtrosInscripciones: FiltrosReporte = {
    fecha_desde: fechaDesde || undefined,
    fecha_hasta: fechaHasta || undefined,
    club: clubId || undefined,
    competencia: competenciaId || undefined,
    categoria: categoriaIns || undefined,
    estado: estadoIns || undefined,
  };

  const { data: inscripciones, isLoading: loadingInscripciones, refetch: refetchInscripciones } = useQuery({
    queryKey: ['reportes', 'inscripciones', filtrosInscripciones],
    queryFn: () => reporteService.inscripciones(filtrosInscripciones).then((r) => r.data as ReporteInscripciones),
  });

  // Reporte Asistencia
  const filtrosAsistencia: FiltrosReporte = {
    fecha_desde: fechaDesde || undefined,
    fecha_hasta: fechaHasta || undefined,
    club: clubId || undefined,
  };

  const { data: asistencia, isLoading: loadingAsistencia, refetch: refetchAsistencia } = useQuery({
    queryKey: ['reportes', 'asistencia', filtrosAsistencia],
    queryFn: () => reporteService.asistencia(filtrosAsistencia).then((r) => r.data as ReporteAsistencia),
  });

  // Export mutations
  const exportExcelRecaudacion = useMutation({
    mutationFn: () => reporteService.exportExcelRecaudacion(filtrosRecaudacion),
    onSuccess: (blob) => {
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `recaudacion_${new Date().toISOString().split('T')[0]}.xlsx`;
      a.click();
      window.URL.revokeObjectURL(url);
      addToast('Excel exportado correctamente', 'success');
    },
    onError: () => addToast('Error al exportar Excel', 'error'),
  });

  const exportPdfRecaudacion = useMutation({
    mutationFn: () => reporteService.exportPdfRecaudacion(filtrosRecaudacion),
    onSuccess: (blob) => {
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `recaudacion_${new Date().toISOString().split('T')[0]}.pdf`;
      a.click();
      window.URL.revokeObjectURL(url);
      addToast('PDF exportado correctamente', 'success');
    },
    onError: () => addToast('Error al exportar PDF', 'error'),
  });

  const exportExcelInscripciones = useMutation({
    mutationFn: () => reporteService.exportExcelInscripciones(filtrosInscripciones),
    onSuccess: (blob) => {
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `inscripciones_${new Date().toISOString().split('T')[0]}.xlsx`;
      a.click();
      window.URL.revokeObjectURL(url);
      addToast('Excel exportado correctamente', 'success');
    },
    onError: () => addToast('Error al exportar Excel', 'error'),
  });

  const exportPdfInscripciones = useMutation({
    mutationFn: () => reporteService.exportPdfInscripciones(filtrosInscripciones),
    onSuccess: (blob) => {
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `inscripciones_${new Date().toISOString().split('T')[0]}.pdf`;
      a.click();
      window.URL.revokeObjectURL(url);
      addToast('PDF exportado correctamente', 'success');
    },
    onError: () => addToast('Error al exportar PDF', 'error'),
  });

  const exportExcelAsistencia = useMutation({
    mutationFn: () => reporteService.exportExcelAsistencia(filtrosAsistencia),
    onSuccess: (blob) => {
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `asistencia_${new Date().toISOString().split('T')[0]}.xlsx`;
      a.click();
      window.URL.revokeObjectURL(url);
      addToast('Excel exportado correctamente', 'success');
    },
    onError: () => addToast('Error al exportar Excel', 'error'),
  });

  const exportPdfAsistencia = useMutation({
    mutationFn: () => reporteService.exportPdfAsistencia(filtrosAsistencia),
    onSuccess: (blob) => {
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `asistencia_${new Date().toISOString().split('T')[0]}.pdf`;
      a.click();
      window.URL.revokeObjectURL(url);
      addToast('PDF exportado correctamente', 'success');
    },
    onError: () => addToast('Error al exportar PDF', 'error'),
  });

  const handleApplyFilters = () => {
    refetchRecaudacion();
    refetchInscripciones();
    refetchAsistencia();
    setShowFilters(false);
  };

  const handleClearFilters = () => {
    setFechaDesde('');
    setFechaHasta('');
    setClubId('');
    setMetodoPago('');
    setCategoriaRec('');
    setEstadoPago('');
    setCompetenciaId('');
    setCategoriaIns('');
    setEstadoIns('');
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Reportes</h1>
          <p className="text-slate-500 mt-1">Visualiza y exporta reportes de recaudación e inscripciones</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex bg-slate-100 rounded-lg p-1 max-w-xl">
        <button
          role="tab"
          aria-selected={activeTab === 'recaudacion'}
          onClick={() => setActiveTab('recaudacion')}
          className={`flex-1 py-2.5 rounded-md text-sm font-medium transition-colors ${
            activeTab === 'recaudacion'
              ? 'bg-white text-blue-600 shadow-sm'
              : 'text-slate-600 hover:text-slate-800'
          }`}
        >
          📊 Recaudación
        </button>
        <button
          role="tab"
          aria-selected={activeTab === 'inscripciones'}
          onClick={() => setActiveTab('inscripciones')}
          className={`flex-1 py-2.5 rounded-md text-sm font-medium transition-colors ${
            activeTab === 'inscripciones'
              ? 'bg-white text-blue-600 shadow-sm'
              : 'text-slate-600 hover:text-slate-800'
          }`}
        >
          📝 Inscripciones
        </button>
        <button
          role="tab"
          aria-selected={activeTab === 'asistencia'}
          onClick={() => setActiveTab('asistencia')}
          className={`flex-1 py-2.5 rounded-md text-sm font-medium transition-colors ${
            activeTab === 'asistencia'
              ? 'bg-white text-blue-600 shadow-sm'
              : 'text-slate-600 hover:text-slate-800'
          }`}
        >
          📅 Asistencia
        </button>
      </div>

      {/* Filtros colapsables */}
      <div className="bg-white rounded-lg shadow-sm border border-slate-200">
        <button
          onClick={() => setShowFilters(!showFilters)}
          className="w-full p-4 flex items-center justify-between"
        >
          <span className="font-medium text-slate-800 flex items-center gap-2">
            <svg className="w-5 h-5 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
            </svg>
            Filtros
          </span>
          <svg className={`w-5 h-5 text-slate-500 transition-transform ${showFilters ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </button>

        {showFilters && (
          <div className="border-t border-slate-200 p-4 space-y-4">
            {/* Filtros comunes */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Desde</label>
                <input
                  type="date"
                  value={fechaDesde}
                  onChange={(e) => setFechaDesde(e.target.value)}
                  min="2020-01-01"
                  max={new Date().toISOString().slice(0, 10)}
                  className="w-full p-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Hasta</label>
                <input
                  type="date"
                  value={fechaHasta}
                  onChange={(e) => setFechaHasta(e.target.value)}
                  min="2020-01-01"
                  max={new Date().toISOString().slice(0, 10)}
                  className="w-full p-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Club</label>
                <select
                  value={clubId}
                  onChange={(e) => setClubId(e.target.value ? Number(e.target.value) : '')}
                  className="w-full p-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Todos los clubes</option>
                  {clubes.map((c) => (
                    <option key={c.id} value={c.id}>{c.nombre}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Filtros específicos por tab */}
            {activeTab === 'recaudacion' && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Método de Pago</label>
                  <select
                    value={metodoPago}
                    onChange={(e) => setMetodoPago(e.target.value)}
                    className="w-full p-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">Todos</option>
                    <option value="efectivo">Efectivo</option>
                    <option value="transferencia">Transferencia</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Categoría</label>
                  <select
                    value={categoriaRec}
                    onChange={(e) => setCategoriaRec(e.target.value)}
                    className="w-full p-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">Todas</option>
                    <option value="menor">Menor</option>
                    <option value="6">6</option>
                    <option value="7">7</option>
                    <option value="8">8</option>
                    <option value="9">9</option>
                    <option value="10">10</option>
                    <option value="11">11</option>
                    <option value="12">12</option>
                    <option value="13-14">13-14</option>
                    <option value="15-17">15-17</option>
                    <option value="18-24">18-24</option>
                    <option value="25+">25+</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Estado Pago</label>
                  <select
                    value={estadoPago}
                    onChange={(e) => setEstadoPago(e.target.value)}
                    className="w-full p-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">Todos</option>
                    <option value="PAGADO">Pagado</option>
                    <option value="MOROSO">Moroso</option>
                  </select>
                </div>
              </div>
            )}

            {activeTab === 'inscripciones' && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Evento</label>
                  <select
                    value={competenciaId}
                    onChange={(e) => setCompetenciaId(e.target.value ? Number(e.target.value) : '')}
                    className="w-full p-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">Todas</option>
                    {competencias.map((c) => (
                      <option key={c.id} value={c.id}>{c.nombre} ({new Date(c.fecha_inicio).toLocaleDateString()})</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Categoría</label>
                  <select
                    value={categoriaIns}
                    onChange={(e) => setCategoriaIns(e.target.value)}
                    className="w-full p-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">Todas</option>
                    <option value="menor">Menor</option>
                    <option value="6">6</option>
                    <option value="7">7</option>
                    <option value="8">8</option>
                    <option value="9">9</option>
                    <option value="10">10</option>
                    <option value="11">11</option>
                    <option value="12">12</option>
                    <option value="13-14">13-14</option>
                    <option value="15-17">15-17</option>
                    <option value="18-24">18-24</option>
                    <option value="25+">25+</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Estado</label>
                  <select
                    value={estadoIns}
                    onChange={(e) => setEstadoIns(e.target.value)}
                    className="w-full p-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">Todos</option>
                    <option value="COMPLETADO">Completado</option>
                    <option value="DESQUALIFICADO">Descalificado</option>
                    <option value="PENDIENTE">Pendiente</option>
                  </select>
                </div>
              </div>
            )}

            {activeTab === 'asistencia' && (
              <p className="text-sm text-slate-500">Usa el rango de fechas y el club para filtrar la asistencia.</p>
            )}

            <div className="flex gap-2 pt-2">
              <button
                onClick={handleApplyFilters}
                className="flex-1 bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700 transition-colors"
              >
                Aplicar Filtros
              </button>
              <button
                onClick={handleClearFilters}
                className="flex-1 bg-slate-200 text-slate-700 py-2 rounded-lg hover:bg-slate-300 transition-colors"
              >
                Limpiar
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Contenido del reporte */}
      {activeTab === 'recaudacion' && (
        <ReporteRecaudacionView
          data={recaudacion}
          loading={loadingRecaudacion}
          onExportExcel={exportExcelRecaudacion.mutate}
          onExportPdf={exportPdfRecaudacion.mutate}
          exportingExcel={exportExcelRecaudacion.isPending}
          exportingPdf={exportPdfRecaudacion.isPending}
        />
      )}

      {activeTab === 'inscripciones' && (
        <ReporteInscripcionesView
          data={inscripciones}
          loading={loadingInscripciones}
          onExportExcel={exportExcelInscripciones.mutate}
          onExportPdf={exportPdfInscripciones.mutate}
          exportingExcel={exportExcelInscripciones.isPending}
          exportingPdf={exportPdfInscripciones.isPending}
        />
      )}

      {activeTab === 'asistencia' && (
        <ReporteAsistenciaView
          data={asistencia}
          loading={loadingAsistencia}
          onExportExcel={exportExcelAsistencia.mutate}
          onExportPdf={exportPdfAsistencia.mutate}
          exportingExcel={exportExcelAsistencia.isPending}
          exportingPdf={exportPdfAsistencia.isPending}
        />
      )}
    </div>
  );
}

function ReporteRecaudacionView({
  data,
  loading,
  onExportExcel,
  onExportPdf,
  exportingExcel,
  exportingPdf,
}: {
  data: ReporteRecaudacion | undefined;
  loading: boolean;
  onExportExcel: () => void;
  onExportPdf: () => void;
  exportingExcel: boolean;
  exportingPdf: boolean;
}) {
  if (loading) return <div className="text-center py-8 text-slate-500">Cargando reporte...</div>;
  if (!data) return <div className="text-center py-8 text-slate-500">No hay datos</div>;

  const COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899', '#06B6D4', '#84CC16'];

  return (
    <div className="space-y-6">
      {/* Resumen */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Recaudado" value={`$${Number(data.resumen.total_general).toLocaleString()}`} color="blue" />
        <StatCard label="Cantidad Pagos" value={data.resumen.cantidad_general} color="green" />
        <StatCard label="Tarifa Mensual" value={`$${data.resumen.tarifa_mensual}`} color="purple" />
        <StatCard label="Día Límite" value={data.resumen.dia_limite_pagos} color="orange" />
      </div>

      {/* Export buttons */}
      <div className="flex gap-2">
        <button
          onClick={onExportExcel}
          disabled={exportingExcel}
          className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 transition-colors"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
          {exportingExcel ? 'Exportando...' : 'Exportar Excel'}
        </button>
        <button
          onClick={onExportPdf}
          disabled={exportingPdf}
          className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50 transition-colors"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v13a2 2 0 002 2z" /></svg>
          {exportingPdf ? 'Exportando...' : 'Exportar PDF'}
        </button>
      </div>

      {/* Gráficos */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-lg shadow-sm border border-slate-200">
          <h3 className="font-semibold text-slate-800 mb-4">Recaudación por Mes</h3>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={data.por_mes} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis type="number" />
              <YAxis dataKey="mes" type="category" width={80} />
              <Tooltip formatter={(value) => [`$${Number(value ?? 0).toLocaleString()}`, 'Total']} />
              <Legend />
              <Bar dataKey="total" name="Total" fill="#3B82F6" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-white p-6 rounded-lg shadow-sm border border-slate-200">
          <h3 className="font-semibold text-slate-800 mb-4">Por Método de Pago</h3>
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie
                data={data.por_metodo.map((item, i) => ({
                  ...item,
                  metodo: item.metodo === 'efectivo' ? 'Efectivo' : 'Transferencia',
                  fill: COLORS[i % COLORS.length],
                }))}
                cx="50%"
                cy="50%"
                innerRadius={60}
                outerRadius={100}
                paddingAngle={2}
                dataKey="total"
                nameKey="metodo"
                label={({ payload }) => `${payload.metodo}: $${Number(payload.total).toLocaleString()}`}
              >
                {data.por_metodo.map((_, i) => (
                  <Cell key={`cell-${i}`} fill={COLORS[i % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip formatter={(value) => `$${Number(value ?? 0).toLocaleString()}`} />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Tablas detalladas */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-lg shadow-sm border border-slate-200 lg:col-span-2">
          <h3 className="font-semibold text-slate-800 mb-4">Por Club</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50"><th className="p-2 text-left">Club</th><th className="p-2 text-right">Total</th><th className="p-2 text-center">Cantidad</th></tr>
              </thead>
              <tbody>
                {data.por_club.map((item) => (
                  <tr key={item.club_id} className="border-t border-slate-100">
                    <td className="p-2">{item.club_nombre}</td>
                    <td className="p-2 text-right font-medium">${Number(item.total).toLocaleString()}</td>
                    <td className="p-2 text-center">{item.cantidad}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white p-6 rounded-lg shadow-sm border border-slate-200">
          <h3 className="font-semibold text-slate-800 mb-4">Por Categoría</h3>
          <div className="space-y-2">
            {data.por_categoria.map((item) => (
              <div key={item.categoria} className="flex justify-between p-2 bg-slate-50 rounded">
                <span className="font-medium">{item.categoria}</span>
                <span>${Number(item.total).toLocaleString()} ({item.cantidad})</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Detalle */}
      <div className="bg-white p-6 rounded-lg shadow-sm border border-slate-200">
        <h3 className="font-semibold text-slate-800 mb-4">Detalle de Pagos (primeros 1000)</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50">
                <th className="p-2 text-left">ID</th>
                <th className="p-2 text-left">Deportista</th>
                <th className="p-2 text-left">Club</th>
                <th className="p-2 text-right">Monto</th>
                <th className="p-2 text-left">Fecha</th>
                <th className="p-2 text-left">Mes</th>
                <th className="p-2 text-left">Método</th>
                <th className="p-2 text-left">Registrado por</th>
              </tr>
            </thead>
            <tbody>
              {data.detalle.map((item) => (
                <tr key={item.id} className="border-t border-slate-100 hover:bg-slate-50">
                  <td className="p-2">{item.id}</td>
                  <td className="p-2 font-medium">{item.Deportista__persona__nombre} {item.Deportista__persona__apellido}</td>
                  <td className="p-2">{item.Deportista__club__nombre || 'Sin club'}</td>
                  <td className="p-2 text-right font-mono">${Number(item.monto).toLocaleString()}</td>
                  <td className="p-2">{new Date(item.fecha_pago).toLocaleString()}</td>
                  <td className="p-2">{new Date(item.mes_correspondiente).toLocaleDateString('es-ES', { month: 'short', year: 'numeric' })}</td>
                  <td className="p-2">{item.metodo_pago}</td>
                  <td className="p-2">{item.usuario__first_name} {item.usuario__last_name}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function ReporteInscripcionesView({
  data,
  loading,
  onExportExcel,
  onExportPdf,
  exportingExcel,
  exportingPdf,
}: {
  data: ReporteInscripciones | undefined;
  loading: boolean;
  onExportExcel: () => void;
  onExportPdf: () => void;
  exportingExcel: boolean;
  exportingPdf: boolean;
}) {
  if (loading) return <div className="text-center py-8 text-slate-500">Cargando reporte...</div>;
  if (!data) return <div className="text-center py-8 text-slate-500">No hay datos</div>;

  const COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899', '#06B6D4', '#84CC16'];

  return (
    <div className="space-y-6">
      {/* Resumen */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <StatCard label="Total Inscripciones" value={data.resumen.total_general} color="blue" />
        <StatCard label="Completados" value={data.resumen.completados} color="green" />
        <StatCard label="Pendientes" value={data.resumen.pendientes} color="yellow" />
        <StatCard label="Descalificados" value={data.resumen.descalificados} color="red" />
      </div>

      {/* Export buttons */}
      <div className="flex gap-2">
        <button
          onClick={onExportExcel}
          disabled={exportingExcel}
          className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 transition-colors"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
          {exportingExcel ? 'Exportando...' : 'Exportar Excel'}
        </button>
        <button
          onClick={onExportPdf}
          disabled={exportingPdf}
          className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50 transition-colors"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v13a2 2 0 002 2z" /></svg>
          {exportingPdf ? 'Exportando...' : 'Exportar PDF'}
        </button>
      </div>

      {/* Gráficos */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-lg shadow-sm border border-slate-200">
          <h3 className="font-semibold text-slate-800 mb-4">Inscripciones por Evento</h3>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={data.por_competencia} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis type="number" />
              <YAxis dataKey="competencia_nombre" type="category" width={150} />
              <Tooltip formatter={(value) => [Number(value ?? 0), 'Inscripciones']} />
              <Legend />
              <Bar dataKey="total" name="Total" fill="#10B981" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-white p-6 rounded-lg shadow-sm border border-slate-200">
          <h3 className="font-semibold text-slate-800 mb-4">Por Estado</h3>
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie
                data={[
                  { nombre: 'Completados', total: data.resumen.completados, fill: '#10B981' },
                  { nombre: 'Pendientes', total: data.resumen.pendientes, fill: '#F59E0B' },
                  { nombre: 'Descalificados', total: data.resumen.descalificados, fill: '#EF4444' },
                ].filter(d => d.total > 0)}
                cx="50%"
                cy="50%"
                innerRadius={60}
                outerRadius={100}
                paddingAngle={2}
                dataKey="total"
                nameKey="nombre"
                label={({ payload }) => `${payload.nombre}: ${payload.total}`}
              >
                {COLORS.map((color, i) => <Cell key={`cell-${i}`} fill={color} />)}
              </Pie>
              <Tooltip formatter={(value) => Number(value ?? 0)} />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Tablas */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-lg shadow-sm border border-slate-200 lg:col-span-2">
          <h3 className="font-semibold text-slate-800 mb-4">Por Club</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="bg-slate-50"><th className="p-2 text-left">Club</th><th className="p-2 text-center">Total</th></tr></thead>
              <tbody>
                {data.por_club.map((item) => (
                  <tr key={item.club_id} className="border-t border-slate-100">
                    <td className="p-2">{item.club_nombre}</td>
                    <td className="p-2 text-center font-medium">{item.total}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white p-6 rounded-lg shadow-sm border border-slate-200">
          <h3 className="font-semibold text-slate-800 mb-4">Por Categoría</h3>
          <div className="space-y-2">
            {data.por_categoria.map((item) => (
              <div key={item.categoria} className="flex justify-between p-2 bg-slate-50 rounded">
                <span className="font-medium">{item.categoria}</span>
                <span>{item.total}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Detalle */}
      <div className="bg-white p-6 rounded-lg shadow-sm border border-slate-200">
        <h3 className="font-semibold text-slate-800 mb-4">Detalle de Inscripciones (primeros 1000)</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50">
                <th className="p-2 text-left">ID</th>
                <th className="p-2 text-left">Evento</th>
                <th className="p-2 text-left">Deportista</th>
                <th className="p-2 text-left">Club</th>
                <th className="p-2 text-left">Prueba</th>
                <th className="p-2 text-left">Estilo</th>
                <th className="p-2 text-right">Tiempo</th>
                <th className="p-2 text-center">Posición</th>
                <th className="p-2 text-left">Eliminatoria</th>
                <th className="p-2 text-center">Completado</th>
                <th className="p-2 text-center">Descalificado</th>
                <th className="p-2 text-left">Fecha Reg.</th>
              </tr>
            </thead>
            <tbody>
              {data.detalle.map((item) => (
                <tr key={item.id} className="border-t border-slate-100 hover:bg-slate-50">
                  <td className="p-2">{item.id}</td>
                  <td className="p-2">{item.competencia__nombre}</td>
                  <td className="p-2 font-medium">{item.deportista__persona__nombre} {item.deportista__persona__apellido}</td>
                  <td className="p-2">{item.deportista__club__nombre || 'Sin club'}</td>
                  <td className="p-2">{item.prueba}</td>
                  <td className="p-2">{item.estilo}</td>
                  <td className="p-2 text-right font-mono">{item.tiempo_segundos ? item.tiempo_segundos.toFixed(2) : '—'}</td>
                  <td className="p-2 text-center">{item.posicion || '—'}</td>
                  <td className="p-2">{item.eliminatoria}</td>
                  <td className="p-2 text-center">{item.completado ? '✅' : '❌'}</td>
                  <td className="p-2 text-center">{item.descalificado ? '⚠️' : '✅'}</td>
                  <td className="p-2">{new Date(item.fecha_registro).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}


function ReporteAsistenciaView({
  data,
  loading,
  onExportExcel,
  onExportPdf,
  exportingExcel,
  exportingPdf,
}: {
  data: ReporteAsistencia | undefined;
  loading: boolean;
  onExportExcel: () => void;
  onExportPdf: () => void;
  exportingExcel: boolean;
  exportingPdf: boolean;
}) {
  if (loading) return <div className="text-center py-8 text-slate-500">Cargando reporte...</div>;
  if (!data) return <div className="text-center py-8 text-slate-500">No hay datos</div>;

  const COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6'];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Registros" value={data.resumen.total_registros} color="blue" />
        <StatCard label="Presentes" value={data.resumen.presentes} color="green" />
        <StatCard label="Ausentes" value={data.resumen.ausentes} color="red" />
        <StatCard label="% Asistencia" value={`${data.resumen.porcentaje}%`} color="purple" />
      </div>

      <div className="flex gap-2">
        <button
          onClick={onExportExcel}
          disabled={exportingExcel}
          className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 transition-colors"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
          {exportingExcel ? 'Exportando...' : 'Exportar Excel'}
        </button>
        <button
          onClick={onExportPdf}
          disabled={exportingPdf}
          className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50 transition-colors"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v13a2 2 0 002 2z" /></svg>
          {exportingPdf ? 'Exportando...' : 'Exportar PDF'}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-lg shadow-sm border border-slate-200">
          <h3 className="font-semibold text-slate-800 mb-4">Asistencia por día</h3>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={data.por_dia}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="fecha" tickFormatter={(v) => new Date(v + 'T12:00:00').toLocaleDateString('es-EC', { day: '2-digit', month: 'short' })} />
              <YAxis />
              <Tooltip labelFormatter={(v) => new Date(String(v) + 'T12:00:00').toLocaleDateString()} />
              <Legend />
              <Bar dataKey="presentes" name="Presentes" fill="#10B981" radius={[4, 4, 0, 0]} />
              <Bar dataKey="ausentes" name="Ausentes" fill="#EF4444" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-white p-6 rounded-lg shadow-sm border border-slate-200">
          <h3 className="font-semibold text-slate-800 mb-4">Registros por club</h3>
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie data={data.por_club} cx="50%" cy="50%" innerRadius={60} outerRadius={100} paddingAngle={2} dataKey="total" nameKey="club_nombre" label={(props) => { const p = props.payload as { club_nombre?: string; total?: number } | undefined; return `${p?.club_nombre ?? ''}: ${p?.total ?? 0}`; }}>
                {data.por_club.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
              </Pie>
              <Tooltip formatter={(value) => Number(value ?? 0)} />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="bg-white p-6 rounded-lg shadow-sm border border-slate-200">
        <h3 className="font-semibold text-slate-800 mb-4">Por club</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="bg-slate-50"><th className="p-2 text-left">Club</th><th className="p-2 text-right">Total</th><th className="p-2 text-right">Presentes</th><th className="p-2 text-right">Ausentes</th><th className="p-2 text-right">% Asistencia</th></tr></thead>
            <tbody>
              {data.por_club.map((item) => (
                <tr key={item.club_id ?? item.club_nombre} className="border-t border-slate-100">
                  <td className="p-2">{item.club_nombre}</td>
                  <td className="p-2 text-right">{item.total}</td>
                  <td className="p-2 text-right text-green-700">{item.presentes}</td>
                  <td className="p-2 text-right text-red-600">{item.ausentes}</td>
                  <td className="p-2 text-right font-medium">{item.porcentaje}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-white p-6 rounded-lg shadow-sm border border-slate-200">
        <h3 className="font-semibold text-slate-800 mb-4">Detalle (primeros 1000)</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50">
                <th className="p-2 text-left">Fecha</th>
                <th className="p-2 text-left">Horario</th>
                <th className="p-2 text-left">Deportista</th>
                <th className="p-2 text-left">Club</th>
                <th className="p-2 text-left">Estado</th>
                <th className="p-2 text-left">Observaciones</th>
              </tr>
            </thead>
            <tbody>
              {data.detalle.map((item) => (
                <tr key={item.id} className="border-t border-slate-100 hover:bg-slate-50">
                  <td className="p-2">{item.fecha ? new Date(item.fecha + 'T12:00:00').toLocaleDateString() : '—'}</td>
                  <td className="p-2">{item.horario__hora ? String(item.horario__hora).slice(0,5) : ''}{item.horario__etiqueta ? ` ${item.horario__etiqueta}` : ''}</td>
                  <td className="p-2 font-medium">{item.deportista__persona__nombre} {item.deportista__persona__apellido}</td>
                  <td className="p-2">{item.deportista__club__nombre || 'Sin club'}</td>
                  <td className="p-2">{item.presente ? <span className="text-green-700 font-medium">Presente</span> : <span className="text-red-600">Ausente</span>}</td>
                  <td className="p-2 text-slate-600">{item.observaciones || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function StatCard({ label, value, color = 'slate' }: { label: string; value: string | number; color?: string }) {
  const colorClasses: Record<string, string> = {
    slate: 'bg-slate-50 text-slate-800 border-slate-200',
    blue: 'bg-blue-50 text-blue-800 border-blue-200',
    green: 'bg-green-50 text-green-800 border-green-200',
    yellow: 'bg-yellow-50 text-yellow-800 border-yellow-200',
    red: 'bg-red-50 text-red-800 border-red-200',
    purple: 'bg-purple-50 text-purple-800 border-purple-200',
    orange: 'bg-orange-50 text-orange-800 border-orange-200',
  };
  return (
    <div className={`p-4 rounded-lg border ${colorClasses[color] || colorClasses.slate}`}>
      <div className="text-3xl font-bold">{value}</div>
      <div className="text-sm text-slate-500">{label}</div>
    </div>
  );
}