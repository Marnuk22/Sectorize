import { useRef, useState } from 'react';
import { Plus, Search, Edit, Package, Eye, EyeOff, Trash2, Upload, Copy, Star, MoreHorizontal, Globe, Mic, PackagePlus, History, Barcode, Printer, Camera, Store, ChefHat, RefreshCw } from 'lucide-react';
import { useMenu } from '../../context/MenuContext';
import { useImpresoras } from '../../context/ImpresorasContext';
import { useAuth } from '../../context/AuthContext';
import { useModulos } from '../../hooks/useModulos';
import { useEscaner } from '../../hooks/useEscaner';
import { supabase } from '../../lib/supabase';
import { imprimirEtiqueta } from '../../logic/impresion';
import type { Producto } from '../../types';
import ModalProducto, { type DatosProducto } from '../Inventario/ModalProducto';
import ModalStock from '../Inventario/ModalStock';
import ModalImportar from '../Inventario/ModalImportar';
import ModalAjustePrecios from '../Inventario/ModalAjustePrecios';
import ModalCargaAudio from '../Inventario/ModalCargaAudio';
import ModalIngresoMercaderia from '../Inventario/ModalIngresoMercaderia';
import ModalKardexProducto from '../Inventario/ModalKardexProducto';
import ModalEscanerCamara from '../Inventario/ModalEscanerCamara';
import ModalProduccion from '../Inventario/ModalProduccion';
import ContenedorIngredientes from '../Inventario/ContenedorIngredientes';
import ContenedorDeposito from '../Inventario/ContenedorDeposito';
import { TrendingUp } from 'lucide-react';
import { Etiqueta, MenuFlotante, TarjetaProducto } from '../ui/ComponentesBase';

const ContenedorInventario = () => {
    const { productos, categorias, cargando, toggleActivo,toggleFavorito, togglePublicado, agregarCategoria, borrarCategoria, borrarProducto, generarCodigoBarras, recargarProductos, alcanceProductos, setAlcanceProductos } = useMenu();
    const { impresorasDeEtiquetas } = useImpresoras();
    const { negocio } = useAuth();
    const { tiene } = useModulos();
    const [vista, setVista] = useState<'productos' | 'ingredientes' | 'deposito'>('productos');
    const [sincronizandoTN, setSincronizandoTN] = useState<string | null>(null);
    const [errorTN, setErrorTN] = useState('');
    const [categoriaActiva, setCategoriaActiva] = useState<string | null>(null);
    const [busqueda, setBusqueda] = useState('');
    const [modalProducto, setModalProducto] = useState<Producto | null | undefined>(undefined);
    const [modalStock, setModalStock] = useState<Producto | null>(null);
    const [modalImportar, setModalImportar] = useState(false);
    const [modalCargaAudio, setModalCargaAudio] = useState(false);
    const [modalIngreso, setModalIngreso] = useState(false);
    const [modalKardex, setModalKardex] = useState<Producto | null>(null);
    const [modalProduccion, setModalProduccion] = useState<Producto | null>(null);
    const [modalEscaner, setModalEscaner] = useState(false);
    const [nuevaCategoria, setNuevaCategoria] = useState('');
    const [agregandoCategoria, setAgregandoCategoria] = useState(false);
    const [confirmarBorrar, setConfirmarBorrar] = useState<Producto | null>(null);
    const [borrando, setBorrando] = useState(false);
    const [errorBorrar, setErrorBorrar] = useState('');
    const [duplicando, setDuplicando] = useState<Partial<DatosProducto> | null>(null);
    const [modalPrecios, setModalPrecios] = useState(false);

    const handleEscaneoInventario = (codigo: string) => {
        const existente = productos.find(p => p.codigo_barras === codigo);
        if (existente) {
            setModalProducto(existente);
        } else {
            setBusqueda(codigo);
        }
    };

    const productosFiltrados = productos.filter(p => {
        const catActiva = categorias.find(c => c.id === categoriaActiva);
        const porCategoria = !categoriaActiva || p.categoria === catActiva?.nombre;
        const textoBusqueda = busqueda.toLowerCase();
        const porBusqueda =
            p.nombre.toLowerCase().includes(textoBusqueda) ||
            (p.codigo_barras?.toLowerCase().includes(textoBusqueda) ?? false);
        return porCategoria && porBusqueda;
    });

    const stockBajo = (p: Producto) => p.stock_minimo > 0 && p.stock_actual <= p.stock_minimo;
    const tieneStock = (p: Producto) => p.stock_minimo > 0;

    const handleAgregarCategoria = () => {
        if (nuevaCategoria.trim()) {
            agregarCategoria(nuevaCategoria.trim());
            setNuevaCategoria('');
            setAgregandoCategoria(false);
        }
    };

    if (cargando) return (
        <div className="flex items-center justify-center h-full bg-white">
            <div className="w-8 h-8 border-4 border-violet-600 border-t-transparent rounded-full animate-spin" />
        </div>
    );

    const handleBorrar = async () => {
        if (!confirmarBorrar) return;
        setBorrando(true);
        setErrorBorrar('');
        try {
            await borrarProducto(confirmarBorrar.id);
            setConfirmarBorrar(null);
        } catch (err: any) {
            if (err.message === 'TIENE_VENTAS') {
                setErrorBorrar('Este producto tiene ventas registradas. No se puede borrar, pero podés desactivarlo.');
            } else {
                setErrorBorrar('No se pudo borrar el producto.');
            }
        } finally {
            setBorrando(false);
        }
    };

    const handleDuplicar = (prod: Producto) => {
        setDuplicando({
            nombre: `${prod.nombre} (copia)`,
            descripcion: prod.descripcion ?? '',
            categoria: prod.categoria ?? '',
            precio_venta: prod.precio_venta,
            precio_costo: prod.precio_costo,
            stock_actual: 0,               // el stock no se copia (arranca en 0)
            stock_minimo: prod.stock_minimo,
            codigo_barras: null,           // el código de barras es único, no se copia
            activo: prod.activo,
            tipo_venta: prod.tipo_venta,
            unidad_medida: prod.unidad_medida,
            favorito: prod.favorito,
            publicado: prod.publicado,
            imagen_url: prod.imagen_url,
        });
        setModalProducto(null);  // abre el modal en modo crear
    };

    const handleImprimirEtiqueta = async (prod: Producto) => {
        if (!prod.codigo_barras) return; // el botón no debería estar visible sin código, por las dudas
        await imprimirEtiqueta({
            nombre: prod.nombre,
            precio: prod.precio_venta,
            codigoBarras: prod.codigo_barras,
            impresoras: impresorasDeEtiquetas().map(i => ({
                nombreSistema: i.nombre_sistema,
                dpi: i.dpi,
                anchoMm: i.ancho_mm,
                altoMm: i.alto_mm,
            })),
        });
    };

    const handleSincronizarTiendanube = async (prod: Producto) => {
        setSincronizandoTN(prod.id);
        setErrorTN('');
        try {
            const { data: { session } } = await supabase.auth.getSession();
            if (!session) throw new Error('No hay sesión activa');

            const res = await fetch(
                `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/tiendanube-sync-producto`,
                {
                    method: 'POST',
                    headers: {
                        'Authorization': `Bearer ${session.access_token}`,
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({ producto_id: prod.id }),
                }
            );
            const data = await res.json();
            if (!res.ok) throw new Error(data.error ?? 'No se pudo sincronizar con Tiendanube');
            await recargarProductos();
        } catch (err: any) {
            setErrorTN(err.message ?? 'No se pudo sincronizar con Tiendanube');
        } finally {
            setSincronizandoTN(null);
        }
    };

    useEscaner(handleEscaneoInventario, !modalEscaner);

    return (
        <div className="h-full flex flex-col bg-white overflow-hidden">
            {/* Pestañas Productos/Ingredientes/Depósito — según los módulos activos */}
            {(tiene('produccion') || tiene('deposito')) && (
                <div className="flex gap-1 bg-stone-100 p-1 m-3 mb-0 rounded-xl shrink-0 w-fit">
                    <button
                        onClick={() => setVista('productos')}
                        className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-colors ${vista === 'productos' ? 'bg-white shadow-sm text-stone-800' : 'text-stone-500'}`}
                    >
                        Productos
                    </button>
                    {tiene('produccion') && (
                        <button
                            onClick={() => setVista('ingredientes')}
                            className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-colors ${vista === 'ingredientes' ? 'bg-white shadow-sm text-stone-800' : 'text-stone-500'}`}
                        >
                            Ingredientes
                        </button>
                    )}
                    {tiene('deposito') && (
                        <button
                            onClick={() => setVista('deposito')}
                            className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-colors ${vista === 'deposito' ? 'bg-white shadow-sm text-stone-800' : 'text-stone-500'}`}
                        >
                            Depósito
                        </button>
                    )}
                </div>
            )}

            {vista === 'ingredientes' ? <ContenedorIngredientes /> : vista === 'deposito' ? <ContenedorDeposito /> : <>
            {/* Topbar */}
            <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3 px-4 py-3 bg-stone-50 border-b border-stone-200 shrink-0">
                <h2 className="text-lg font-bold text-stone-800 sm:flex-1">Inventario</h2>

                {/* En mobile esto es una tira con scroll horizontal — con
                    flex-wrap común, 5 botones + buscador terminan pidiendo
                    más filas de las que entran en pantalla y el contenedor
                    padre (overflow-hidden) recorta las últimas opciones en
                    vez de mostrarlas. Con scroll horizontal ninguna opción
                    queda inalcanzable. */}
                <div className="flex items-center gap-3 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 sm:flex-wrap sm:overflow-visible">
                    <div className="relative shrink-0 sm:flex-none">
                        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
                        <input
                            className="w-48 pl-9 pr-9 py-2 border border-stone-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
                            placeholder="Buscar por nombre o código de barras..."
                            value={busqueda}
                            onChange={e => setBusqueda(e.target.value)}
                        />
                        <button
                            onClick={() => setModalEscaner(true)}
                            className="absolute right-2 top-1/2 -translate-y-1/2 text-stone-400 hover:text-violet-600"
                            title="Escanear con la cámara"
                        >
                            <Camera size={15} />
                        </button>
                    </div>
                    <button
                        onClick={() => setModalImportar(true)}
                        className="flex items-center gap-2 border border-stone-200 hover:bg-stone-50 text-stone-600 px-4 py-2 rounded-xl text-sm font-medium whitespace-nowrap shrink-0"
                    >
                        <Upload size={16} /> Importar
                    </button>
                    <button
                        onClick={() => setModalCargaAudio(true)}
                        className="flex items-center gap-2 border border-stone-200 hover:bg-stone-50 text-stone-600 px-4 py-2 rounded-xl text-sm font-medium whitespace-nowrap shrink-0"
                    >
                        <Mic size={16} /> Cargar por audio
                    </button>
                    <button
                        onClick={() => setModalPrecios(true)}
                        className="flex items-center gap-2 border border-stone-200 hover:bg-stone-50 text-stone-600 px-4 py-2 rounded-xl text-sm font-medium whitespace-nowrap shrink-0"
                    >
                        <TrendingUp size={16} /> Ajustar precios
                    </button>
                    <button
                        onClick={() => setModalIngreso(true)}
                        className="flex items-center gap-2 border border-stone-200 hover:bg-stone-50 text-stone-600 px-4 py-2 rounded-xl text-sm font-medium whitespace-nowrap shrink-0"
                    >
                        <PackagePlus size={16} /> Ingreso de mercadería
                    </button>
                    <button
                        onClick={recargarProductos}
                        className="flex items-center gap-2 border border-stone-200 hover:bg-stone-50 text-stone-600 px-4 py-2 rounded-xl text-sm font-medium whitespace-nowrap shrink-0"
                    >
                        <RefreshCw size={16} /> Recargar catálogo
                    </button>
                    <select
                        value={alcanceProductos}
                        onChange={e => setAlcanceProductos(e.target.value as 'local' | 'negocio')}
                        className="border border-stone-200 rounded-xl text-sm px-2 py-2 text-stone-600 whitespace-nowrap shrink-0"
                    >
                        <option value="local">Sucursal</option>
                        <option value="negocio">Todo el negocio</option>
                    </select>
                    <button
                        onClick={() => setModalProducto(null)}
                        className="flex items-center gap-2 bg-violet-600 hover:bg-violet-700 text-white px-4 py-2 rounded-xl text-sm font-bold whitespace-nowrap shrink-0"
                    >
                        <Plus size={16} /> Nuevo producto
                    </button>
                </div>
            </div>

            {errorTN && (
                <button
                    onClick={() => setErrorTN('')}
                    className="flex items-center gap-2 px-4 py-2 bg-red-50 text-red-600 text-xs text-left shrink-0"
                >
                    {errorTN} (tocar para cerrar)
                </button>
            )}

            <div className="flex-1 min-h-0 flex flex-col lg:flex-row gap-4 p-4 overflow-hidden">
                {/* Sidebar categorías */}
                <div className="w-full lg:w-44 lg:flex-shrink-0 flex lg:flex-col gap-1 overflow-x-auto lg:overflow-y-auto no-scrollbar pb-2 lg:pb-0 shrink-0">
                    <button
                        onClick={() => setCategoriaActiva(null)}
                        className={`whitespace-nowrap shrink-0 lg:w-full text-left px-3 py-2 rounded-xl text-sm transition-colors ${!categoriaActiva ? 'bg-violet-50 shadow-sm font-medium text-violet-700 border border-violet-100' : 'text-stone-500 hover:bg-stone-50'}`}
                    >
                        Todos ({productos.length})
                    </button>
                    {categorias.map(cat => (
                        <div key={cat.id} className="flex items-center gap-1 group shrink-0 lg:w-full">
                            <button
                                onClick={() => setCategoriaActiva(cat.id === categoriaActiva ? null : cat.id)}
                                className={`whitespace-nowrap flex-1 text-left px-3 py-2 rounded-xl text-sm transition-colors ${
                                    categoriaActiva === cat.id
                                        ? 'bg-violet-50 shadow-sm font-medium text-violet-700 border border-violet-100'
                                        : 'text-stone-500 hover:bg-stone-50'
                                }`}
                            >
                                {cat.nombre} ({productos.filter(p => p.categoria === cat.nombre).length})
                            </button>
                            <button
                                onClick={() => borrarCategoria(cat.id)}
                                className="opacity-0 group-hover:opacity-100 text-red-400 hover:text-red-600 text-xs px-1 shrink-0"
                            >
                                ×
                            </button>
                        </div>
                    ))}

                    {agregandoCategoria ? (
                        <div className="flex lg:flex-col gap-1 shrink-0">
                            <input
                                autoFocus
                                className="w-32 lg:w-full px-3 py-2 border border-stone-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
                                placeholder="Nombre..."
                                value={nuevaCategoria}
                                onChange={e => setNuevaCategoria(e.target.value)}
                                onKeyDown={e => e.key === 'Enter' && handleAgregarCategoria()}
                            />
                            <div className="flex gap-1">
                                <button onClick={handleAgregarCategoria} className="flex-1 px-3 lg:px-0 py-1 bg-violet-600 text-white rounded-lg text-xs">Ok</button>
                                <button onClick={() => setAgregandoCategoria(false)} className="flex-1 px-3 lg:px-0 py-1 border border-stone-200 rounded-lg text-xs">×</button>
                            </div>
                        </div>
                    ) : (
                        <button
                            onClick={() => setAgregandoCategoria(true)}
                            className="whitespace-nowrap shrink-0 lg:w-full text-left px-3 py-2 text-xs text-stone-400 hover:text-stone-600 flex items-center gap-1"
                        >
                            <Plus size={12} /> Nueva categoría
                        </button>
                    )}
                </div>

                {/* Grid productos */}
                <div className="flex-1 min-h-0 overflow-y-auto">
                    {productosFiltrados.length === 0 ? (
                        <div className="flex items-center justify-center h-48 text-stone-400 text-sm">
                            {busqueda ? 'No se encontraron productos' : 'No hay productos en esta categoría'}
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 gap-3 content-start">
                            {productosFiltrados.map(prod => (
                                <TarjetaProducto
                                    key={prod.id}
                                    nombre={prod.nombre}
                                    precio={prod.precio_venta}
                                    alerta={stockBajo(prod)}
                                    pill={
                                        <Etiqueta tono={prod.activo ? 'exito' : 'neutral'}>
                                            {prod.activo ? 'Activo' : 'Inactivo'}
                                        </Etiqueta>
                                    }
                                    badges={
                                        <>
                                            {prod.favorito && <Star size={11} className="text-amber-400 fill-amber-400 shrink-0" />}
                                            {prod.publicado && <Globe size={11} className="text-sky-500 shrink-0" />}
                                        </>
                                    }
                                    stockInfo={
                                        tieneStock(prod)
                                            ? {
                                                texto: stockBajo(prod) ? `Stock bajo: ${prod.stock_actual}` : `Stock: ${prod.stock_actual}`,
                                                tono: stockBajo(prod) ? 'alerta' : 'exito',
                                            }
                                            : { texto: 'Sin seguimiento', tono: 'neutral' }
                                    }
                                    /* Sin onClick/interactiva a propósito: esta tarjeta lleva el menú
                                       ⋯ flotante (MenuAcciones) — ver el gotcha de stacking context
                                       documentado junto a `Tarjeta` en ComponentesBase.tsx. */
                                    acciones={
                                        <>
                                            <button
                                                onClick={() => setModalProducto(prod)}
                                                className="flex-1 py-1.5 border border-stone-200 rounded-lg text-xs flex items-center justify-center gap-1 hover:bg-stone-50"
                                            >
                                                <Edit size={11} /> Editar
                                            </button>
                                            {tieneStock(prod) && (
                                                <button
                                                    onClick={() => setModalStock(prod)}
                                                    className="flex-1 py-1.5 border border-stone-200 rounded-lg text-xs flex items-center justify-center gap-1 hover:bg-stone-50"
                                                >
                                                    <Package size={11} /> Stock
                                                </button>
                                            )}
                                            <MenuAcciones
                                                prod={prod}
                                                onDuplicar={() => handleDuplicar(prod)}
                                                onBorrar={() => { setConfirmarBorrar(prod); setErrorBorrar(''); }}
                                                onToggleActivo={() => toggleActivo(prod.id, !prod.activo)}
                                                onToggleFavorito={() => toggleFavorito(prod.id, !prod.favorito)}
                                                onTogglePublicado={() => togglePublicado(prod.id, !prod.publicado)}
                                                onVerKardex={() => setModalKardex(prod)}
                                                mostrarProduccion={tiene('produccion')}
                                                onProducir={() => setModalProduccion(prod)}
                                                onGenerarCodigo={() => generarCodigoBarras(prod.id)}
                                                onImprimirEtiqueta={() => handleImprimirEtiqueta(prod)}
                                                mostrarTiendanube={!!negocio?.tiendanube_store_id && prod.tipo_venta === 'unidad'}
                                                sincronizandoTiendanube={sincronizandoTN === prod.id}
                                                onSincronizarTiendanube={() => handleSincronizarTiendanube(prod)}
                                            />
                                        </>
                                    }
                                />
                            ))}
                        </div>
                    )}
                </div>
            </div>

            {/* Modales */}
            {modalProducto !== undefined && (//
                <ModalProducto
                    producto={modalProducto}
                    datosIniciales={duplicando ?? undefined}
                    onCerrar={() => { setModalProducto(undefined); setDuplicando(null); }}
                />
            )}
            {modalStock && (
                <ModalStock
                    producto={modalStock}
                    onCerrar={() => setModalStock(null)}
                />
            )}
            {modalImportar && (
                <ModalImportar onCerrar={() => setModalImportar(false)} />
            )}

            {modalPrecios && (
                <ModalAjustePrecios onCerrar={() => setModalPrecios(false)} />
            )}

            {modalCargaAudio && (
                <ModalCargaAudio onCerrar={() => setModalCargaAudio(false)} />
            )}

            {modalIngreso && (
                <ModalIngresoMercaderia onCerrar={() => setModalIngreso(false)} />
            )}

            {modalKardex && (
                <ModalKardexProducto producto={modalKardex} onCerrar={() => setModalKardex(null)} />
            )}

            {modalProduccion && (
                <ModalProduccion producto={modalProduccion} onCerrar={() => setModalProduccion(null)} />
            )}

            <ModalEscanerCamara
                abierto={modalEscaner}
                onCerrar={() => setModalEscaner(false)}
                onDetectar={codigo => {
                    setModalEscaner(false);
                    const existente = productos.find(p => p.codigo_barras === codigo);
                    if (existente) {
                        // Código leído y producto existe: abre su menú de acciones (modal de edición)
                        setModalProducto(existente);
                    } else {
                        // No existe en el catálogo: deja el código en el buscador para darlo de alta
                        setBusqueda(codigo);
                    }
                }}
            />

            {confirmarBorrar && (
                <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-5">
                        <div className="flex items-start gap-3 mb-4">
                            <div className="p-2 bg-red-50 rounded-xl shrink-0">
                                <Trash2 size={20} className="text-red-500" />
                            </div>
                            <div>
                                <h3 className="font-bold text-stone-800">Eliminar producto</h3>
                                <p className="text-sm text-stone-500 mt-1">
                                    ¿Seguro que querés eliminar <strong className="text-stone-700">{confirmarBorrar.nombre}</strong>? Esta acción no se puede deshacer.
                                </p>
                            </div>
                        </div>

                        {errorBorrar && (
                            <div className="flex items-start gap-2 p-3 bg-amber-50 rounded-xl text-amber-700 text-sm mb-3">
                                <span>{errorBorrar}</span>
                            </div>
                        )}

                        <div className="flex gap-2">
                            <button
                                onClick={() => { setConfirmarBorrar(null); setErrorBorrar(''); }}
                                className="flex-1 py-2.5 border border-stone-200 rounded-xl text-sm font-medium text-stone-600 hover:bg-stone-50"
                            >
                                Cancelar
                            </button>
                            {errorBorrar ? (
                                <button
                                    onClick={async () => {
                                        await toggleActivo(confirmarBorrar.id, false);
                                        setConfirmarBorrar(null);
                                        setErrorBorrar('');
                                    }}
                                    className="flex-1 py-2.5 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-sm font-bold"
                                >
                                    Desactivar
                                </button>
                            ) : (
                                <button
                                    onClick={handleBorrar}
                                    disabled={borrando}
                                    className="flex-1 py-2.5 bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white rounded-xl text-sm font-bold"
                                >
                                    {borrando ? 'Eliminando...' : 'Eliminar'}
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            )}
            </>}
        </div>
    );
};
// --- Menú de acciones secundarias de un producto ---
interface MenuAccionesProps {
    prod: Producto;
    onDuplicar: () => void;
    onBorrar: () => void;
    onToggleActivo: () => void;
    onToggleFavorito: () => void;
    onTogglePublicado: () => void;
    onVerKardex: () => void;
    mostrarProduccion: boolean;
    onProducir: () => void;
    onGenerarCodigo: () => void;
    onImprimirEtiqueta: () => void;
    mostrarTiendanube: boolean;
    sincronizandoTiendanube: boolean;
    onSincronizarTiendanube: () => void;
}

const MenuAcciones = ({ prod, onDuplicar, onBorrar, onToggleActivo, onToggleFavorito, onTogglePublicado, onVerKardex, mostrarProduccion, onProducir, onGenerarCodigo, onImprimirEtiqueta, mostrarTiendanube, sincronizandoTiendanube, onSincronizarTiendanube }: MenuAccionesProps) => {
    const [abierto, setAbierto] = useState(false);
    const botonRef = useRef<HTMLButtonElement>(null);

    const item = "w-full flex items-center gap-2 px-3 py-2 text-xs text-stone-600 hover:bg-stone-50 text-left transition-colors";

    return (
        <>
            <div className="relative">
                <button
                    ref={botonRef}
                    onClick={() => setAbierto(a => !a)}
                    className={`py-1.5 px-2 border rounded-lg text-xs transition-colors ${
                        abierto ? 'border-violet-200 bg-violet-50 text-violet-600' : 'border-stone-200 text-stone-500 hover:bg-stone-50'
                    }`}
                    title="Más acciones"
                >
                    <MoreHorizontal size={11} />
                </button>
            </div>

            {/* El menú va en un portal al body: dentro de la grilla lo
                recortaba el `overflow-y-auto` del contenedor y siempre
                abría para abajo, así que en las últimas filas se perdían
                las opciones de abajo. Ver `MenuFlotante`. */}
            <MenuFlotante
                abierto={abierto}
                anclaRef={botonRef}
                onCerrar={() => setAbierto(false)}
                ancho="w-44"
            >
                <button className={item} onClick={() => { onDuplicar(); setAbierto(false); }}>
                    <Copy size={12} className="text-stone-400" /> Duplicar
                </button>

                <button className={item} onClick={() => { onToggleFavorito(); setAbierto(false); }}>
                    <Star size={12} className={prod.favorito ? 'text-amber-400 fill-amber-400' : 'text-stone-400'} />
                    {prod.favorito ? 'Quitar de favoritos' : 'Marcar favorito'}
                </button>

                <button className={item} onClick={() => { onTogglePublicado(); setAbierto(false); }}>
                    <Globe size={12} className={prod.publicado ? 'text-sky-500' : 'text-stone-400'} />
                    {prod.publicado ? 'Quitar del catálogo' : 'Publicar en catálogo'}
                </button>

                <button className={item} onClick={() => { onVerKardex(); setAbierto(false); }}>
                    <History size={12} className="text-stone-400" /> Historial de stock
                </button>

                {mostrarProduccion && (
                    <button className={item} onClick={() => { onProducir(); setAbierto(false); }}>
                        <ChefHat size={12} className="text-stone-400" /> Producir
                    </button>
                )}

                {!prod.codigo_barras && (
                    <button className={item} onClick={() => { onGenerarCodigo(); setAbierto(false); }}>
                        <Barcode size={12} className="text-stone-400" /> Generar código de barras
                    </button>
                )}
                {prod.codigo_barras && (
                    <button className={item} onClick={() => { onImprimirEtiqueta(); setAbierto(false); }}>
                        <Printer size={12} className="text-stone-400" /> Imprimir etiqueta
                    </button>
                )}

                {mostrarTiendanube && (
                    <button
                        className={item}
                        disabled={sincronizandoTiendanube}
                        onClick={() => { onSincronizarTiendanube(); setAbierto(false); }}
                    >
                        <Store size={12} className={prod.tiendanube_producto_id ? 'text-sky-500' : 'text-stone-400'} />
                        {sincronizandoTiendanube
                            ? 'Sincronizando...'
                            : prod.tiendanube_producto_id ? 'Actualizar en Tiendanube' : 'Publicar en Tiendanube'}
                    </button>
                )}

                <div className="h-px bg-stone-100 my-1" />

                <button className={item} onClick={() => { onToggleActivo(); setAbierto(false); }}>
                    {prod.activo ? <EyeOff size={12} className="text-stone-400" /> : <Eye size={12} className="text-stone-400" />}
                    {prod.activo ? 'Desactivar' : 'Activar'}
                </button>

                <button
                    className="w-full flex items-center gap-2 px-3 py-2 text-xs text-red-600 hover:bg-red-50 text-left transition-colors"
                    onClick={() => { onBorrar(); setAbierto(false); }}
                >
                    <Trash2 size={12} /> Eliminar
                </button>
            </MenuFlotante>
        </>
    );
};
export default ContenedorInventario;