import axios from 'axios';
import type { LoginResponse, Usuario, Deportista, Representante, Tiempo, Tarifa, PagoNovato, PagoHistorial, CobranzaResponse, Club, Asistencia, AsistenciaEstadisticas, AsistenciaHistorialDia, AsistenciaResumenSemanal, AsistenciaResumenPorFechas, PersonaSemana, Horario, Socio , CartaJustificacion, Evento, ParticipacionEvento, ParticipacionCompetencia, GananciaDeportista, GananciaDeportistaCreate, GananciasPorDeportista, ReporteRecaudacion, ReporteInscripciones, ReporteAsistencia, FiltrosReporte, ModalidadPago } from '../types';

const api = axios.create({
  baseURL: '/api',
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

function normalizeMediaPath(url: string): string {
  if (/^(https?:)?\/\//i.test(url) || url.startsWith('blob:') || url.startsWith('data:')) {
    return url;
  }
  if (url.startsWith('/api/')) return url.slice(4);
  if (url.startsWith('api/')) return `/${url.slice(4)}`;
  return url;
}

export const mediaService = {
  getBlob: (url: string, signal?: AbortSignal) =>
    api.get<Blob>(normalizeMediaPath(url), { responseType: 'blob', signal }),
};

export const authService = {
  login: (email: string, password: string) =>
    api.post<LoginResponse>('/auth/login/', { email, password }),
  logout: () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  },
};

export const usuarioService = {
  getAll: (params?: { buscar?: string }) => {
    const query = new URLSearchParams();
    if (params?.buscar) query.append('buscar', params.buscar);
    return api.get<Usuario[]>(`/usuarios/?${query.toString()}`);
  },
  create: (data: FormData) =>
    api.post<Usuario>('/usuarios/', data, { headers: { 'Content-Type': 'multipart/form-data' } }),
  update: (id: number, data: FormData) =>
    api.patch<Usuario>(`/usuarios/${id}/`, data, { headers: { 'Content-Type': 'multipart/form-data' } }),
  delete: (id: number) => api.delete(`/usuarios/${id}/`),
  desactivar: (id: number) => api.post(`/usuarios/${id}/desactivar/`),
};

export const deportivoService = {
  getAll: (params?: { categoria?: string; es_novato?: boolean; activo?: string; club?: string; buscar?: string; page_size?: string | number }) => {
    const query = new URLSearchParams();
    if (params?.categoria) query.append('categoria', params.categoria);
    if (params?.es_novato !== undefined) query.append('es_novato', String(params.es_novato));
    if (params?.activo) query.append('activo', params.activo);
    if (params?.club) query.append('club', params.club);
    if (params?.buscar) query.append('buscar', params.buscar);
    if (params?.page_size !== undefined) query.append('page_size', String(params.page_size));
    return api.get<{ results: Deportista[]; count: number } | Deportista[]>(`/deportistas/?${query.toString()}`);
  },
  getById: (id: number) => api.get<Deportista>(`/deportistas/${id}/`),
  create: (data: {
    nombre: string;
    apellido: string;
    fecha_nacimiento: string;
    direccion?: string;
    tipo_sangre?: string;
    email_contacto?: string;
    telefono?: string;
    foto?: File | null;
    observaciones_medicas?: string;
    representantes?: Representante[];
    club?: number | null;
    socio_id?: number | null;
    fecha_inicio_entrenamiento?: string;
    es_novato?: boolean;
    modalidad_pago?: ModalidadPago;
    horarios?: number[];
    persona_id_existente?: number | null;
    tipo_identificacion?: 'CEDULA' | 'PASAPORTE';
    numero_documento?: string;
  }) => {
    const formData = new FormData();
    formData.append('nombre', data.nombre);
    formData.append('apellido', data.apellido);
    formData.append('fecha_nacimiento', data.fecha_nacimiento);
    if (data.direccion) formData.append('direccion', data.direccion);
    if (data.tipo_sangre) formData.append('tipo_sangre', data.tipo_sangre);
    if (data.email_contacto) formData.append('email_contacto', data.email_contacto);
    if (data.telefono) formData.append('telefono', data.telefono);
    if (data.observaciones_medicas) formData.append('observaciones_medicas', data.observaciones_medicas);
    if (data.foto) formData.append('foto', data.foto);
    if (data.club) formData.append('club', String(data.club));
    if (data.socio_id) formData.append('socio_id', String(data.socio_id));
    if (data.fecha_inicio_entrenamiento)
      formData.append('fecha_inicio_entrenamiento', data.fecha_inicio_entrenamiento);
    if (data.es_novato !== undefined)
      formData.append('es_novato', String(data.es_novato));
    if (data.modalidad_pago) formData.append('modalidad_pago', data.modalidad_pago);
    if (data.representantes) {
      formData.append('representantes', JSON.stringify(data.representantes));
    }
    if (data.horarios) {
      data.horarios.forEach((id) => formData.append('horarios', String(id)));
    }
    if (data.tipo_identificacion) formData.append('tipo_identificacion', data.tipo_identificacion);
    if (data.numero_documento) formData.append('numero_documento', data.numero_documento);
    return api.post<Deportista>('/deportistas/', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
  },
  update: (id: number, data: Omit<Partial<Deportista>, 'foto' | 'socio_asociado'> & { representantes?: Representante[]; foto?: File | null; socio_id?: number | null; horarios?: number[]; tipo_identificacion?: string; numero_identificacion?: string }) => {
    const formData = new FormData();
    if (data.nombre !== undefined) formData.append('nombre', data.nombre);
    if (data.apellido !== undefined) formData.append('apellido', data.apellido);
    if (data.fecha_nacimiento !== undefined) formData.append('fecha_nacimiento', data.fecha_nacimiento);
    if (data.direccion !== undefined) formData.append('direccion', data.direccion);
    if (data.tipo_sangre !== undefined) formData.append('tipo_sangre', data.tipo_sangre);
    if (data.email_contacto !== undefined) formData.append('email_contacto', data.email_contacto);
    if (data.telefono !== undefined) formData.append('telefono', data.telefono);
    if (data.observaciones_medicas !== undefined) formData.append('observaciones_medicas', data.observaciones_medicas);
    if (data.foto instanceof File) formData.append('foto', data.foto);
    if (data.club !== undefined) formData.append('club', data.club === null ? '' : String(data.club));
    if (data.activo !== undefined) formData.append('activo', String(data.activo));
    if (data.es_novato !== undefined) formData.append('es_novato', String(data.es_novato));
    if (data.modalidad_pago !== undefined) formData.append('modalidad_pago', data.modalidad_pago);
    if (data.socio_id !== undefined) formData.append('socio_id', data.socio_id === null ? '' : String(data.socio_id));
    if (data.representantes) {
      formData.append('representantes', JSON.stringify(data.representantes));
    }
    if (data.horarios) {
      data.horarios.forEach((id) => formData.append('horarios_ids', String(id)));
    }
    if (data.tipo_identificacion) formData.append('tipo_identificacion', data.tipo_identificacion);
    if (data.numero_documento) formData.append('numero_documento', data.numero_documento);
    return api.patch<Deportista>(`/deportistas/${id}/`, formData, { headers: { 'Content-Type': 'multipart/form-data' } });
  },
  porHorario: (horarioId: number) =>
    api.get<Deportista[]>(`/deportistas/por_horario/?horario=${horarioId}`),
  toggleActivo: (id: number) => api.patch<Deportista>(`/deportistas/${id}/toggle_activo/`),
  setNovato: (id: number, action: 'asignar' | 'quitar' | 'promover') =>
    api.patch<Deportista>(`/deportistas/${id}/novato/`, { action }),
  getTiempos: (id: number, estilo?: string) => {
    const query = estilo ? `?estilo=${estilo}` : '';
    return api.get<Tiempo[]>(`/deportistas/${id}/tiempos/${query}`);
  },
  getTiemposEstadisticas: (id: number, fecha_desde?: string, fecha_hasta?: string) => {
    const params = new URLSearchParams();
    if (fecha_desde) params.append('fecha_desde', fecha_desde);
    if (fecha_hasta) params.append('fecha_hasta', fecha_hasta);
    return api.get<Record<string, {
      mejor_tiempo: number | null;
      peor_tiempo: number | null;
      promedio: number | null;
      total_registros: number;
      ultimo_tiempo: number | null;
      fecha_mejor_tiempo: string | null;
      ultima_fecha: string | null;
    }>>(`/deportistas/${id}/tiempos-estadisticas/?${params.toString()}`);
  },
  getPagosNovatos: () => api.get<PagoNovato[]>('/deportistas/pagos_novatos/'),
  getPagosNovatosBasico: () =>
    api.get<{ id: number; nombre: string; fecha_entrada_novato: string; tiempo_en_novato: string }[]>(
      '/deportistas/pagos_novatos_basico/'
    ),
  pagar: (id: number, data: { monto: number; mes_correspondiente?: string; tipo_cobertura?: string; periodo_inicio?: string; periodo_fin?: string; asistencia_id?: number; metodo_pago?: string; notas?: string; numero_comprobante?: string; comprobante_imagen?: File | null }) => {
    const formData = new FormData();
    formData.append('monto', String(data.monto));
    if (data.mes_correspondiente) formData.append('mes_correspondiente', data.mes_correspondiente);
    if (data.tipo_cobertura) formData.append('tipo_cobertura', data.tipo_cobertura);
    if (data.periodo_inicio) formData.append('periodo_inicio', data.periodo_inicio);
    if (data.periodo_fin) formData.append('periodo_fin', data.periodo_fin);
    if (data.asistencia_id) formData.append('asistencia_id', String(data.asistencia_id));
    if (data.metodo_pago) formData.append('metodo_pago', data.metodo_pago);
    if (data.notas) formData.append('notas', data.notas);
    if (data.numero_comprobante) formData.append('numero_comprobante', data.numero_comprobante);
    if (data.comprobante_imagen) formData.append('comprobante_imagen', data.comprobante_imagen);
    return api.post(`/deportistas/${id}/pagar/`, formData);
  },
  verificarCedula: (cedula: string) =>
    api.get<{
      existe: boolean;
      persona_id?: number;
      nombre?: string;
      apellido?: string;
      fecha_nacimiento?: string;
      telefono?: string;
      email?: string;
      direccion?: string;
      club_id?: number | null;
      club_nombre?: string | null;
      tiene_deportista?: boolean;
      tiene_socio?: boolean;
      es_mayor_de_edad?: boolean;
      edad?: number;
    }>(`/deportistas/verificar-cedula/?cedula=${encodeURIComponent(cedula)}`),
};

export const tiempoService = {
  getAll: () => api.get<Tiempo[]>('/tiempos/'),
  create: (data: { Deportista: number; estilo: string; tiempo_segundos: number; distancia?: number | null }) =>
    api.post<Tiempo>('/tiempos/', data),
  getHistorial: (deportistaId: number) =>
    api.get<Tiempo[]>(`/tiempos/historial/?deportista_id=${deportistaId}`),
};

export const tarifaService = {
  get: () => api.get<Tarifa>('/tarifa/config/'),
  update: (data: { monto_mensual: number; monto_semanal?: number; monto_sesion?: number; dia_limite_pagos?: number; institucion_bancaria?: string; tipo_cuenta?: string; datos_cuenta?: { titular?: string; numero?: string; tipo?: string }; activa?: boolean }) =>
    api.patch<Tarifa>('/tarifa/config/', data),
};

export const pagoHistorialService = {
  getAll: (params?: { buscar?: string }) => {
    const query = new URLSearchParams();
    if (params?.buscar) query.append('buscar', params.buscar);
    return api.get<PagoHistorial[]>(`/pagos/?${query.toString()}`);
  },
  getByDeportista: (deportistaId: number) =>
    api.get<PagoHistorial[]>(`/pagos/por_deportista/?deportista_id=${deportistaId}`),
  create: (data: { Deportista: number; monto: number; mes_correspondiente?: string; tipo_cobertura?: string; periodo_inicio?: string; periodo_fin?: string; asistencia?: number; metodo_pago?: string; notas?: string }) =>
    api.post<PagoHistorial>('/pagos/', data),
  resumenFinanciero: () =>
    api.get<{
      semana: { total: number; cantidad: number };
      mes: { total: number; cantidad: number };
      total_general: number;
      por_mes: { mes: string; total: number; cantidad: number }[];
      por_metodo: { metodo_pago: string; total: number; cantidad: number }[];
    }>('/pagos/resumen_financiero/'),
  anular: (id: number, motivo_anulacion: string) =>
    api.patch<PagoHistorial>(`/pagos/${id}/anular/`, { motivo_anulacion }),
  cobranza: (params?: { fecha_desde?: string; fecha_hasta?: string }) => {
    const query = new URLSearchParams();
    if (params?.fecha_desde) query.append('fecha_desde', params.fecha_desde);
    if (params?.fecha_hasta) query.append('fecha_hasta', params.fecha_hasta);
    return api.get<CobranzaResponse>(`/pagos/cobranza/?${query.toString()}`);
  },
  recordatorioCobranza: (deportistaId: number) =>
    api.post<{ success: boolean; enlace?: string; error?: string }>(`/pagos/recordatorio_cobranza/`, { deportista_id: deportistaId }),
  recordatoriosMasivos: () =>
    api.post<{ enviados: number; fallidos: number; detalle: Array<{ deportista: string; id: number; success: boolean; enlace?: string; error?: string }> }>(`/pagos/recordatorios_masivos/`, {}),
};

export const clubService = {
  getAll: (params?: { activo?: string; buscar?: string }) => {
    const query = new URLSearchParams();
    if (params?.activo) query.append('activo', params.activo);
    if (params?.buscar) query.append('buscar', params.buscar);
    return api.get<Club[]>(`/clubes/?${query.toString()}`);
  },
  getActivos: () => api.get<Club[]>('/clubes/activos/'),
  getById: (id: number) => api.get<Club>(`/clubes/${id}/`),
  create: (data: { nombre: string; descripcion?: string; direccion?: string; telefono?: string; email?: string; activo?: boolean; logo?: File | null }) => {
    const formData = new FormData();
    formData.append('nombre', data.nombre);
    if (data.descripcion) formData.append('descripcion', data.descripcion);
    if (data.direccion) formData.append('direccion', data.direccion);
    if (data.telefono) formData.append('telefono', data.telefono);
    if (data.email) formData.append('email', data.email);
    formData.append('activo', String(data.activo ?? true));
    if (data.logo) formData.append('logo', data.logo);
    return api.post<Club>('/clubes/', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
  },
  update: (id: number, data: { nombre?: string; descripcion?: string; direccion?: string; telefono?: string; email?: string; activo?: boolean; logo?: File | null }) => {
    const formData = new FormData();
    if (data.nombre !== undefined) formData.append('nombre', data.nombre);
    if (data.descripcion !== undefined) formData.append('descripcion', data.descripcion);
    if (data.direccion !== undefined) formData.append('direccion', data.direccion);
    if (data.telefono !== undefined) formData.append('telefono', data.telefono);
    if (data.email !== undefined) formData.append('email', data.email);
    if (data.activo !== undefined) formData.append('activo', String(data.activo));
    if (data.logo) formData.append('logo', data.logo);
    return api.patch<Club>(`/clubes/${id}/`, formData, { headers: { 'Content-Type': 'multipart/form-data' } });
  },
  delete: (id: number) => api.delete(`/clubes/${id}/`),
};

export const cartaService = {
  getAll: () => api.get<CartaJustificacion[]>('/cartas/'),
  getById: (id: number) => api.get<CartaJustificacion>(`/cartas/${id}/`),
  create: (data: FormData) =>
    api.post<CartaJustificacion>('/cartas/', data, { headers: { 'Content-Type': 'multipart/form-data' } }),
  generatePdf: async (data: import('../types').CartaJustificacionData) => {
    const html2pdf = (await import('html2pdf.js')).default;
    const element = document.getElementById('carta-preview');
    if (!element) throw new Error('No se encontró la vista previa de la carta');

    const opt = {
      margin: 2,
      filename: `carta_justificacion_${data.deportista.apellido}_${data.deportista.nombre}.pdf`,
      image: { type: 'jpeg' as const, quality: 0.98 },
      html2canvas: { scale: 2, useCORS: true },
      jsPDF: { unit: 'cm', format: 'letter' as const, orientation: 'portrait' as const },
    };

    return html2pdf().set(opt).from(element).save();
  },
  downloadPdf: (id: number) =>
    api.get<Blob>(`/cartas/${id}/archivo/`, { responseType: 'blob' }),
};

export const horarioService = {
  getAll: (params?: { activo?: 'true' | 'false' }) => {
    const query = new URLSearchParams();
    if (params?.activo) query.append('activo', params.activo);
    return api.get<Horario[]>(`/horarios/?${query.toString()}`);
  },
  getById: (id: number) => api.get<Horario>(`/horarios/${id}/`),
  create: (data: Omit<Horario, 'id' | 'dias_semana' | 'nombre'>) =>
    api.post<Horario>('/horarios/', data),
  update: (id: number, data: Partial<Omit<Horario, 'id' | 'dias_semana' | 'nombre'>>) =>
    api.patch<Horario>(`/horarios/${id}/`, data),
  remove: (id: number) => api.delete(`/horarios/${id}/`),
};

export const asistenciaService = {
  getAll: (params?: { fecha?: string; deportista_id?: string; horario?: string; fecha_desde?: string; fecha_hasta?: string }) => {
    const query = new URLSearchParams();
    if (params?.fecha) query.append('fecha', params.fecha);
    if (params?.deportista_id) query.append('deportista_id', params.deportista_id);
    if (params?.horario) query.append('horario', params.horario);
    if (params?.fecha_desde) query.append('fecha_desde', params.fecha_desde);
    if (params?.fecha_hasta) query.append('fecha_hasta', params.fecha_hasta);
    return api.get<Asistencia[]>(`/asistencias/?${query.toString()}`);
  },
  create: (data: { deportista: number; fecha: string; horario: number; presente: boolean; observaciones?: string }) =>
    api.post<Asistencia>('/asistencias/', data),
  registrarLote: (fecha: string, horarioId: number, registros: { deportista: number; presente: boolean; observaciones?: string }[]) =>
    api.post<{ success: boolean; registros_creados: number; horario: number }>('/asistencias/registrar_lote/', { fecha, horario: horarioId, registros }),
  getEstadisticas: (deportistaId: number, horarioId?: number) => {
    const params = new URLSearchParams({ deportista_id: String(deportistaId) });
    if (horarioId) params.append('horario', String(horarioId));
    return api.get<AsistenciaEstadisticas>(`/asistencias/estadisticas/?${params.toString()}`);
  },
  getPorClubFecha: (clubIds: number[], fechaDesde?: string, fechaHasta?: string, horarioId?: number) => {
    const params = new URLSearchParams({ club_id: clubIds.join(',') });
    if (fechaDesde) params.append('fecha_desde', fechaDesde);
    if (fechaHasta) params.append('fecha_hasta', fechaHasta);
    if (horarioId) params.append('horario', String(horarioId));
    return api.get<AsistenciaHistorialDia[]>(`/asistencias/por_club_fecha/?${params.toString()}`);
  },
  getResumenSemanal: () =>
    api.get<AsistenciaResumenSemanal>('/asistencias/resumen_semanal/'),
  getResumenPorFechas: (fecha_desde: string, fecha_hasta: string) => {
    const params = new URLSearchParams({ fecha_desde, fecha_hasta });
    return api.get<AsistenciaResumenPorFechas>(`/asistencias/resumen_por_fechas/?${params.toString()}`);
  },
  getPersonasSemana: (fecha_desde: string, fecha_hasta: string, club_id?: number) => {
    const params = new URLSearchParams({ fecha_desde, fecha_hasta });
    if (club_id) params.append('club_id', String(club_id));
    return api.get<{ total: number; personas: PersonaSemana[] }>(`/asistencias/personas_semana/?${params.toString()}`);
  },
};

export const socioService = {
  getAll: (params?: { activo?: string; club_id?: number | string; buscar?: string }) => {
    const query = new URLSearchParams();
    if (params?.activo) query.append('activo', params.activo);
    if (params?.club_id) query.append('club_id', String(params.club_id));
    if (params?.buscar) query.append('buscar', params.buscar);
    const qs = query.toString();
    return api.get<Socio[]>(`/socios/${qs ? '?' + qs : ''}`);
  },
  getById: (id: number) => api.get<Socio>(`/socios/${id}/`),
  create: (data: {
    nombre: string;
    apellido: string;
    fecha_nacimiento: string;
    numero_documento: string;
    email?: string;
    telefono?: string;
    direccion?: string;
    club_id?: number | null;
    deportistas?: { deportista_id: number; tipo_responsabilidad: string; es_principal?: boolean }[];
  }) => api.post<Socio>('/socios/', data),
  update: (id: number, data: Partial<{
    nombre: string;
    apellido: string;
    fecha_nacimiento: string;
    numero_documento: string;
    email: string;
    telefono: string;
    direccion: string;
    club_id: number | null;
    deportistas: { deportista_id: number; tipo_responsabilidad: string; es_principal?: boolean }[];
  }>) => api.patch<Socio>(`/socios/${id}/`, data),
  delete: (id: number) => api.delete(`/socios/${id}/`),
  desactivar: (id: number, motivo: string) =>
    api.patch<Socio>(`/socios/${id}/desactivar/`, { motivo }),
  getDeportistas: (id: number) =>
    api.get<{ id: number; nombre: string; apellido: string; tipo_responsabilidad: string; es_principal: boolean }[]>(`/socios/${id}/deportistas/`),
  vincularDeportista: (id: number, deportistaId: number, confirmar?: boolean) =>
    api.post<{ id: number; nombre: string; apellido: string; tipo_responsabilidad: string; es_principal: boolean }[]>(
      `/socios/${id}/vincular-deportista/`,
      {
        deportista_id: deportistaId,
        tipo_responsabilidad: 'PROPIO',
        ...(confirmar ? { confirmar_reasignacion: true } : {}),
      }
    ),
};

export const eventoService = {
  getAll: (params?: { estado?: string; tipo?: string; buscar?: string }) => {
    const query = new URLSearchParams();
    if (params?.estado) query.append('estado', params.estado);
    if (params?.tipo) query.append('tipo', params.tipo);
    if (params?.buscar) query.append('buscar', params.buscar);
    const qs = query.toString();
    return api.get<Evento[]>(`/eventos/${qs ? '?' + qs : ''}`);
  },
  getById: (id: number) => api.get<Evento>(`/eventos/${id}/`),
  create: (data: {
    nombre: string;
    descripcion?: string;
    tipo: string;
    fecha_inicio: string;
    fecha_fin: string;
    lugar?: string;
    piscina?: string;
    estado?: string;
    club_organizador?: number | null;
  }) => api.post<Evento>('/eventos/', data),
  update: (id: number, data: Partial<{
    nombre: string;
    descripcion: string;
    tipo: string;
    fecha_inicio: string;
    fecha_fin: string;
    lugar: string;
    piscina: string;
    estado: string;
    club_organizador: number | null;
  }>) => api.patch<Evento>(`/eventos/${id}/`, data),
  delete: (id: number) => api.delete(`/eventos/${id}/`),
  invitar: (id: number, data: { deportista_ids: number[]; canal_contacto?: 'WHATSAPP' | 'BOTON' | 'EMAIL' | 'OTRO' }) =>
    api.post<{ success: boolean; invitaciones_creadas: number; enlaces: { deportista_id: number; deportista: string; telefono: string; destinatario?: string; destinatario_tipo?: string; enlace: string }[]; sin_contacto: { deportista_id: number; deportista: string; motivo: string }[] }>(`/eventos/${id}/invitar/`, data),
  getParticipaciones: (id: number) =>
    api.get<ParticipacionEvento[]>(`/eventos/${id}/participaciones/`),
  getGanancias: (id: number) =>
    api.get<GananciaDeportista[]>(`/eventos/${id}/ganancias/`),
  getInscripciones: (id: number) =>
    api.get<ParticipacionCompetencia[]>(`/eventos/${id}/inscripciones/`),
  publicar: (id: number) =>
    api.patch<Evento>(`/eventos/${id}/publicar/`),
  finalizar: (id: number) =>
    api.patch<Evento>(`/eventos/${id}/finalizar/`),
};

export const participacionEventoService = {
  getAll: (params?: { evento_id?: number; deportista_id?: number; estado?: string }) => {
    const query = new URLSearchParams();
    if (params?.evento_id) query.append('evento_id', String(params.evento_id));
    if (params?.deportista_id) query.append('deportista_id', String(params.deportista_id));
    if (params?.estado) query.append('estado', params.estado);
    return api.get<ParticipacionEvento[]>(`/participaciones-evento/?${query.toString()}`);
  },
  getByToken: (token: string) =>
    api.get<ParticipacionEvento>(`/participaciones-evento/responder/${token}/`),
  responder: (token: string, data: { estado: 'CONFIRMADO' | 'RECHAZADO'; observaciones?: string }) =>
    api.post<{ success: boolean; message: string; participacion: ParticipacionEvento }>(`/participaciones-evento/responder/${token}/`, data),
  delete: (id: number) => api.delete(`/participaciones-evento/${id}/`),
  whatsappLink: (id: number) =>
    api.get<{ enlace: string; telefono: string; deportista: string }>(`/participaciones-evento/${id}/whatsapp_link/`),
  responderManual: (id: number, data: { estado: 'CONFIRMADO' | 'RECHAZADO' | 'INVITADO' | 'PENDIENTE'; observaciones?: string }) =>
    api.patch<ParticipacionEvento>(`/participaciones-evento/${id}/responder_manual/`, data),
};

export const gananciaDeportistaService = {
  getAll: (params?: { deportista_id?: number; evento_id?: number; estado?: string }) => {
    const query = new URLSearchParams();
    if (params?.deportista_id) query.append('deportista_id', String(params.deportista_id));
    if (params?.evento_id) query.append('evento_id', String(params.evento_id));
    if (params?.estado) query.append('estado', params.estado);
    return api.get<GananciaDeportista[]>(`/ganancias/?${query.toString()}`);
  },
  getById: (id: number) => api.get<GananciaDeportista>(`/ganancias/${id}/`),
  create: (data: GananciaDeportistaCreate) => {
    const formData = new FormData();
    formData.append('deportista', String(data.deportista));
    formData.append('evento', String(data.evento));
    formData.append('monto', String(data.monto));
    if (data.fecha_pago) formData.append('fecha_pago', data.fecha_pago);
    formData.append('metodo_pago', data.metodo_pago);
    formData.append('estado', data.estado);
    if (data.notas) formData.append('notas', data.notas);
    if (data.comprobante) formData.append('comprobante', data.comprobante);
    return api.post<GananciaDeportista>('/ganancias/', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
  },
  update: (id: number, data: Partial<GananciaDeportistaCreate>) => {
    const formData = new FormData();
    if (data.deportista !== undefined) formData.append('deportista', String(data.deportista));
    if (data.evento !== undefined) formData.append('evento', String(data.evento));
    if (data.monto !== undefined) formData.append('monto', String(data.monto));
    if (data.fecha_pago !== undefined) formData.append('fecha_pago', data.fecha_pago);
    if (data.metodo_pago !== undefined) formData.append('metodo_pago', data.metodo_pago);
    if (data.estado !== undefined) formData.append('estado', data.estado);
    if (data.notas !== undefined) formData.append('notas', data.notas);
    if (data.comprobante instanceof File) formData.append('comprobante', data.comprobante);
    return api.patch<GananciaDeportista>(`/ganancias/${id}/`, formData, { headers: { 'Content-Type': 'multipart/form-data' } });
  },
  delete: (id: number) => api.delete(`/ganancias/${id}/`),
  porDeportista: (deportistaId: number) =>
    api.get<GananciasPorDeportista>(`/ganancias/por_deportista/?deportista_id=${deportistaId}`),
  porEvento: (eventoId: number) =>
    api.get<GananciasPorDeportista>(`/ganancias/por_evento/?evento_id=${eventoId}`),
};

export const reporteService = {
  recaudacion: (params?: FiltrosReporte) => {
    const query = new URLSearchParams();
    if (params?.fecha_desde) query.append('fecha_desde', params.fecha_desde);
    if (params?.fecha_hasta) query.append('fecha_hasta', params.fecha_hasta);
    if (params?.club) query.append('club', String(params.club));
    if (params?.metodo_pago) query.append('metodo_pago', params.metodo_pago);
    if (params?.categoria) query.append('categoria', params.categoria);
    if (params?.estado_pago) query.append('estado_pago', params.estado_pago);
    return api.get<ReporteRecaudacion>(`/reportes/recaudacion/?${query.toString()}`);
  },
  inscripciones: (params?: FiltrosReporte) => {
    const query = new URLSearchParams();
    if (params?.fecha_desde) query.append('fecha_desde', params.fecha_desde);
    if (params?.fecha_hasta) query.append('fecha_hasta', params.fecha_hasta);
    if (params?.club) query.append('club', String(params.club));
    if (params?.competencia) query.append('evento', String(params.competencia));
    if (params?.categoria) query.append('categoria', params.categoria);
    if (params?.estado) query.append('estado', params.estado);
    return api.get<ReporteInscripciones>(`/reportes/inscripciones/?${query.toString()}`);
  },
  asistencia: (params?: FiltrosReporte) => {
    const query = new URLSearchParams();
    if (params?.fecha_desde) query.append('fecha_desde', params.fecha_desde);
    if (params?.fecha_hasta) query.append('fecha_hasta', params.fecha_hasta);
    if (params?.club) query.append('club', String(params.club));
    return api.get<ReporteAsistencia>(`/reportes/asistencia/?${query.toString()}`);
  },
  exportExcelRecaudacion: (params?: FiltrosReporte) => {
    const query = new URLSearchParams();
    if (params?.fecha_desde) query.append('fecha_desde', params.fecha_desde);
    if (params?.fecha_hasta) query.append('fecha_hasta', params.fecha_hasta);
    if (params?.club) query.append('club', String(params.club));
    if (params?.metodo_pago) query.append('metodo_pago', params.metodo_pago);
    if (params?.categoria) query.append('categoria', params.categoria);
    if (params?.estado_pago) query.append('estado_pago', params.estado_pago);
    return api.get(`/reportes/export_excel_recaudacion/?${query.toString()}`, { responseType: 'blob' }).then(r => r.data);
  },
  exportPdfRecaudacion: (params?: FiltrosReporte) => {
    const query = new URLSearchParams();
    if (params?.fecha_desde) query.append('fecha_desde', params.fecha_desde);
    if (params?.fecha_hasta) query.append('fecha_hasta', params.fecha_hasta);
    if (params?.club) query.append('club', String(params.club));
    if (params?.metodo_pago) query.append('metodo_pago', params.metodo_pago);
    if (params?.categoria) query.append('categoria', params.categoria);
    if (params?.estado_pago) query.append('estado_pago', params.estado_pago);
    return api.get(`/reportes/export_pdf_recaudacion/?${query.toString()}`, { responseType: 'blob' }).then(r => r.data);
  },
  exportExcelInscripciones: (params?: FiltrosReporte) => {
    const query = new URLSearchParams();
    if (params?.fecha_desde) query.append('fecha_desde', params.fecha_desde);
    if (params?.fecha_hasta) query.append('fecha_hasta', params.fecha_hasta);
    if (params?.club) query.append('club', String(params.club));
    if (params?.competencia) query.append('evento', String(params.competencia));
    if (params?.categoria) query.append('categoria', params.categoria);
    if (params?.estado) query.append('estado', params.estado);
    return api.get(`/reportes/export_excel_inscripciones/?${query.toString()}`, { responseType: 'blob' }).then(r => r.data);
  },
  exportPdfInscripciones: (params?: FiltrosReporte) => {
    const query = new URLSearchParams();
    if (params?.fecha_desde) query.append('fecha_desde', params.fecha_desde);
    if (params?.fecha_hasta) query.append('fecha_hasta', params.fecha_hasta);
    if (params?.club) query.append('club', String(params.club));
    if (params?.competencia) query.append('evento', String(params.competencia));
    if (params?.categoria) query.append('categoria', params.categoria);
    if (params?.estado) query.append('estado', params.estado);
    return api.get(`/reportes/export_pdf_inscripciones/?${query.toString()}`, { responseType: 'blob' }).then(r => r.data);
  },
  exportExcelAsistencia: (params?: FiltrosReporte) => {
    const query = new URLSearchParams();
    if (params?.fecha_desde) query.append('fecha_desde', params.fecha_desde);
    if (params?.fecha_hasta) query.append('fecha_hasta', params.fecha_hasta);
    if (params?.club) query.append('club', String(params.club));
    return api.get(`/reportes/export_excel_asistencia/?${query.toString()}`, { responseType: 'blob' }).then(r => r.data);
  },
  exportPdfAsistencia: (params?: FiltrosReporte) => {
    const query = new URLSearchParams();
    if (params?.fecha_desde) query.append('fecha_desde', params.fecha_desde);
    if (params?.fecha_hasta) query.append('fecha_hasta', params.fecha_hasta);
    if (params?.club) query.append('club', String(params.club));
    return api.get(`/reportes/export_pdf_asistencia/?${query.toString()}`, { responseType: 'blob' }).then(r => r.data);
  },
};

export function unwrapList<T>(data: T[] | { results: T[]; count: number }): T[] {
  return Array.isArray(data) ? data : data.results;
}

export default api;