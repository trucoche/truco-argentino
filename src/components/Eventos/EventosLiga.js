import { useState, useEffect, useCallback } from 'react';
import { API_URL as BASE_URL } from '../../config';
import { ANILLOS, BANNERS, MAZOS } from '../../constants/personalizacion';

// Pase 659: tarjetitas de eventos (Temporada Inaugural, Pack de inauguración, Pionero). Viven en el LOBBY: cada una abre un cartel
// grande con toda la información (estilo "evento" de los juegos móviles). Los textos vienen del backend
// (GET /api/salas/ranked/rangos → eventos); acá solo se les da color e ícono.

const C = { crema: '#FFF8ED', chocolate: '#4A2C2A', dorado: '#F5B041', doradoClaro: '#FFD668' };

export const EVENTO_ESTILO = {
  temporada_inaugural: { fondo: 'linear-gradient(135deg, #1B3A6B, #10244A)', borde: '#9CD3F5', color: '#9CD3F5', icono: '/assets/images/evento-temporada-inaugural.png', etiqueta: 'TEMPORADA', completa: true, sol: true },
  pionero: { fondo: 'linear-gradient(135deg, #1E4E7A, #12304D)', borde: '#9CD3F5', color: '#9CD3F5', icono: '/assets/images/icono-logros.png', etiqueta: 'PIONERO' },
  pack_inauguracion: { fondo: 'linear-gradient(135deg, #8A3B12, #5E2408)', borde: '#F5B041', color: '#F5B041', icono: '/assets/images/caja-inauguracion.png', etiqueta: 'OFERTA' },
  // Pase 740: Black Friday (se abre y se cierra solo por fecha, ver truco-backend/src/promociones.js).
  black_friday: { fondo: 'linear-gradient(135deg, #222222, #050505)', borde: '#F5B041', color: '#FFD668', icono: '/assets/images/regalo.png', etiqueta: 'BLACK FRIDAY' },
  // Pase 744: Día Nacional del Mate (30/11): celeste y blanco con el Sol de Mayo. Regalo automático al abrir el lobby (ver truco-backend/src/eventoMate.js).
  dia_del_mate: { fondo: 'linear-gradient(135deg, #3E8CC4, #1B4F82)', borde: '#FFFFFF', color: '#FFE9A8', icono: '/assets/images/evento-dia-del-mate.png', etiqueta: 'DÍA DEL MATE', personajes: { izquierda: '/assets/images/evento-mate-gaucha.png', derecha: '/assets/images/evento-mate-gaucho.png' } },
};
// Pase 782: Día Nacional del Gaucho (6/12): mismos personajes del Día del Mate sobre fondo cuero; trae `versos` que rotan en el cartel.
EVENTO_ESTILO.dia_del_gaucho = { fondo: 'linear-gradient(135deg, #7A4824, #4A2810)', borde: '#F5D58A', color: '#F5D58A', icono: '/assets/images/evento-dia-del-gaucho.png', etiqueta: 'DÍA DEL GAUCHO', personajes: { izquierda: '/assets/images/evento-mate-gaucha.png', derecha: '/assets/images/evento-mate-gaucho.png' } };
// Pase 804: Regalo de Navidad (24 y 25/12): verde y dorado con la gaucha y el gaucho con gorro de Papá Noel (ver truco-backend/src/eventoNavidad.js).
EVENTO_ESTILO.navidad = { fondo: 'linear-gradient(135deg, #24704A, #123A27)', borde: '#F2C94C', color: '#FFE08A', icono: '/assets/images/evento-navidad.png', etiqueta: 'NAVIDAD', personajes: { izquierda: '/assets/images/evento-navidad-gaucha.png', derecha: '/assets/images/evento-navidad-gaucho.png' } };
// Pase 805: Regalo de Año Nuevo (31/12 y 1/1): rojo oscuro y dorado; el ícono son las cartas con el dorso 2027 (sin personajes).
EVENTO_ESTILO.ano_nuevo = { fondo: 'linear-gradient(135deg, #8C1A30, #4E0A18)', borde: '#F2C94C', color: '#FFE08A', icono: '/assets/images/evento-ano-nuevo.png', etiqueta: 'AÑO NUEVO' };
const EVENTO_POR_DEFECTO = { fondo: 'linear-gradient(135deg, #4A3226, #2E1F17)', borde: '#C9A66B', color: '#C9A66B', icono: '/assets/images/icono-misiones.png', etiqueta: 'EVENTO' };

export const CSS_EVENTOS = `
  @keyframes ev-flota { 0%, 100% { transform: translateY(2px); } 50% { transform: translateY(-4px); } }
  @keyframes ev-brillo { 0% { transform: translateX(-130%) skewX(-20deg); } 55%, 100% { transform: translateX(260%) skewX(-20deg); } }
  @keyframes ev-entrada { from { opacity: 0; transform: translateY(14px) scale(0.96); } to { opacity: 1; transform: none; } }
  .ev-card { position: relative; overflow: hidden; cursor: pointer; transition: transform 0.15s ease, filter 0.15s ease; animation: ev-entrada 0.5s cubic-bezier(0.2, 0.8, 0.2, 1) both; }
  .ev-card:hover { transform: translateY(-2px) scale(1.02); filter: brightness(1.08); }
  .ev-card:active { transform: scale(0.98); }
  .ev-card::after { content: ''; position: absolute; top: 0; bottom: 0; left: 0; width: 38%; background: linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,0.22), rgba(255,255,255,0)); animation: ev-brillo 4.2s ease-in-out infinite; pointer-events: none; }
  .ev-icono { animation: ev-flota 3s ease-in-out infinite; }
  /* Pase 660: botón CUADRADO de evento (la Temporada Inaugural es una imagen con su propio marco; las demás llevan fondo de color). */
  @keyframes ev-destello { 0%, 55%, 100% { opacity: 0; transform: scale(0.4) rotate(0deg); } 70% { opacity: 1; transform: scale(1.1) rotate(45deg); } }
  .ev-tile { position: relative; flex: 0 0 104px; width: 104px; height: 104px; padding: 0; border: 0; background: none; cursor: pointer; font-family: 'Nunito', sans-serif; transition: transform 0.15s ease, filter 0.15s ease; animation: ev-entrada 0.5s cubic-bezier(0.2, 0.8, 0.2, 1) both; }
  .ev-tile:hover { transform: translateY(-2px) scale(1.05); filter: brightness(1.08); }
  .ev-tile:active { transform: scale(0.97); }
  .ev-tile-fondo { border: 2.5px solid; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 0 rgba(0,0,0,0.35); }
  .ev-tile-fondo::after { content: ''; position: absolute; top: 0; bottom: 0; left: 0; width: 38%; background: linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,0.24), rgba(255,255,255,0)); animation: ev-brillo 4.2s ease-in-out infinite; pointer-events: none; }
  .ev-tile-img { position: absolute; object-fit: contain; animation: ev-flota 3s ease-in-out infinite; filter: drop-shadow(0 3px 2px rgba(0,0,0,0.35)); }
  .ev-destello { position: absolute; z-index: 3; pointer-events: none; color: #FFE9A0; text-shadow: 0 0 6px rgba(255, 190, 40, 0.95); animation: ev-destello 3.2s ease-in-out infinite; opacity: 0; font-size: 17px; line-height: 1; }
  @media (prefers-reduced-motion: reduce) { .ev-card, .ev-icono, .ev-card::after, .ev-tile, .ev-tile-img, .ev-tile-fondo::after { animation: none; } .ev-card::after, .ev-tile-fondo::after { display: none; } .ev-destello { display: none; } }
`;

export function fechaCorta(iso) {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function faltaEvento(iso, abierto) {
  const ms = new Date(iso).getTime() - Date.now();
  if (!abierto || !(ms > 0)) return 'Cerrado';
  const d = Math.floor(ms / 86400000);
  if (d >= 2) return `Faltan ${d} días`;
  const h = Math.floor(ms / 3600000);
  return h >= 1 ? `Faltan ${h} h` : 'Cierra hoy';
}

// Trae los eventos vigentes. Es accesorio: si falla, devuelve una lista vacía y el lobby queda con su diseño normal.
export function useEventosLiga(token, activo = true) {
  const [eventos, setEventos] = useState([]);
  const recargar = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch(`${BASE_URL}/api/salas/ranked/rangos`, { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      if (res.ok && Array.isArray(data.eventos)) setEventos(data.eventos);
    } catch (err) { console.error('Error cargando los eventos:', err); }
  }, [token]);
  useEffect(() => { if (activo) recargar(); }, [activo, recargar]);
  return { eventos, recargar };
}

export function EventoCard({ e, indice = 0, onClick }) {
  const est = EVENTO_ESTILO[e.id] || EVENTO_POR_DEFECTO;
  const completa = !!est.completa;
  const d = indice * 0.15;
  return (
    <button
      type="button"
      className={`ev-tile${completa ? '' : ' ev-tile-fondo'}`}
      onClick={onClick}
      aria-label={`Evento ${e.titulo}`}
      style={{ animationDelay: `${indice * 0.09}s`, ...(completa ? {} : { background: est.fondo, borderColor: est.borde }), ...(e.abierto ? {} : { opacity: 0.55 }) }}
    >
      {!completa && <span className="ev-tile-etiq" style={{ ...estilos.tileEtiqueta, color: est.color }}>{est.etiqueta}</span>}
      <img
        src={est.icono}
        alt=""
        draggable={false}
        className="ev-tile-img"
        style={completa ? { inset: 0, width: '100%', height: '100%', animationDelay: `${indice * 0.3}s` } : { left: '14%', top: '14%', width: '72%', height: '56%', animationDelay: `${indice * 0.3}s` }}
      />
      <span style={estilos.tileChipCaja}><span className="ev-tile-chip" style={estilos.tileChip}>{e.reclamado ? '✓ Reclamado' : faltaEvento(e.hasta, e.abierto).replace('Faltan ', '')}</span></span>   {/* Pase 764: regalo ya cobrado (el backend manda reclamado: true) */}
      {e.abierto && (
        <>
          <span className="ev-destello" aria-hidden="true" style={{ left: '6%', top: '12%', animationDelay: `${d}s` }}>✦</span>
          <span className="ev-destello" aria-hidden="true" style={{ left: '80%', top: '8%', fontSize: 14, animationDelay: `${0.9 + d}s` }}>✦</span>
          <span className="ev-destello" aria-hidden="true" style={{ left: '76%', top: '52%', fontSize: 15, animationDelay: `${1.7 + d}s` }}>✦</span>
        </>
      )}
    </button>
  );
}

// Pase 697: las tres piezas del set Sol de Mayo (antes una tarjeta en Perfil) viven ahora en el cartel del evento.
const NOMBRES_RANGO_SET = { 4: 'Gaucho', 8: 'Caudillo', 10: 'Martín Fierro' };
function PiezasSolDeMayo({ rangoMax }) {
  const piezas = [
    { id: 'mazo', etiqueta: 'Dorso de cartas', item: MAZOS.find((m) => m.id === 'pionero'), vista: (i) => <img src={i.dorso} alt="" style={{ height: 44, width: 44 * i.proporcionDorso, objectFit: 'contain' }} /> },
    { id: 'banner', etiqueta: 'Banner del perfil', item: BANNERS.find((b) => b.id === 'pionero'), vista: (i) => <img src={i.imagen} alt="" style={{ width: 78, height: 78 / i.proporcion, objectFit: 'contain' }} /> },
    { id: 'anillo', etiqueta: 'Anillo del avatar', item: ANILLOS.find((a) => a.id === 'pionero'), vista: (i) => <img src={i.imagen} alt="" style={{ width: 52, height: 52, objectFit: 'contain' }} /> },
  ].filter((p) => p.item);
  const listas = piezas.filter((p) => rangoMax >= p.item.rangoMin).length;
  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
        <span style={{ ...estilos.eventosTitulo, marginBottom: 0 }}>Para desbloquear</span>
        <span style={{ fontFamily: "'Fredoka', sans-serif", fontWeight: 700, fontSize: 15, color: '#B9770E' }}>{listas}/{piezas.length}</span>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {piezas.map((p) => {
          const libre = rangoMax >= p.item.rangoMin;
          return (
            <div key={p.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '6px 8px', borderRadius: 10, background: 'rgba(255,255,255,0.55)', border: '2px solid rgba(74,44,42,0.18)', opacity: libre ? 1 : 0.65 }}>
              <div style={{ flex: '0 0 84px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{p.vista(p.item)}</div>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 800, fontSize: 13, color: C.chocolate }}>{p.etiqueta}</div>
                <div style={{ fontWeight: libre ? 800 : 700, fontSize: 12, color: libre ? '#1f7a3c' : '#7a6660' }}>
                  {libre ? 'Desbloqueado ✓' : `🔒 Llegá a ${NOMBRES_RANGO_SET[p.item.rangoMin] || ''}`}
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <div style={{ marginTop: 8, fontWeight: 700, fontSize: 11.5, color: '#7a6660' }}>Se eligen en Ajustes → Perfil.</div>
    </div>
  );
}

// Pase 782: verso que cambia solo cada `segundos` (el índice sale del reloj: todos ven el mismo a la vez).
function VersoRotativo({ versos, segundos = 180 }) {
  const indiceAhora = () => Math.floor(Date.now() / (Math.max(30, segundos) * 1000)) % versos.length;
  const [i, setI] = useState(indiceAhora);
  useEffect(() => {
    const id = setInterval(() => setI(indiceAhora()), 5000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [versos.length, segundos]);
  const v = versos[i % versos.length];
  if (!v) return null;
  return (
    <div style={estilos.versoCaja} aria-label={`Verso: ${v.lineas.join(' ')}. ${v.autor}, ${v.obra}`}>
      <div style={estilos.versoTexto}>{v.lineas.map((l) => <div key={l}>{l}</div>)}</div>
      <div style={estilos.versoAutor}>{`${v.autor} · ${v.obra}`}</div>
    </div>
  );
}

export function EventoDetalle({ e, rangoMax = 1 }) {
  const est = EVENTO_ESTILO[e.id] || EVENTO_POR_DEFECTO;
  const prog = e.meta ? Math.min(1, (e.actual || 0) / e.meta) : null;
  // Temporada Inaugural: rayos de sol dorados detrás del ícono y franjas celeste / blanco / celeste (la bandera) arriba y abajo.
  const sol = !!est.sol;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ ...estilos.eventoHeroe, background: sol ? `repeating-conic-gradient(from 0deg at 16% 50%, rgba(255, 214, 102, 0.20) 0deg 7.5deg, rgba(255, 214, 102, 0) 7.5deg 15deg), ${est.fondo}` : est.fondo, borderColor: est.borde, ...(sol ? { padding: '24px 16px' } : {}) }}>
        {sol && <span aria-hidden="true" style={{ ...estilos.bandera, top: 0 }} />}
        {sol && <span aria-hidden="true" style={{ ...estilos.bandera, bottom: 0 }} />}
        {est.personajes
          ? <img src={est.personajes.izquierda} alt="" draggable={false} className="ev-icono" style={estilos.eventoHeroePersonaje} />
          : <img src={est.icono} alt="" draggable={false} className="ev-icono" style={estilos.eventoHeroeIcono} />}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ ...estilos.eventoCardEtiqueta, color: est.color }}>{est.etiqueta}</div>
          <div style={estilos.eventoHeroeTitulo}>{e.titulo}</div>
          <div style={estilos.eventoCardChip}>{e.abierto ? `${e.reclamado ? '✓ Reclamado · ' : ''}Hasta ${fechaCorta(e.hasta)} · ${faltaEvento(e.hasta, true)}` : 'Evento cerrado'}</div>
        </div>
        {est.personajes && <img src={est.personajes.derecha} alt="" draggable={false} className="ev-icono" style={{ ...estilos.eventoHeroePersonaje, animationDelay: '0.6s' }} />}
        {e.abierto && <span className="ev-destello" aria-hidden="true" style={{ left: '9%', top: '16%' }}>✦</span>}
        {e.abierto && <span className="ev-destello" aria-hidden="true" style={{ left: '88%', top: '30%', fontSize: 14, animationDelay: '1.2s' }}>✦</span>}
      </div>
      <div style={estilos.cuerpoPergamino}>
        <div style={estilos.eventoDetalleTexto}>{e.texto}</div>
        {e.versos && e.versos.length > 0 && e.abierto && <VersoRotativo versos={e.versos} segundos={e.rotar_seg} />}
        {prog !== null && (
          <div>
            <div style={estilos.eventoDetalleBarra}><div style={{ ...estilos.eventoDetalleBarraRelleno, width: `${Math.round(prog * 100)}%` }} /></div>
            <div style={estilos.eventoProgreso}>{`${e.actual || 0}/${e.meta} partidas de Liga`}</div>
          </div>
        )}
        {e.premio && <div style={estilos.eventoPremio}>{`Premio: ${e.premio}${e.premioDisponible === false ? ' (se suma pronto)' : ''}`}</div>}
        {e.id === 'pionero' && e.premioDisponible !== false && (() => {
          // Pase 783: se ven el anillo y el banner que se lleva; atenuados hasta que la cuenta los consigue.
          const anillo = ANILLOS.find((a) => a.id === 'pionero-liga');
          const banner = BANNERS.find((b) => b.id === 'pionero-liga');
          if (!anillo || !banner) return null;
          return (
            <div style={estilos.premioVista} aria-label="Anillo y banner Pionero de la Liga">
              <img src={anillo.imagen} alt="Anillo Pionero de la Liga" draggable={false} style={{ ...estilos.premioAnillo, ...(e.reclamado ? null : estilos.premioApagado) }} />
              <img src={banner.imagen} alt="Banner Pionero de la Liga" draggable={false} style={{ ...estilos.premioBanner, ...(e.reclamado ? null : estilos.premioApagado) }} />
            </div>
          );
        })()}
        {e.como && e.como.length > 0 && (
          <div>
            <div style={estilos.eventosTitulo}>Cómo participar</div>
            <ul style={estilos.lista}>
              {e.como.map((l) => <li key={l}>{l}</li>)}
            </ul>
          </div>
        )}
        {sol && <PiezasSolDeMayo rangoMax={rangoMax} />}
      </div>
    </div>
  );
}

const estilos = {
  eventoCard: { width: '100%', flex: '1 1 0', minHeight: 78, display: 'flex', alignItems: 'center', gap: 12, padding: '8px 14px', borderRadius: 14, border: '2px solid', color: '#FFF8ED', fontFamily: "'Nunito', sans-serif", boxShadow: '0 4px 0 rgba(0,0,0,0.35)' },
  eventoCardIcono: { width: 54, height: 54, objectFit: 'contain', flexShrink: 0 },
  eventoCardEtiqueta: { fontFamily: "'Fredoka', sans-serif", fontWeight: 700, fontSize: 11, letterSpacing: 1.2 },
  eventoCardTitulo: { fontFamily: "'Fredoka', sans-serif", fontWeight: 700, fontSize: 16, lineHeight: 1.15, color: '#FFF8ED', margin: '1px 0 4px' },
  tileEtiqueta: { position: 'absolute', top: 5, left: 0, right: 0, textAlign: 'center', fontFamily: "'Fredoka', sans-serif", fontWeight: 700, fontSize: 10, letterSpacing: 1.1 },
  // Pase 664: chip compacto ("32 días") igual en todos los botones de evento: ya no tapa la imagen del Pack.
  tileChip: { display: 'inline-block', padding: '1px 7px', borderRadius: 7, background: C.dorado, border: '1.5px solid #B9853F', fontFamily: "'Nunito', sans-serif", fontWeight: 800, fontSize: 11, lineHeight: '14px', color: C.chocolate },
  tileChipCaja: { position: 'absolute', left: 0, right: 0, bottom: 4, display: 'flex', justifyContent: 'center', pointerEvents: 'none' },
  eventoCardChip: { display: 'inline-block', padding: '2px 9px', borderRadius: 8, background: C.dorado, border: '2px solid #B9853F', fontFamily: "'Nunito', sans-serif", fontWeight: 800, fontSize: 12, color: C.chocolate },
  eventoCardBarra: { height: 6, borderRadius: 5, background: 'rgba(0,0,0,0.4)', overflow: 'hidden', marginTop: 5 },
  eventoCardBarraRelleno: { height: '100%', background: C.doradoClaro },
  cuerpoPergamino: { display: 'flex', flexDirection: 'column', gap: 12, padding: 14, borderRadius: 12, border: '2px solid #C9A66B', background: '#F3E4C0' },
  bandera: { position: 'absolute', left: 0, right: 0, height: 9, background: 'linear-gradient(to bottom, #75AADB 0 33%, #FFFFFF 33% 66%, #75AADB 66% 100%)' },
  eventoHeroe: { position: 'relative', overflow: 'hidden', display: 'flex', alignItems: 'center', gap: 16, padding: 16, borderRadius: 16, border: '2.5px solid' },
  eventoHeroeIcono: { width: 100, height: 100, objectFit: 'contain', flexShrink: 0 },
  // Pase 781: la gaucha y el gaucho (con su mate) flanquean el texto en el cartel del Día del Mate.
  versoCaja: { padding: '10px 14px', borderRadius: 10, background: 'rgba(107,62,30,0.12)', border: '2px solid rgba(107,62,30,0.35)', textAlign: 'center' },
  versoTexto: { fontFamily: "'Nunito', sans-serif", fontWeight: 700, fontSize: 14, lineHeight: 1.45, color: '#4A2C2A', fontStyle: 'italic' },
  versoAutor: { fontFamily: "'Nunito', sans-serif", fontWeight: 800, fontSize: 12, color: '#B9770E', marginTop: 6 },
  eventoHeroePersonaje: { width: 84, height: 118, objectFit: 'contain', flexShrink: 0, alignSelf: 'flex-end', marginBottom: -16 },
  eventoHeroeTitulo: { fontFamily: "'Fredoka', sans-serif", fontWeight: 700, fontSize: 24, lineHeight: 1.1, color: '#FFF8ED', margin: '2px 0 8px' },
  eventoDetalleTexto: { fontFamily: "'Nunito', sans-serif", fontWeight: 700, fontSize: 14, lineHeight: 1.4, color: '#4A3226' },
  eventoDetalleBarra: { height: 14, borderRadius: 9, border: '2px solid #000', background: '#2a1c14', overflow: 'hidden' },
  eventoDetalleBarraRelleno: { height: '100%', background: C.dorado },
  eventoPremio: { fontFamily: "'Nunito', sans-serif", fontWeight: 800, fontSize: 14, color: '#B9770E' },
  premioVista: { display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 14, marginTop: -4 },
  premioAnillo: { width: 76, height: 76, objectFit: 'contain', flexShrink: 0 },
  premioBanner: { height: 76, width: 'auto', maxWidth: '60%', objectFit: 'contain', flexShrink: 1 },
  premioApagado: { opacity: 0.55, filter: 'grayscale(0.6)' },
  eventosTitulo: { fontFamily: "'Fredoka', sans-serif", fontWeight: 700, fontSize: 16, color: C.chocolate, marginBottom: 8 },
  eventoProgreso: { fontFamily: "'Nunito', sans-serif", fontWeight: 800, fontSize: 12.5, color: '#B9770E', marginTop: 3 },
  lista: { margin: 0, paddingLeft: 20, fontFamily: "'Nunito', sans-serif", fontWeight: 600, fontSize: 13, color: '#5a4a45', lineHeight: 1.5 },
};
