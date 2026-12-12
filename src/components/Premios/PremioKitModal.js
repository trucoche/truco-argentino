import React, { useEffect, useState } from 'react';
import PopupMadera from '../Popup/PopupMadera';
import { API_URL } from '../../config';
import { mazoPorId } from '../../constants/personalizacion';

// Pase 805: cartel "¡Campeón del torneo!" del Brindis de Año Nuevo. El campeón elige UN kit de personalización (un pack de la tienda: paño, marcador,
// adorno, dorso y carteles) entre los que todavía no tiene. Al abrir el lobby pide GET /api/regalos/premios-kit y, al elegir,
// POST /api/regalos/premios-kit/:id/elegir { pack }. "Después" lo cierra sin gastar el premio: vuelve a aparecer la próxima vez que abra el lobby.
// Lo mismo que components/PremioKitModal.tsx de la app.

const IMG = (process.env.PUBLIC_URL || '') + '/assets/images/packs';

function encabezados(token) {
  return { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };
}

export default function PremioKitHost({ usuario, token, pantalla, onPerfilActualizado }) {
  const [premios, setPremios] = useState([]);
  const [sel, setSel] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');
  const [elegido, setElegido] = useState(null);   // nombre del kit ya acreditado (muestra la confirmación)

  useEffect(() => {
    if (!usuario || !token || pantalla !== 'lobby') return undefined;
    let cancelado = false;
    (async () => {
      try {
        const res = await fetch(`${API_URL}/api/regalos/premios-kit`, { headers: encabezados(token) });
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelado && data && Array.isArray(data.premios)) setPremios(data.premios);
      } catch (err) {
        console.error('Error leyendo premios de kit:', err);
      }
    })();
    return () => { cancelado = true; };
  }, [usuario && usuario.id, token, pantalla]); // eslint-disable-line react-hooks/exhaustive-deps

  const premio = premios[0] || null;
  const opcion = premio ? premio.opciones.find((o) => o.id === sel) || null : null;

  const elegir = async () => {
    if (!premio || !opcion || enviando) return;
    setEnviando(true);
    setError('');
    try {
      const res = await fetch(`${API_URL}/api/regalos/premios-kit/${premio.id}/elegir`, { method: 'POST', headers: encabezados(token), body: JSON.stringify({ pack: opcion.id }) });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setElegido((data.pack && data.pack.nombre) || opcion.nombre);
        setPremios((prev) => prev.slice(1));
        setSel(null);
        if (onPerfilActualizado) onPerfilActualizado();
      } else {
        setError(data.error || 'No se pudo guardar tu kit. Probá de nuevo.');
      }
    } catch (err) {
      setError('No se pudo guardar tu kit. Revisá la conexión.');
    } finally {
      setEnviando(false);
    }
  };

  // Si hay otro cartel pendiente (Kit, Sponsor, Primera compra), este espera: se vuelve a mirar al recargar el perfil.
  const otroPendiente = !!(usuario && ((usuario.kit_fundador && !usuario.kit_fundador_visto) || (usuario.es_sponsor && usuario.sponsor_visto === false) || (usuario.primera_compra && usuario.primera_compra_visto === false)));
  const visible = (!!premio || !!elegido) && !otroPendiente && pantalla === 'lobby';
  const cerrarConfirmacion = () => setElegido(null);
  const despues = () => { setPremios([]); setSel(null); setError(''); };

  return (
    <PopupMadera
      visible={visible}
      titulo="¡Campeón del torneo!"
      cinta="dorada"
      anchoMax={420}
      onCerrar={elegido ? cerrarConfirmacion : despues}
      botones={elegido
        ? [{ texto: '¡Genial!', tipo: 'dorado', onClick: cerrarConfirmacion }]
        : [
            { texto: enviando ? 'Guardando…' : opcion ? `Quedarme con ${opcion.nombre}` : 'Elegí un kit', tipo: 'verde', disabled: !opcion || enviando, onClick: elegir },
            { texto: 'Después', tipo: 'neutro', disabled: enviando, onClick: despues },
          ]}
    >
      {elegido ? (
        <p style={estilos.texto}>{`¡Felicitaciones! El kit ${elegido} ya es tuyo. Activalo en Ajustes › Personalización › Mi mesa.`}</p>
      ) : (
        <>
          <p style={estilos.texto}>{`Ganaste “${premio ? premio.titulo : ''}”. Tu premio: un kit de personalización a elección. Elegí el que más te guste:`}</p>
          <div style={estilos.fila}>
            {(premio ? premio.opciones : []).map((o) => {
              const activo = o.id === sel;
              return (
                <button key={o.id} type="button" onClick={() => !enviando && setSel(o.id)} aria-pressed={activo} aria-label={`Kit ${o.nombre}`} style={{ ...estilos.tarjeta, ...(activo ? estilos.tarjetaActiva : null) }}>
                  <div style={estilos.vista}>
                    <img src={`${IMG}/${o.id}/mesa-vertical.webp`} alt="" style={estilos.mesa} draggable={false} />
                    <img src={mazoPorId(o.dorso).dorso} alt="" style={estilos.dorso} draggable={false} />
                  </div>
                  <span style={{ ...estilos.nombre, ...(activo ? { color: '#7A4A06' } : null) }}>{o.nombre}</span>
                </button>
              );
            })}
          </div>
          {error && <p style={estilos.error}>{error}</p>}
        </>
      )}
    </PopupMadera>
  );
}

const estilos = {
  texto: { margin: '0 0 12px', fontFamily: "'Nunito', sans-serif", fontWeight: 700, fontSize: 15, color: '#4A2C2A', textAlign: 'center', lineHeight: 1.35 },
  fila: { display: 'flex', justifyContent: 'center', gap: 8, flexWrap: 'wrap' },
  tarjeta: { flex: '1 1 0', minWidth: 96, maxWidth: 124, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, padding: '8px 4px', borderRadius: 12, border: '2px solid rgba(74,44,42,0.25)', background: 'rgba(255,255,255,0.45)', cursor: 'pointer', font: 'inherit' },
  tarjetaActiva: { border: '2px solid #B9770E', background: 'rgba(245,176,65,0.28)' },
  vista: { position: 'relative', width: 72, height: 90 },
  mesa: { width: 72, height: 90, objectFit: 'cover', borderRadius: 8, display: 'block' },
  dorso: { position: 'absolute', right: -10, bottom: -6, height: 56, width: 'auto', filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.4))' },
  nombre: { fontFamily: "'Nunito', sans-serif", fontWeight: 800, fontSize: 13, color: '#4A2C2A', textAlign: 'center' },
  error: { margin: '8px 0 0', fontFamily: "'Nunito', sans-serif", fontWeight: 700, fontSize: 13, color: '#B03A2E', textAlign: 'center' },
};
