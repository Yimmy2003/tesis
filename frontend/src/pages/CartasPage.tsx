import { useState, useRef, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { deportivoService, cartaService, unwrapList } from '../services/api';
import { CartaPreview } from '../components/carta/CartaPreview';
import { useToast } from '../hooks/useToast';
import type { CartaJustificacionData, Deportista, CartaJustificacion } from '../types';
import { FileUpload } from '../components/ui/FileUpload';

export function CartasPage() {
  const queryClient = useQueryClient();
  const { addToast } = useToast();
  const [selectedDeportistaId, setSelectedDeportistaId] = useState<number | null>(null);
  const [searchText, setSearchText] = useState('');
  const [showDropdown, setShowDropdown] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const [formData, setFormData] = useState({
    institucion: '',
    nombreEvento: '',
    ciudad: '',
    fechaInicio: '',
    fechaFin: '',
    responsable: '',
    cargo: '',
    fechaEmision: new Date().toISOString().split('T')[0],
  });
  const [isGenerating, setIsGenerating] = useState(false);
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [showUploadModal, setShowUploadModal] = useState(false);

  const { data: deportistas = [], isLoading: loadingDeportistas } = useQuery({
    queryKey: ['deportistas', 'all-cartas'],
    queryFn: () => deportivoService.getAll({ activo: 'true', page_size: '100' }).then((r) => unwrapList<Deportista>(r.data)),
  });

  const { data: deportistaSeleccionado, isLoading: loadingDeportista } = useQuery({
    queryKey: ['deportista', selectedDeportistaId],
    queryFn: async () => {
      if (!selectedDeportistaId) return null;
      const response = await deportivoService.getById(selectedDeportistaId);
      return response.data;
    },
    enabled: !!selectedDeportistaId,
  });

  const { data: cartasHistorial = [] } = useQuery({
    queryKey: ['cartas', 'historial', selectedDeportistaId],
    queryFn: async () => {
      const r = await cartaService.getAll();
      const data = Array.isArray(r.data) ? r.data : (r.data as { results?: CartaJustificacion[] }).results || [];
      return data.filter((c: CartaJustificacion) => !selectedDeportistaId || c.deportista === selectedDeportistaId);
    },
    enabled: true,
  });

  const generatePdfMutation = useMutation({
    mutationFn: (data: CartaJustificacionData) => cartaService.generatePdf(data),
    onSuccess: () => {
      addToast('PDF generado correctamente', 'success');
      setIsGenerating(false);
    },
    onError: () => {
      addToast('Error al generar el PDF', 'error');
      setIsGenerating(false);
    },
  });

  const uploadCartaMutation = useMutation({
    mutationFn: (data: FormData) => cartaService.create(data),
    onSuccess: () => {
      addToast('Carta subida correctamente', 'success');
      queryClient.invalidateQueries({ queryKey: ['cartas', 'historial'] });
      setShowUploadModal(false);
      setPdfFile(null);
    },
    onError: () => {
      addToast('Error al subir la carta', 'error');
    },
  });

  // Filtrar deportistas según texto de búsqueda
  const deportistasFiltrados = deportistas?.filter((dep: Deportista) => {
    const textoBusqueda = searchText.toLowerCase();
    const nombreCompleto = `${dep.nombre} ${dep.apellido}`.toLowerCase();
    const club = dep.club_info?.nombre?.toLowerCase() || '';
    return nombreCompleto.includes(textoBusqueda) || club.includes(textoBusqueda);
  }) || [];

  // Cerrar dropdown al hacer clic fuera
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        setShowDropdown(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelectDeportista = (dep: Deportista) => {
    setSelectedDeportistaId(dep.id);
    setSearchText(`${dep.nombre} ${dep.apellido}`);
    setShowDropdown(false);
  };

  const handleClearSelection = () => {
    setSelectedDeportistaId(null);
    setSearchText('');
    setShowDropdown(false);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const isFormValid = (): boolean => {
    return !!(
      deportistaSeleccionado &&
      formData.institucion &&
      formData.nombreEvento &&
      formData.ciudad &&
      formData.fechaInicio &&
      formData.fechaFin &&
      formData.responsable &&
      formData.cargo &&
      formData.fechaEmision
    );
  };

  const cartaData: CartaJustificacionData | null = deportistaSeleccionado ? {
    deportista: deportistaSeleccionado,
    ...formData,
  } : null;

  const handleExportPdf = async () => {
    if (!cartaData) return;

    setIsGenerating(true);
    try {
      await generatePdfMutation.mutateAsync(cartaData);
    } catch (err) {
      addToast('Error al generar el PDF', 'error');
      console.error(err);
      setIsGenerating(false);
    }
  };

  const handleUploadPdf = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pdfFile || !selectedDeportistaId) return;

    const formDataObj = new FormData();
    formDataObj.append('deportista', String(selectedDeportistaId));
    formDataObj.append('evento', formData.nombreEvento || 'Evento sin nombre');
    formDataObj.append('institucion', formData.institucion || 'Sin institución');
    formDataObj.append('ciudad', formData.ciudad || 'Sin ciudad');
    formDataObj.append('fecha_inicio', formData.fechaInicio);
    formDataObj.append('fecha_fin', formData.fechaFin);
    formDataObj.append('responsable', formData.responsable || 'Sin responsable');
    formDataObj.append('cargo', formData.cargo || 'Sin cargo');
    formDataObj.append('fecha_emision', formData.fechaEmision);
    formDataObj.append('origen', 'SUBIDA');
    formDataObj.append('archivo_pdf', pdfFile);

    await uploadCartaMutation.mutateAsync(formDataObj);
  };

  const handlePdfFileChange = (file: File | null) => {
    setPdfFile(file);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Cartas de Justificación</h1>
        <p className="text-slate-500 mt-1">Genere cartas de justificación para inasistencias por competencias o suba PDFs existentes</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Panel izquierdo: Formulario y lista */}
        <div className="lg:col-span-2 space-y-6">
          {/* Selección de deportista */}
          <div className="bg-white rounded-xl shadow-sm p-6">
            <h2 className="text-lg font-semibold text-slate-800 mb-4">Seleccionar Deportista</h2>
            
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">
                Buscar Deportista *
              </label>
              <div className="relative" ref={searchRef}>
                <div className="relative">
                  <input
                    type="text"
                    value={searchText}
                    onChange={(e) => {
                      setSearchText(e.target.value);
                      setShowDropdown(true);
                      if (selectedDeportistaId) {
                        setSelectedDeportistaId(null);
                      }
                    }}
                    onFocus={() => setShowDropdown(true)}
                    placeholder={loadingDeportistas ? 'Cargando deportistas...' : 'Buscar por nombre o club...'}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 pl-10 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    disabled={loadingDeportistas}
                  />
                  <svg className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                  {searchText && (
                    <button
                      type="button"
                      onClick={handleClearSelection}
                      className="absolute right-3 top-1/2 transform -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  )}
                </div>

                {/* Dropdown de resultados */}
                {showDropdown && searchText && !selectedDeportistaId && (
                  <div className="absolute z-10 w-full mt-1 bg-white border border-slate-200 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                    {loadingDeportistas ? (
                      <div className="px-4 py-3 text-sm text-slate-500">Cargando...</div>
                    ) : deportistasFiltrados.length === 0 ? (
                      <div className="px-4 py-3 text-sm text-slate-500">No se encontraron deportistas</div>
                    ) : (
                      deportistasFiltrados.map((dep: Deportista) => (
                        <button
                          key={dep.id}
                          type="button"
                          onClick={() => handleSelectDeportista(dep)}
                          className="w-full text-left px-4 py-3 hover:bg-slate-50 border-b border-slate-100 last:border-b-0 transition-colors"
                        >
                          <div className="font-medium text-slate-800">{dep.nombre} {dep.apellido}</div>
                          <div className="text-sm text-slate-500">
                            {dep.club_info?.nombre || 'Sin club'} • Cat. {dep.categoria}
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Información del deportista seleccionado */}
            {deportistaSeleccionado && (
              <div className="mt-4 p-4 bg-slate-50 rounded-lg">
                <h3 className="font-medium text-slate-800 mb-2">Información del deportista</h3>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div>
                    <span className="text-slate-500">Nombre:</span>
                    <p className="font-medium">{deportistaSeleccionado.nombre} {deportistaSeleccionado.apellido}</p>
                  </div>
                  <div>
                    <span className="text-slate-500">Club:</span>
                    <p className="font-medium">{deportistaSeleccionado.club_info?.nombre || 'Sin club'}</p>
                  </div>
                  <div>
                    <span className="text-slate-500">Categoría:</span>
                    <p className="font-medium">{deportistaSeleccionado.categoria}</p>
                  </div>
                  <div>
                    <span className="text-slate-500">Email:</span>
                    <p className="font-medium">{deportistaSeleccionado.email_contacto || 'No registrado'}</p>
                  </div>
                </div>
              </div>
            )}

            {loadingDeportista && (
              <div className="mt-4 text-center text-slate-500">
                Cargando información del deportista...
              </div>
            )}
          </div>

          {/* Datos del evento y carta */}
          <div className="bg-white rounded-xl shadow-sm p-6">
            <h2 className="text-lg font-semibold text-slate-800 mb-4">Datos de la Carta</h2>
            
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Institución Educativa *
                  </label>
                  <input
                    type="text"
                    name="institucion"
                    value={formData.institucion}
                    onChange={handleInputChange}
                    placeholder="Ej: Colegio San José"
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Nombre del Evento *
                  </label>
                  <input
                    type="text"
                    name="nombreEvento"
                    value={formData.nombreEvento}
                    onChange={handleInputChange}
                    placeholder="Ej: Campeonato Nacional de Natación"
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Ciudad del Evento *
                </label>
                <input
                  type="text"
                  name="ciudad"
                  value={formData.ciudad}
                  onChange={handleInputChange}
                  placeholder="Ej: Guayaquil"
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Fecha de Inicio *
                  </label>
                  <input
                    type="date"
                    name="fechaInicio"
                    value={formData.fechaInicio}
                    onChange={handleInputChange}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Fecha de Finalización *
                  </label>
                  <input
                    type="date"
                    name="fechaFin"
                    value={formData.fechaFin}
                    onChange={handleInputChange}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Nombre del Responsable *
                  </label>
                  <input
                    type="text"
                    name="responsable"
                    value={formData.responsable}
                    onChange={handleInputChange}
                    placeholder="Ej: Juan Pérez"
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Cargo *
                  </label>
                  <input
                    type="text"
                    name="cargo"
                    value={formData.cargo}
                    onChange={handleInputChange}
                    placeholder="Ej: Director Técnico"
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Fecha de Emisión del Documento *
                </label>
                <input
                  type="date"
                  name="fechaEmision"
                  value={formData.fechaEmision}
                  onChange={handleInputChange}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
            </div>
          </div>

          {/* Acciones: Generar o Subir */}
          <div className="bg-white rounded-xl shadow-sm p-6 border-t border-slate-200">
            <h3 className="text-lg font-semibold text-slate-800 mb-4">Acciones</h3>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <button
                onClick={handleExportPdf}
                disabled={!isFormValid() || isGenerating}
                className="w-full bg-blue-600 text-white py-3 px-4 rounded-lg font-medium hover:bg-blue-700 transition-colors disabled:bg-slate-300 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {isGenerating ? (
                  <>
                    <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                    Generando PDF...
                  </>
                ) : (
                  <>
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                    Generar y Descargar PDF
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setShowUploadModal(true)}
                className="w-full bg-green-600 text-white py-3 px-4 rounded-lg font-medium hover:bg-green-700 transition-colors flex items-center justify-center gap-2"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                </svg>
                Subir PDF Existente
              </button>
            </div>
          </div>

          {/* Historial de cartas */}
          {cartasHistorial.length > 0 && (
            <div className="mt-6">
              <h3 className="text-lg font-semibold text-slate-800 mb-4">Historial de Cartas</h3>
              <div className="space-y-2">
                {cartasHistorial.slice(0, 10).map((carta: CartaJustificacion) => (
                  <div key={carta.id} className="p-3 bg-slate-50 rounded-lg border border-slate-200 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <span className={`px-2 py-1 rounded text-xs font-medium ${carta.origen === 'GENERADA' ? 'bg-blue-100 text-blue-700' : 'bg-green-100 text-green-700'}`}>
                        {carta.origen}
                      </span>
                      <div>
                        <p className="font-medium text-slate-800">{carta.evento}</p>
                        <p className="text-sm text-slate-500">{carta.institucion} • {new Date(carta.fecha_creacion).toLocaleDateString()}</p>
                      </div>
                    </div>
                    <a
                      href={carta.archivo_pdf_url || undefined}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-600 text-sm hover:underline"
                    >
                      Ver PDF
                    </a>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Panel derecho: Vista previa */}
        <div className="bg-white rounded-xl shadow-sm p-6">
          <h2 className="text-lg font-semibold text-slate-800 mb-4">Vista Previa</h2>
          
          {cartaData ? (
            <div className="border border-slate-200 rounded-lg overflow-hidden">
              <CartaPreview data={cartaData} />
            </div>
          ) : (
            <div className="border border-dashed border-slate-300 rounded-lg p-12 text-center">
              <svg className="w-16 h-16 mx-auto text-slate-300 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              <p className="text-slate-500">Seleccione un deportista y complete los datos para ver la vista previa</p>
            </div>
          )}
        </div>
      </div>

      {/* Modal Subir PDF */}
      {showUploadModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6">
            <h3 className="text-lg font-semibold text-slate-800 mb-4">Subir PDF de Carta</h3>
            <form onSubmit={handleUploadPdf} className="space-y-4">
              <FileUpload
                value={pdfFile}
                onChange={handlePdfFileChange}
                label="Archivo PDF"
                accept=".pdf,application/pdf"
                maxSizeMB={5}
              />
              <p className="text-sm text-slate-500">
                El PDF se asociará al deportista <strong>{deportistaSeleccionado?.nombre} {deportistaSeleccionado?.apellido}</strong> con los datos del formulario actual.
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowUploadModal(false)}
                  className="flex-1 py-2 bg-slate-200 text-slate-700 rounded-lg hover:bg-slate-300 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={!pdfFile || uploadCartaMutation.isPending}
                  className="flex-1 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 transition-colors"
                >
                  {uploadCartaMutation.isPending ? 'Subiendo...' : 'Subir y Guardar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}