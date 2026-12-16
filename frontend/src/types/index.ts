export interface Usuario {
  id: number;
  email: string;
  first_name?: string;
  last_name?: string;
  nombre?: string;
  apellido?: string;
  rol: 'admin' | 'profesor';
  fecha_ingreso?: string;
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

export interface ConfigPago {
  id: number;
  monto_mensual: number;
  dia_limite_pagos?: number;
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
  meses_adeudados: string[];
  meses_adeudados_count: number;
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
  dia_limite_pagos: number;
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

export interface Competencia {
  id: number;
  nombre: string;
  descripcion: string;
  tipo: string;
  fecha_inicio: string;
  fecha_fin: string;
  fecha_limite_inscripcion: string | null;
  lugar: string;
  piscina: string;
  estado: string;
  club_organizador: number | null;
  club_organizador_info: { id: number; nombre: string } | null;
  creado_por: number | null;
  fecha_creacion: string;
  participantes_count: number;
}

export interface ParticipacionCompetencia {
  id: number;
  competencia: number;
  deportista: number;
  deportista_info: { id: number; nombre: string; apellido: string };
  competencia_info: { id: number; nombre: string; estado: string };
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