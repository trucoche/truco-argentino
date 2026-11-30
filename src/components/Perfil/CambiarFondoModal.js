import React, { useState, useCallback } from 'react';
import Cropper from 'react-easy-crop';
import { API_URL as BASE_URL } from '../../config';
import PopupMadera, { confirmarPopup, mostrarAviso } from '../Popup/PopupMadera';
import { BANNERS, estaDisponible } from '../../constants/personalizacion';

const API_BASE = `${BASE_URL}/api`;

const C = {
  dorado: '#FFB627', doradoClaro: '#FFD668', doradoOscuro: '#C9860E',
  crema: '#FFF8ED', chocolate: '#4A2C2A',
  crimson: '#E8483A'
};

const COSTO_FONDO = 20;
// Relación ancho/alto del recorte — banner horizontal (va detrás de toda
// la tarjeta de encabezado del Perfil, mucho más ancha que alta).
const ASPECTO_RECORTE = 3 / 1;

// Centésimo pase: primera pantalla de "comprar" un cosmético real (no un
// placeholder como "Comprar" en la Tienda) — acá SÍ se descuentan monedas
// de verdad al aceptar. Requiere el paquete `react-easy-crop` (correr
// `npm install react-easy-crop` en este repo antes de probar esto — no
// existía ninguna librería de recorte de imagen en el proyecto todavía).
function crearImagenElement(url) {
  return new Promise((resolve, reject) => {
    const imagen = new Image();
    imagen.addEventListener('load', () => resolve(imagen));
    imagen.addEventListener('error', (err) => reject(err));
    imagen.setAttribute('crossOrigin', 'anonymous');
    imagen.src = url;
  });
}

async function recortarImagen(imagenSrc, areaRecortadaPx) {
  const imagen = await crearImagenElement(imagenSrc);
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  canvas.width = areaRecortadaPx.width;
  canvas.height = areaRecortadaPx.height;
  ctx.drawImage(
    imagen,
    areaRecortadaPx.x, areaRecortadaPx.y, areaRecortadaPx.width, areaRecortadaPx.height,
    0, 0, areaRecortadaPx.width, areaRecortadaPx.height
  );
  return canvas.toDataURL('image/jpeg', 0.88);
}

// Pase 630: rango que desbloquea cada banner del set "Sol de Mayo" (ver rangoMin en constants/personalizacion.js).
const NOMBRES_RANGO_SET = { 4: 'Gaucho', 8: 'Caudillo', 10: 'Martín Fierro' };

export default function CambiarFondoModal({ token, saldoActual, onCerrar, onFondoActualizado, tieneFondo = false, usuario = null }) {
  const [archivoSrc, setArchivoSrc] = useState(null);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [areaRecortadaPx, setAreaRecortadaPx] = useState(null);
  const [aceptaNormas, setAceptaNormas] = useState(false);
  const [aceptaCosto, setAceptaCosto] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');

  const onCropComplete = useCallback((_areaRecortada, areaRecortadaPxNueva) => {
    setAreaRecortadaPx(areaRecortadaPxNueva);
  }, []);

  const elegirArchivo = (e) => {
    const archivo = e.target.files?.[0];
    if (!archivo) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(archivo.type)) {
      setError('Elegí una imagen PNG, JPG o WEBP');
      return;
    }
    if (archivo.size > 8 * 1024 * 1024) {
      setError('La imagen es demasiado pesada (máximo 8MB)');
      return;
    }
    setError('');
    const reader = new FileReader();
    reader.onload = () => setArchivoSrc(reader.result);
    reader.readAsDataURL(archivo);
  };

  // Pase 324: "Eliminar fondo" — restablece el fondo por defecto (gratis).
  const eliminarFondo = async () => {
    if (enviando) return;
    setEnviando(true);
    setError('');
    try {
      const res = await fetch(`${API_BASE}/usuarios/fondo-perfil`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || 'No se pudo eliminar el fondo');
        return;
      }
      if (onFondoActualizado) onFondoActualizado(null);
      onCerrar();
    } catch (err) {
      console.error('Error eliminando fondo de perfil:', err);
      setError('No se pudo conectar con el servidor');
    } finally {
      setEnviando(false);
    }
  };

  // Pase 630: elegir uno de los banners del juego (gratis). Si tenía una foto propia, se reemplaza (con confirmación).
  const kit = !!(usuario && usuario.kit_fundador);
  const esSponsor = !!(usuario && usuario.es_sponsor);
  const primeraCompra = !!(usuario && usuario.primera_compra);   // Pase 707
  const pioneroLiga = !!(usuario && usuario.pionero_liga);   // Pase 783
  const rangoId = (usuario && usuario.rango_max) || 0;
  const bannerActual = tieneFondo ? null : ((usuario && usuario.banner_id) || 'base');

  const elegirBanner = async (item) => {
    if (enviando) return;
    if (!estaDisponible(item, { kitFundador: kit, esSponsor, primeraCompra, pioneroLiga, rangoId })) {
      const motivo = item.soloKit ? 'Es parte del Kit de Beta Tester, que se regaló a quienes probaron TrucoChe en la etapa de pruebas.'
        : item.soloSponsor ? 'Es un diseño exclusivo de quienes apoyan el proyecto.'
        : item.soloPrimeraCompra ? 'Es el regalo por tu primera compra de mates: se desbloquea solo apenas se acredita.'
        : item.soloPioneroLiga ? 'Es el premio del evento Pionero de la Liga: se desbloquea al completar las partidas de Liga que pide el evento.'
        : `Se desbloquea al llegar al rango ${NOMBRES_RANGO_SET[item.rangoMin] || ''} en la Liga Criolla.`;
      mostrarAviso({ titulo: 'Banner bloqueado', mensaje: motivo, botones: [{ texto: 'Entendido', tipo: 'dorado' }] });
      return;
    }
    if (item.id === bannerActual) return;
    if (tieneFondo) {
      const ok = await confirmarPopup({
        titulo: 'Reemplazar tu fondo',
        mensaje: 'Vas a dejar tu foto y usar este banner. Si después querés volver a tu foto, tenés que subirla de nuevo y pagar ' + COSTO_FONDO + ' mates.',
        textoSi: 'Usar banner',
        textoNo: 'Cancelar',
        tipoSi: 'celeste',
      });
      if (!ok) return;
    }
    setEnviando(true);
    setError('');
    try {
      const res = await fetch(`${API_BASE}/usuarios/personalizacion`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ banner_id: item.id }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || 'No se pudo cambiar el banner');
        return;
      }
      if (tieneFondo) {
        const r2 = await fetch(`${API_BASE}/usuarios/fondo-perfil`, { method: 'DELETE', headers: { 'Authorization': `Bearer ${token}` } });
        if (!r2.ok) { setError('Se eligió el banner, pero no se pudo quitar tu foto. Probá con "Eliminar fondo".'); if (onFondoActualizado) onFondoActualizado(null); return; }
      }
      if (onFondoActualizado) onFondoActualizado(null);
      onCerrar();
    } catch (err) {
      console.error('Error eligiendo banner:', err);
      setError('No se pudo conectar con el servidor');
    } finally {
      setEnviando(false);
    }
  };

  const puedeAceptar = archivoSrc && areaRecortadaPx && aceptaNormas && aceptaCosto && !enviando;
  const saldoInsuficiente = Math.round(Number(saldoActual) || 0) < COSTO_FONDO;

  const confirmar = async () => {
    if (!puedeAceptar) return;
    setEnviando(true);
    setError('');
    try {
      const imagenRecortada = await recortarImagen(archivoSrc, areaRecortadaPx);
      const res = await fetch(`${API_BASE}/usuarios/fondo-perfil`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ imagen: imagenRecortada })
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || 'No se pudo cambiar el fondo');
        return;
      }

      if (onFondoActualizado) onFondoActualizado(data.fondo_perfil_url);
      onCerrar();
    } catch (err) {
      console.error('Error cambiando fondo de perfil:', err);
      setError('No se pudo conectar con el servidor');
    } finally {
      setEnviando(false);
    }
  };

  // Pase 325: pop-up de madera (cinta, placa con tachas, botones píldora 3D, X en chip carmesí).
  const deshabilitado = !puedeAceptar || saldoInsuficiente;
  const botones = [];
  if (tieneFondo && !archivoSrc) {
    botones.push({
      texto: enviando ? 'Eliminando...' : 'Eliminar fondo (restablecer por defecto)',
      tipo: 'carmesi', onClick: eliminarFondo, disabled: enviando,
    });
  }
  botones.push({ texto: 'Cancelar', tipo: 'carmesi', onClick: onCerrar });
  botones.push({
    tipo: 'verde',
    disabled: deshabilitado,
    onClick: confirmar,
    contenido: enviando ? 'Guardando...' : (
      <>
        Aceptar <img src="/assets/images/moneda.png" alt="" /> {COSTO_FONDO}
      </>
    ),
  });

  return (
    <PopupMadera
      visible
      titulo="Cambiar fondo"
      cinta="dorada"
      anchoMax={480}
      scroll
      centrado={false}
      onCerrar={onCerrar}
      botones={botones}
    >
      {!archivoSrc && (
        <div style={estilos.bannersBloque}>
          <div style={estilos.bannersTitulo}>Elegí un banner del juego <span style={estilos.gratis}>GRATIS</span></div>
          <div style={estilos.bannersFila}>
            {BANNERS.filter((b) => estaDisponible(b, { kitFundador: kit, esSponsor, primeraCompra, pioneroLiga, rangoId }) || bannerActual === b.id).map((item) => {   // Pase 698: solo los que el jugador tiene
              const libre = estaDisponible(item, { kitFundador: kit, esSponsor, primeraCompra, pioneroLiga, rangoId });
              const activo = bannerActual === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => elegirBanner(item)}
                  aria-pressed={activo}
                  disabled={enviando}
                  style={{ ...estilos.bannerTile, ...(activo ? estilos.bannerTileActivo : null), ...(!libre ? estilos.bannerTileBloqueado : null) }}
                >
                  <img src={item.imagen} alt="" style={{ width: 98, height: 98 / item.proporcion, objectFit: 'contain' }} />
                  <div style={estilos.bannerNombre}>{item.nombre}</div>
                  {activo && <span style={estilos.bannerTilde} aria-hidden="true">✓</span>}
                  {!libre && <span style={estilos.bannerCandado} aria-hidden="true">🔒</span>}
                </button>
              );
            })}
          </div>
          <div style={estilos.bannersSeparador}>o subí tu propia foto ({COSTO_FONDO} mates)</div>
        </div>
      )}
      {!archivoSrc ? (
        <label style={estilos.elegirArchivo}>
          <span style={estilos.elegirArchivoIcono}>🖼️</span>
          <span>Elegí una foto de tu dispositivo</span>
          <input type="file" accept="image/png,image/jpeg,image/webp" onChange={elegirArchivo} style={{ display: 'none' }} />
        </label>
      ) : (
        <div style={estilos.cropArea}>
          <Cropper
            image={archivoSrc}
            crop={crop}
            zoom={zoom}
            aspect={ASPECTO_RECORTE}
            onCropChange={setCrop}
            onZoomChange={setZoom}
            onCropComplete={onCropComplete}
          />
        </div>
      )}

      {archivoSrc && (
        <div style={estilos.zoomFila}>
          <span style={estilos.zoomLabel}>🔍</span>
          <input
            type="range" min={1} max={3} step={0.05} value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
            style={estilos.zoomSlider}
          />
        </div>
      )}

      {error && <div style={estilos.errorBox}>{error}</div>}
      {saldoInsuficiente && !error && (
        <div style={estilos.errorBox}>No te alcanzan los mates — te faltan {COSTO_FONDO - Math.round(Number(saldoActual) || 0)}.</div>
      )}

      <div style={estilos.terminos}>
        <div style={estilos.terminosTitulo}>Antes de guardar, confirmá estas dos cosas:</div>
        <label style={estilos.checkFila}>
          <input type="checkbox" checked={aceptaNormas} onChange={(e) => setAceptaNormas(e.target.checked)} />
          <span>La imagen es apta para todo público: sin desnudos, violencia explícita, contenido ofensivo ni mensajes de odio. Si no lo cumple, mi cuenta puede ser sancionada.</span>
        </label>
        <label style={estilos.checkFila}>
          <input type="checkbox" checked={aceptaCosto} onChange={(e) => setAceptaCosto(e.target.checked)} />
          <span>Estoy de acuerdo con que este cambio cuesta <strong>{COSTO_FONDO} mates</strong>, que se debitan de mi saldo.</span>
        </label>
      </div>
    </PopupMadera>
  );
}

const estilos = {
  bannersBloque: { marginBottom: 12 },
  bannersTitulo: { fontWeight: 800, fontSize: 14, color: C.chocolate, marginBottom: 6 },
  gratis: { marginLeft: 6, padding: '1px 7px', borderRadius: 8, background: '#3FA34D', color: '#fff', fontSize: 11, fontWeight: 800, verticalAlign: 'middle' },
  bannersFila: { display: 'flex', gap: 10, padding: '8px 6px 6px 2px', overflowX: 'auto' },
  bannerTile: {
    position: 'relative', flex: '0 0 112px', width: 112, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', alignItems: 'center',
    padding: '8px 6px', borderRadius: 12, border: '2px solid rgba(74,44,42,0.35)', background: 'rgba(255,255,255,0.35)', cursor: 'pointer', fontFamily: 'inherit',
  },
  bannerTileActivo: { borderColor: '#C9860E', background: '#FFE9B0', borderWidth: 3, padding: '7px 5px' },
  bannerTileBloqueado: { opacity: 0.55 },
  bannerNombre: { marginTop: 4, fontWeight: 800, fontSize: 11.5, color: C.chocolate },
  bannerTilde: { position: 'absolute', top: -7, right: -7, width: 22, height: 22, borderRadius: 11, background: '#3FA34D', border: '2px solid #000', color: '#fff', fontSize: 12, fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center' },
  bannerCandado: { position: 'absolute', top: 4, right: 6, fontSize: 15 },
  bannersSeparador: { marginTop: 6, textAlign: 'center', fontWeight: 700, fontSize: 12, color: '#7a6660' },
  elegirArchivo: {
    display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
    gap: 8, height: 200, border: `3px dashed ${C.chocolate}55`, borderRadius: 14,
    background: '#fff', color: '#7a6660', fontWeight: 700, fontSize: 14,
    cursor: 'pointer', textAlign: 'center', padding: 16
  },
  elegirArchivoIcono: { fontSize: 32 },
  cropArea: {
    position: 'relative', width: '100%', height: 220,
    borderRadius: 14, overflow: 'hidden', border: `2px solid ${C.chocolate}`,
    background: '#222'
  },
  zoomFila: { display: 'flex', alignItems: 'center', gap: 10, marginTop: 10 },
  zoomLabel: { fontSize: 14 },
  zoomSlider: { flex: 1 },
  errorBox: {
    background: '#ffe0dd', border: `2px solid ${C.crimson}`, color: '#c2352a',
    borderRadius: 10, padding: '8px 10px', marginTop: 12, fontWeight: 700, fontSize: 12.5
  },
  terminos: { marginTop: 16 },
  terminosTitulo: { fontWeight: 700, fontSize: 13, color: C.chocolate, marginBottom: 8 },
  checkFila: {
    display: 'flex', alignItems: 'flex-start', gap: 8, marginBottom: 8,
    fontSize: 12, color: '#5a4a45', lineHeight: 1.4, cursor: 'pointer'
  },
  botonera: { display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 16 },
  btnCancelar: {
    fontFamily: "'Fredoka', sans-serif", fontWeight: 600, fontSize: 14,
    background: '#fff', color: C.chocolate, border: `2px solid ${C.chocolate}`,
    borderRadius: 10, padding: '9px 16px', cursor: 'pointer'
  },
  btnAceptar: {
    fontFamily: "'Fredoka', sans-serif", fontWeight: 700, fontSize: 14,
    background: `linear-gradient(180deg, ${C.doradoClaro}, ${C.dorado})`, color: C.chocolate,
    border: `2px solid ${C.chocolate}`, borderRadius: 10, padding: '9px 18px',
    boxShadow: `0 3px 0 ${C.doradoOscuro}`, cursor: 'pointer',
    display: 'flex', alignItems: 'center', gap: 6
  },
  btnAceptarDisabled: {
    background: '#ccc', color: '#888', border: '2px solid #999', boxShadow: 'none', cursor: 'not-allowed'
  },
  monedaIcono: { width: 16, height: 16, objectFit: 'contain' },
  btnEliminarFondo: {
    width: '100%', marginTop: 12, fontFamily: "'Fredoka', sans-serif", fontWeight: 700, fontSize: 14,
    background: '#E74C3C', color: '#fff', border: '3px solid #000', borderRadius: 12,
    padding: '10px 14px', boxShadow: '0 3px 0 #78281F', cursor: 'pointer'
  },
};