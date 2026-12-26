export interface Usuario {
  id: number;
  email: string;
  first_name?: string;
  last_name?: string;
  nombre?: string;
  apellido?: string;
  rol: 'admin' | 'profesor';
  fecha_ingreso?: string;
  fecha_alta?: string;
  fecha_baja?: string;
  sexo?: 'HOMBRE' | 'MUJER' | 'OTRO';
  genero?: 'MASCULINO' | 'FEMENINO' | 'NO_BINARIO' | 'OTRO';
  fecha_nacimiento?: string;
  foto?: string | null;
  foto_url?: string | null;
  experiencia?: string;
  perfil?: string;
  tipo_identificacion?: 'CEDULA' | 'PASAPORTE';
  numero_identificacion?: string;
  edad?: number;
}

export interface Representante {
  id?: number;
  tipo: 'legal' | 'emergencia';
  nombre: string;
  apellido: string;
  telefono: string;
  email: string;
  relacion: string;
  es_principal: boolean;
}

export interface Club {
  id: number;
  nombre: string;
  logo: string | null;
  logo_url: string | null;
  descripcion: string;
  direccion: string;
  telefono: string;
  email: string;
  activo: boolean;
  es_liga_cantonal: boolean;
  fecha_creacion: string;
  deportistas_count?: number;
}

export type ModalidadPago = 'MENSUAL' | 'SEMANAL' | 'POR_SESION' | 'DIARIO';

export interface PeriodoAdeudado {
  tipo: 'MES' | 'SEMANA' | 'SESION';
  inicio: string;
  fin: string;
  label: string;
  mes_correspondiente?: string;
  asistencia_id?: number;
}

export interface Deportista {
  id: number;
  nombre: string;
  apellido: string;
  fecha_nacimiento: string;
  numero_documento: string;
  fecha_inicio_entrenamiento: string;
  fecha_entrada_novato: string | null;
  es_novato: boolean;
  estado_pago: boolean;
  ultimo_pago_fecha: string | null;
  ultimo_pago_monto: number | null;
  categoria: string;
  tiempo_en_novato: string | null;
  requiere_revision_novato: boolean;
  meses_adeudados: string[];
  meses_adeudados_count: number;
  periodos_adeudados?: PeriodoAdeudado[];
  periodos_adeudados_count?: number;
  monto_tarifa?: string | number;
  modalidad_pago?: ModalidadPago;
  monto_personalizado?: string | number | null;
  activo: boolean;
  direccion: string;
  tipo_sangre: string;
  email_contacto: string;
  telefono: string;
  foto: string | null;
  foto_url: string | null;
  observaciones_medicas: string;
  representantes: Representante[];
  club: number | null;
  club_info: { id: number; nombre: string; logo_url: string | null; es_liga_cantonal?: boolean } | null;
  ultima_asistencia: { fecha: string; presente: boolean } | null;
  socio_asociado: { id: number; nombre: string; apellido: string; tipo_responsabilidad: string } | null;
  horarios_info: {
    id: number;
    hora: string;
    etiqueta: string;
    nombre: string;
    activo: boolean;
    dias_semana: string[];
  }[];
  fecha_alta?: string;
  fecha_baja?: string;
}

export interface Tiempo {
  id: number;
  Deportista: number;
  nombre_deportista: string;
  estilo: 'libre' | 'espalda' | 'mariposa' | 'pecho';
  distancia: number | null;
  tiempo_segundos: number;
  fecha_registro: string;
  usuario: number;
  nombre_usuario: string;
}

export interface Tarifa {
  id: number;
  monto_mensual: number;
  monto_semanal?: number;
  monto_sesion?: number;
  dia_limite_pagos: number;
  institucion_bancaria: string;
  tipo_cuenta: 'AHORROS' | 'CORRIENTE' | '';
  datos_cuenta: { titular?: string; numero?: string; tipo?: string };
  activa: boolean;
}

export interface PagoNovato {
  id: number;
  nombre: string;
  fecha_entrada_novato: string;
  tiempo_en_novato: string;
  ultimo_pago_fecha: string | null;
  ultimo_pago_monto: number | null;
  estado_pago: boolean;
  monto_actual: number;
}

export interface PagoNovatoResponse {
  id: number;
  nombre: string;
  apellido: string;
  es_novato: boolean;
  estado_pago: boolean;
  ultimo_pago_fecha: string | null;
  ultimo_pago_monto: number | null;
  meses_adeudados: string[];
  meses_adeudados_count: number;
  modalidad_pago?: ModalidadPago;
  monto_tarifa?: string | number;
  periodos_adeudados?: PeriodoAdeudado[];
  periodos_adeudados_count?: number;
}

export interface PagoModalState {
  show: boolean;
  id: number;
  nombre: string;
  monto: number;
  metodo: 'efectivo' | 'transferencia';
  numeroComprobante: string;
  comprobanteImagen: File | null;
}

export interface LoginResponse {
  access: string;
  refresh: string;
  user: {
    id: number;
    email: string;
    nombre: string;
    apellido: string;
    rol: 'admin' | 'profesor';
  };
}

export interface PagoHistorial {
  id: number;
  Deportista: number;
  nombre_deportista: string;
  monto: number;
  fecha_pago: string;
  mes_correspondiente: string;
  metodo_pago: 'efectivo' | 'transferencia';
  usuario: number;
  nombre_usuario: string;
  notas: string;
  numero_comprobante: string;
  comprobante_imagen: string | null;
  anulado: boolean;
  motivo_anulacion: string;
  anulado_por: number | null;
  anulado_por_nombre: string | null;
  fecha_anulacion: string | null;
}

export interface CobranzaItem {
  id: number;
  nombre: string;
  apellido: string;
  tiempo_en_novato: string | null;
  fecha_entrada_novato: string | null;
  modalidad_pago?: ModalidadPago;
  monto_tarifa?: string;
  meses_adeudados: string[];
  meses_adeudados_count: number;
  periodos_adeudados?: PeriodoAdeudado[];
  periodos_adeudados_count?: number;
  debe_mes_actual: boolean;
  monto_total: string;
}

export interface CobranzaResponse {
  count: number;
  next: string | null;
  previous: string | null;
  results: CobranzaItem[];
  cartera_total: string;
  morosos_actual: number;
  mes_actual: string;
  tarifa_mensual: string;
  tarifa_semanal?: string;
  tarifa_sesion?: string;
  dia_limite_pagos: number;
  institucion_bancaria?: string;
  tipo_cuenta?: string;
  datos_cuenta?: { titular?: string; numero?: string; tipo?: string };
  activa?: boolean;
}

export interface Horario {
  id: number;
  hora: string;
  etiqueta: string;
  activo: boolean;
  lunes: boolean;
  martes: boolean;
  miercoles: boolean;
  jueves: boolean;
  viernes: boolean;
  sabado: boolean;
  domingo: boolean;
  dias_semana: string[];
  nombre: string;
}

export interface Asistencia {
  id: number;
  deportista: number;
  nombre_deportista: string;
  fecha: string;
  horario: number;
  horario_nombre: string | null;
  presente: boolean;
  observaciones: string;
  registrado_por: number | null;
  nombre_registrado_por: string | null;
  fecha_registro: string;
}

export interface AsistenciaEstadisticas {
  total: number;
  presentes: number;
  ausentes: number;
  porcentaje: number;
}

export interface AsistenciaHistorialDia {
  fecha: string;
  horario?: number;
  horario_nombre?: string;
  total: number;
  presentes: number;
  ausentes: number;
  porcentaje: number;
  detalles: {
    deportista_id: number;
    nombre: string;
    presente: boolean;
      horario?: number;
    horario_nombre?: string;
    observaciones: string;
    fecha_registro: string | null;
  }[];
}

export interface AsistenciaResumenSemanal {
  semana_inicio: string;
  semana_fin: string;
  total_registros: number;
  total_presentes: number;
  porcentaje_semanal: number;
  clubes: {
    club_id: number;
    club_nombre: string;
    total_registros: number;
    presentes: number;
    porcentaje: number;
  }[];
}

export interface AsistenciaResumenPorFechas {
  fecha_desde: string;
  fecha_hasta: string;
  total_registros: number;
  total_presentes: number;
  porcentaje: number;
  clubes: {
    club_id: number;
    club_nombre: string;
    total_registros: number;
    presentes: number;
    porcentaje: number;
  }[];
  dias: {
    fecha: string;
    total: number;
    presentes: number;
    ausentes: number;
    porcentaje: number;
  }[];
}

export interface PersonaSemana {
  id: number;
  nombre: string;
  apellido: string;
  club_nombre: string;
  categoria: string;
  dias_asistidos: number;
  dias_totales: number;
  ultima_asistencia: string | null;
  estado: 'constante' | 'con_faltas';
}

export interface PersonasSemanaResponse {
  total: number;
  personas: PersonaSemana[];
}

export interface CartaJustificacionData {
  deportista: Deportista;
  institucion: string;
  nombreEvento: string;
  ciudad: string;
  fechaInicio: string;
  fechaFin: string;
  responsable: string;
  cargo: string;
  fechaEmision: string;
}

export interface CartaJustificacion {
  id: number;
  deportista: number;
  deportista_info: { id: number; nombre: string; apellido: string };
  evento: string;
  institucion: string;
  ciudad: string;
  fecha_inicio: string;
  fecha_fin: string;
  responsable: string;
  cargo: string;
  fecha_emision: string;
  archivo_pdf: string;
  archivo_pdf_url: string | null;
  origen: 'GENERADA' | 'SUBIDA';
  fecha_creacion: string;
  creado_por: number | null;
}

export interface Socio {
  id: number;
  nombre: string;
  apellido: string;
  fecha_nacimiento: string;
  numero_documento: string;
  email: string;
  telefono: string;
  direccion: string;
  estado: string;
  motivo_retiro: string;
  fecha_registro: string;
  edad: number;
  es_mayor_edad: boolean;
  clubes: { id: number; nombre: string; estado: string }[];
  deportistas_asociados: {
    id: number;
    nombre: string;
    apellido: string;
    tipo_responsabilidad: string;
    es_principal: boolean;
  }[];
}

export interface ParticipacionCompetencia {
  id: number;
  evento: number | null;
  competencia?: number | null;
  deportista: number;
  deportista_info: { id: number; nombre: string; apellido: string };
  evento_info?: { id: number; nombre: string; estado: string } | null;
  competencia_info?: { id: number; nombre: string; estado: string } | null;
  prueba: string;
  estilo: string;
  distancia: number;
  tiempo_segundos: number | null;
  posicion: number | null;
  eliminatoria: string;
  completado: boolean;
  descalificado: boolean;
  motivo_descalificacion: string;
  registrado_por: number | null;
  fecha_registro: string;
}

export interface Evento {
  id: number;
  nombre: string;
  descripcion: string;
  tipo: 'COMPETENCIA' | 'LOCAL' | 'REGIONAL' | 'NACIONAL' | 'INTERNACIONAL' | 'ENTRENAMIENTO' | 'CLINICA' | 'OTRO';
  fecha_inicio: string;
  fecha_fin: string;
  fecha_limite_inscripcion?: string | null;
  lugar: string;
  piscina: string;
  estado: 'BORRADOR' | 'PUBLICADO' | 'EN_CURSO' | 'FINALIZADO' | 'CANCELADO';
  club_organizador: number | null;
  club_organizador_info: { id: number; nombre: string } | null;
  creado_por: number | null;
  creado_por_info: { id: number; nombre: string } | null;
  fecha_creacion: string;
  fecha_actualizacion: string;
  participaciones_count: number;
}

export interface ParticipacionEvento {
  id: number;
  evento: number;
  evento_info: { id: number; nombre: string; fecha_inicio: string; fecha_fin: string; lugar: string; piscina: string };
  deportista: number;
  deportista_info: { id: number; nombre: string; apellido: string; telefono: string };
  estado: 'INVITADO' | 'CONFIRMADO' | 'RECHAZADO' | 'PENDIENTE';
  canal_contacto: 'WHATSAPP' | 'BOTON' | 'EMAIL' | 'OTRO';
  fecha_invitacion: string;
  fecha_respuesta: string | null;
  token_respuesta: string;
  observaciones: string;
  url_respuesta: string;
}

export interface ParticipacionEventoResponder {
  estado: 'CONFIRMADO' | 'RECHAZADO';
  observaciones?: string;
}

export interface GananciaDeportista {
  id: number;
  deportista: number;
  deportista_info: { id: number; nombre: string; apellido: string };
  evento: number;
  evento_info: { id: number; nombre: string; fecha_inicio: string; fecha_fin: string };
  monto: number;
  fecha_pago: string | null;
  metodo_pago: 'EFECTIVO' | 'TRANSFERENCIA' | 'OTRO';
  estado: 'PENDIENTE' | 'PAGADO' | 'ANULADO';
  notas: string;
  comprobante: string | null;
  comprobante_url: string | null;
  registrado_por: number | null;
  registrado_por_info: { id: number; nombre: string } | null;
  fecha_registro: string;
}

export interface GananciaDeportistaCreate {
  deportista: number;
  evento: number;
  monto: number;
  fecha_pago?: string;
  metodo_pago: 'EFECTIVO' | 'TRANSFERENCIA' | 'OTRO';
  estado: 'PENDIENTE' | 'PAGADO' | 'ANULADO';
  notas?: string;
  comprobante?: File | null;
}

export interface GananciasPorDeportista {
  ganancias: GananciaDeportista[];
  resumen: {
    total_pendiente: string;
    total_pagado: string;
    total_general: string;
  };
}

export interface ReporteRecaudacion {
  resumen: {
    total_general: string;
    cantidad_general: number;
    tarifa_mensual: string;
    dia_limite_pagos: number;
  };
  por_mes: { mes: string; total: string; cantidad: number }[];
  por_metodo: { metodo: string; total: string; cantidad: number }[];
  por_club: { club_id: number | null; club_nombre: string; total: string; cantidad: number }[];
  por_categoria: { categoria: string; total: string; cantidad: number }[];
  detalle: {
    id: number;
    Deportista__persona__nombre: string;
    Deportista__persona__apellido: string;
    Deportista__club__nombre: string | null;
    monto: number;
    fecha_pago: string;
    mes_correspondiente: string;
    metodo_pago: string;
    usuario__first_name: string | null;
    usuario__last_name: string | null;
  }[];
}

export interface ReporteInscripciones {
  resumen: {
    total_general: number;
    completados: number;
    pendientes: number;
    descalificados: number;
  };
  por_competencia: { competencia_id: number; competencia_nombre: string; fecha_inicio: string; fecha_fin: string; total: number }[];
  por_club: { club_id: number | null; club_nombre: string; total: number }[];
  por_categoria: { categoria: string; total: number }[];
  por_estado: { completados: number; descalificados: number; pendientes: number };
  detalle: {
    id: number;
    competencia__nombre: string;
    deportista__persona__nombre: string;
    deportista__persona__apellido: string;
    deportista__club__nombre: string | null;
    prueba: string;
    estilo: string;
    distancia: number;
    tiempo_segundos: number | null;
    posicion: number | null;
    eliminatoria: string;
    completado: boolean;
    descalificado: boolean;
    fecha_registro: string;
  }[];
}

export interface ReporteAsistencia {
  resumen: {
    total_registros: number;
    presentes: number;
    ausentes: number;
    porcentaje: number;
  };
  por_dia: { fecha: string; total: number; presentes: number; ausentes: number; porcentaje: number }[];
  por_club: { club_id: number | null; club_nombre: string; total: number; presentes: number; ausentes: number; porcentaje: number }[];
  detalle: {
    id: number;
    fecha: string;
    presente: boolean;
      observaciones: string;
    horario__hora: string | null;
    horario__etiqueta: string;
    deportista__persona__nombre: string;
    deportista__persona__apellido: string;
    deportista__club__nombre: string | null;
    registrado_por__first_name: string | null;
    registrado_por__last_name: string | null;
  }[];
}

export interface FiltrosReporte {
  fecha_desde?: string;
  fecha_hasta?: string;
  club?: number;
  metodo_pago?: string;
  categoria?: string;
  estado_pago?: string;
  competencia?: number;
  estado?: string;
}