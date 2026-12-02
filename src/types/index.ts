// src/types/index.ts

import type { UnidadMedida } from "../config/unidades";

// ============================================
// ENUMS — espejo exacto de los CHECK de la DB
// ============================================
export type RolUsuario    = 'dueño' | 'encargado' | 'empleado';
export type EstadoArqueo  = 'abierto' | 'cerrado';
export type EstadoVenta   = 'abierta' | 'cerrada' | 'cancelada';
export type MetodoPago    = string
export type EstadoPedido  = 'pendiente' | 'preparando' | 'listo' | 'entregado';
export type TipoMembresia = 'por_tiempo' | 'por_asistencias' | 'clase_suelta';
export type EstadoSuscripcion = 'activa' | 'vencida' | 'cancelada';
export type TipoMovimientoCaja = 'apertura' | 'venta_efectivo' | 'retiro' | 'deposito';
export type MotivoRetiro = 'proveedor' | 'banco' | 'gasto' | 'otro';
export type MotivoMovimientoStock = 'ingreso' | 'ajuste' | 'merma' | 'devolucion' | 'venta_online' | 'cancelacion_online' | 'produccion' | 'transferencia';

// Descuento de una venta tal como lo carga el usuario: `tipo` es la forma
// ($ o %) y `valor` lo tipeado (pesos o puntos porcentuales). El monto
// efectivamente aplicado se calcula SIEMPRE en src/logic/venta.ts y es el que
// se persiste en ventas.descuento.
export type TipoDescuento = 'monto' | 'porcentaje';

export interface DescuentoVenta {
    tipo:  TipoDescuento;
    valor: number;
}

export interface DescuentoAplicado extends DescuentoVenta {
    monto: number;
}

// ============================================
// ENTIDADES DB — snake_case, id: string (uuid)
// ============================================
export interface Local {
    id:            string;
    nombre:        string;
    tipo:          string;
    plan:          string;
    modulos:       string[];
    moneda:        string;
    idioma:        string;
    metodos_pago:  string[];
    creado_at:     string;
    slug: string | null;
    whatsapp: string | null;
    catalogo_activo: boolean;
    negocio_id: string;
    cuit: string | null;
}

export interface Negocio {
    id: string;
    nombre: string;
    dueño_id: string | null;
    creado_at: string;
    suscripcion_estado: 'prueba' | 'activa' | 'vencida' | 'cancelada';
    suscripcion_id: string | null;
    suscripcion_vence: string | null;
    prueba_vence: string | null;
    multisucursal: boolean;
    // Para el Botón de Arrepentimiento (reembolsar-pago) — último pago
    // aprobado de la suscripción, cuándo, y si ya se reembolsó.
    ultimo_pago_id: string | null;
    ultimo_pago_fecha: string | null;
    ultimo_pago_reembolsado: boolean;
    tiendanube_store_id: string | null;
    tiendanube_local_id: string | null;
}

// Add-on pago del negocio, cobrado dentro de la misma suscripción de MP.
// 'pendiente_invitacion': ya se cobra, falta la invitación manual a Factumono.
export type EstadoAddon = 'pendiente_invitacion' | 'activo';

export interface NegocioAddon {
    negocio_id:   string;
    addon:        'facturacion';
    estado:       EstadoAddon;
    activado_en:  string;
    invitado_en:  string | null;
    // Constancia del consentimiento informado al activar (ver gestionar-addon)
    consentimiento_en:      string | null;
    consentimiento_version: string | null;
    consentimiento_por:     string | null;
}

export interface Precio {
    clave: string; // 'base' | 'addon_<addon>'
    monto: number;
}

export interface Perfil {
    id:             string;
    local_id:       string | null;
    negocio_id:     string | null;
    nombre_usuario: string;
    rol:            RolUsuario;
    activo:         boolean;
    creado_at:      string;
    updated_at:     string;
}

export interface Sector {
    id:         string;
    local_id:   string;
    nombre:     string;
    capacidad:  number | null;
    estado:     'libre' | 'ocupado' | 'reservado';
    posicion_x: number;
    posicion_y: number;
    creado_at:  string;
}

export interface MesaDB {
    id:         string;
    sector_id:  string;
    local_id:   string;
    nombre:     string;
    capacidad:  number | null;
    estado:     'libre' | 'ocupado' | 'reservado';
    creado_at:  string;
}

export interface Categoria {
    id:        string;
    local_id:  string;
    nombre:    string;
    icono:     string | null;
    orden:     number;
    activa:    boolean;
}

export interface Producto {
    id:            string;
    local_id:      string | null;
    negocio_id:    string | null;
    nombre:        string;
    descripcion:   string | null;
    categoria:     string | null;
    precio_venta:  number;
    precio_costo:  number | null;
    stock_actual:  number;
    stock_minimo:  number;
    codigo_barras: string | null;
    activo:        boolean;
    creado_at:     string;
    updated_at:    string;
    tipo_venta: 'unidad' | 'granel';
    unidad_medida: 'unidad' | 'kg' | 'g' | 'l' | 'ml';
    favorito: boolean;
    publicado: boolean;
    imagen_url: string | null;
    alerta_enviada: boolean;
    eoff?: boolean;
    tiendanube_producto_id: string | null;
    tiendanube_variant_id: string | null;
}

export interface Arqueo {
    id:                    string;
    local_id:              string;
    usuario_id:            string;
    monto_inicial:         number;
    monto_final_esperado:  number | null;
    monto_final_real:      number | null;
    estado:                EstadoArqueo;
    fecha_apertura:        string;
    fecha_cierre:          string | null;
}

export interface Ingrediente {
    id:             string;
    local_id:       string;
    nombre:         string;
    unidad_medida:  string;
    stock_actual:   number;
    stock_minimo:   number;
    costo_unitario: number | null;
    activo:         boolean;
    creado_at:      string;
    updated_at:     string;
}

export interface Deposito {
    id:         string;
    negocio_id: string;
    nombre:     string;
    creado_at:  string;
}

export interface RecetaItem {
    id:             string;
    producto_id:    string;
    ingrediente_id: string;
    cantidad:       number;
}

export interface MovimientoStock {
    id:               string;
    local_id:         string;
    producto_id:      string;
    cantidad:         number;
    motivo:           MotivoMovimientoStock;
    costo_unitario:   number | null;
    nota:             string | null;
    usuario_id:       string | null;
    creado_at:        string;
}

export interface MovimientoCaja {
    id:                string;
    local_id:          string;
    arqueo_id:         string;
    tipo:              TipoMovimientoCaja;
    monto:             number;
    motivo_categoria:  MotivoRetiro | null;
    nota:              string | null;
    usuario_id:        string;
    creado_at:         string;
}

export interface Venta {
    id:          string;
    local_id:    string;
    arqueo_id:   string;
    usuario_id:  string;
    sector_id:   string | null;
    total:       number;
    metodo_pago: MetodoPago;
    estado:      EstadoVenta;
    fecha:       string;
    descuento:       number;
    descuento_tipo:  TipoDescuento;
    descuento_valor: number;
    editado_en:      string | null;
}

export interface DetalleVenta {
    id:              string;
    venta_id:        string;
    producto_id:     string;
    cantidad:        number;
    precio_unitario: number;
    subtotal:        number;
}
export interface Socio {
    id:                string;
    local_id:          string;
    nombre:            string;
    apellido:          string | null;
    telefono:          string | null;
    email:             string | null;
    dni:               string | null;
    fecha_nacimiento:  string | null;
    notas:             string | null;
    activo:            boolean;
    creado_at:         string;
}
export interface Membresia {
    id:                    string;
    local_id:              string;
    nombre:                string;
    precio:                number;
    duracion_dias:         number;
    tipo:                  TipoMembresia;
    cantidad_asistencias:  number | null;
    activo:                boolean;
    creado_at:             string;
}

export interface Suscripcion {
    id:                  string;
    local_id:            string;
    socio_id:            string;
    membresia_id:        string;
    venta_id:            string | null;
    fecha_inicio:        string;
    fecha_vencimiento:   string;
    asistencias_usadas:  number;
    estado:              EstadoSuscripcion;
    creado_at:           string;
}

export interface Clase {
    id:           string;
    local_id:     string;
    nombre:       string;
    dia_semana:   number | null;
    hora:         string | null;
    cupo_maximo:  number;
    activo:       boolean;
    creado_at:    string;
}

export interface Asistencia {
    id:         string;
    local_id:   string;
    socio_id:   string;
    clase_id:   string | null;
    fecha:      string;
}

// ============================================
// MONITOREO — sesiones activas y métricas de página
// Tablas: sesiones_activas, eventos_visita (ver migraciones 20261201000000 y 20261202000000)
// ============================================
export interface SesionActiva {
    user_id:        string;
    nombre_usuario: string;
    local_id:       string | null;
    nombre_local:   string | null;
    negocio_id:     string | null;
    ruta:           string;
    ultimo_latido:  string;
    creado_at:      string;
}

export interface EventoVisita {
    id:         string;
    visitor_id: string;
    user_id:    string | null;
    local_id:   string | null;
    negocio_id: string | null;
    ruta:       string;
    creado_at:  string;
}

export interface MetricasPagina {
    visitantesUnicos: number;
    visitantesHoy:    number;
    visitasTotales:   number;
    visitasHoy:       number;
}

export interface VisitaPorDia {
    dia:       string; // YYYY-MM-DD
    visitantes: number;
    visitas:   number;
}

export interface SesionActivaUI {
    user_id:       string;
    nombreUsuario: string;
    nombreLocal:   string;
    ruta:          string;
    hace:          string; // "hace 2 min"
}

// ============================================
// TIPOS UI — solo frontend, nunca van a la DB
// ============================================
export type EstadoMesa = 'libre' | 'ocupada' | 'reservada';

export interface ItemPedidoUI {
    id:        string;
    nombre:    string;
    precio:    number;
    categoria: string | null;
    cantidad:  number;
    notas?:    string;
    tipo_venta?: 'unidad' | 'granel';  
    unidad_medida?: UnidadMedida;
}

export interface MesaUI {
    id:         string;
    nombre:     string;
    estado:     EstadoMesa;
    capacidad?: number;
    aConfirmar: ItemPedidoUI[];
    pedidos:    ItemPedidoUI[];
    pos_x?: number | null;
    pos_y?: number | null;
    
}

export interface SectorUI {
    id:     string;
    nombre: string;
    mesas:  MesaUI[];
}

export interface VentaUI {
    id:          string;
    fecha:       Date;
    items:       ItemPedidoUI[];
    total:       number;
    mesa:        MesaUI;
    metodoPago:  MetodoPago;
}

export interface ArqueoUI {
    id:                    string;
    montoInicial:          number;
    montoFinalReal:        number | null;
    montoFinalEsperado:    number | null;
    fechaApertura:         Date;
    fechaCierre:           Date | null;
    estado:                EstadoArqueo;
}

export interface MovimientoCajaUI {
    id:               string;
    tipo:             TipoMovimientoCaja;
    monto:            number;
    motivoCategoria:  MotivoRetiro | null;
    nota:             string | null;
    fecha:            Date;
}

export interface MovimientoStockUI {
    id:              string;
    cantidad:        number;
    motivo:          MotivoMovimientoStock;
    costoUnitario:   number | null;
    nota:            string | null;
    fecha:           Date;
}

// Venta con relaciones cargadas (para historial)
export interface VentaConDetalle extends Venta {
    detalles: DetalleVenta[];
    sector?:  Sector;
}

export interface SocioConEstado extends Socio {
    suscripcionActiva:  Suscripcion | null;
    membresia:          Membresia | null;
    diasRestantes:      number | null;
    estadoMembresia:    'al_dia' | 'por_vencer' | 'vencido' | 'sin_membresia';
}