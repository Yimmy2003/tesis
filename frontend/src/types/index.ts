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

export interface Deportista {
  id: number;
  nombre: string;
  apellido: string;
  fecha_nacimiento: string;
  fecha_inicio_entrenamiento: string;
  fecha_entrada_novato: string | null;
  es_novato: boolean;
  estado_pago: boolean;
  ultimo_pago_fecha: string | null;
  ultimo_pago_monto: number | null;
  categoria: string;
  tiempo_en_novato: string | null;
  activo: boolean;
}

export interface Tiempo {
  id: number;
  Deportista: number;
  nombre_deportista: string;
  estilo: 'libre' | 'espalda' | 'mariposa' | 'pecho';
  tiempo_segundos: number;
  fecha_registro: string;
  usuario: number;
  nombre_usuario: string;
}

export interface ConfigPago {
  id: number;
  monto_mensual: number;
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
  metodo_pago: 'efectivo' | 'transferencia';
  usuario: number;
  nombre_usuario: string;
  notas: string;
  numero_comprobante: string;
  comprobante_imagen: string | null;
}