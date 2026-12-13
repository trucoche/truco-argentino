import React, { useEffect, useState } from 'react';
import PopupMadera from '../Popup/PopupMadera';
import { API_URL } from '../../config';
import { mazoPorId } from '../../constants/personalizacion';

// Pase 623: cartel "Regalo de TrucoChe". Cuando un admin le regala mates a una cuenta con un mensaje de agradecimiento
// (panel de Ajustes → administración), la próxima vez que entra al lobby ve este cartel UNA vez.
// GET /api/regalos/pendientes -> { regalos: [{ id, mates, mensaje }], total_mates }; al cerrar, POST /api/regalos/visto.

// Pase 806/809: paquete de regalo que acompaña al dorso en el cartel (solo Navidad y Año Nuevo).
const PAQUETES_REGALO = {
  navidad: (process.env.PUBLIC_URL || '') + '/assets/images/evento-navidad-regalo.png',
  'ano-nuevo-2027': (process.env.PUBLIC_URL || '') + '/assets/images/evento-ano-nuevo-regalo.png',
};
const MONEDA = (process.env.PUBLIC_URL || '') + '/assets/images/icono-moneda.png';

function encabezados(token) {
  return { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };
}

export function RegaloAvisoModal({ visible, regalos, totalMates, onCerrar }) {
  return (
    <PopupMadera
      visible={visible}
      titulo="¡Un regalo de TrucoChe!"
      cinta="dorada"
      anchoMax={400}
      onCerrar={onCerrar}
      botones={[{ texto: '¡Gracias!', tipo: 'dorado', onClick: onCerrar }]}
    >
      <div style={estilos.premio}>
        <img src={MONEDA} alt="" style={estilos.moneda} />
        <span style={estilos.monto}>+{totalMates} mates</span>
      </div>
      {/* Pase 762: dorso desbloqueado por el regalo. Pase 806: en los regalos de Navidad y Año Nuevo el paquete va al lado del dorso. */}
      {(() => {
        const conDorso = regalos.find((r) => r.dorso);
        const paquete = conDorso ? PAQUETES_REGALO[conDorso.dorso] : null;
        const m = conDorso ? mazoPorId(conDorso.dorso) : null;
        if (!m && !paquete) return null;
        return (
          <div style={paquete ? estilos.filaNavidad : undefined}>
            {paquete && <img src={paquete} alt="" style={estilos.paquete} />}
            {m && (
              <div style={estilos.dorsoCaja}>
                <img src={m.dorso} alt="" style={{ height: 120, width: 'auto', objectFit: 'contain', filter: 'drop-shadow(0 4px 6px rgba(0,0,0,0.35))' }} />
                <span style={estilos.dorsoEtiqueta}>Dorso desbloqueado: {m.nombre}</span>
              </div>
            )}
          </div>
        );
      })()}
      {regalos.map((r) => (
        <p key={r.id} style={estilos.mensaje}>{`“${r.mensaje}”`}</p>
      ))}
    </PopupMadera>
  );
}

// Anfitrión: pide los regalos pendientes al entrar al lobby y habla con el backend.
export default function RegaloAvisoHost({ usuario, token, pantalla, onPerfilActualizado }) {
  const [datos, setDatos] = useState(null);   // { regalos, total_mates } | null

  useEffect(() => {
    if (!usuario || !token || pantalla !== 'lobby') return undefined;
    let cancelado = false;
    (async () => {
      try {
        const res = await fetch(`${API_URL}/api/regalos/pendientes`, { headers: encabezados(token) });
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelado && data && Array.isArray(data.regalos) && data.regalos.length > 0) setDatos(data);
      } catch (err) {
        console.error('Error leyendo regalos pendientes:', err);
      }
    })();
    return () => { cancelado = true; };
  }, [usuario && usuario.id, token, pantalla]); // eslint-disable-line react-hooks/exhaustive-deps

  const cerrar = async () => {
    setDatos(null);
    try {
      await fetch(`${API_URL}/api/regalos/visto`, { method: 'POST', headers: encabezados(token) });
    } catch (err) {
      console.error('Error marcando regalos como vistos:', err);
    }
    if (onPerfilActualizado) onPerfilActualizado();   // refresca el saldo
  };

  // Si hay un cartel de Kit o de Sponsor pendiente, el regalo espera su turno (de a uno por vez).
  const otroPendiente = !!(usuario && ((usuario.kit_fundador && !usuario.kit_fundador_visto) || (usuario.es_sponsor && usuario.sponsor_visto === false) || (usuario.primera_compra && usuario.primera_compra_visto === false)));
  return (
    <RegaloAvisoModal
      visible={!!datos && !otroPendiente}
      regalos={datos ? datos.regalos : []}
      totalMates={datos ? datos.total_mates : 0}
      onCerrar={cerrar}
    />
  );
}

const estilos = {
  premio: { display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, marginBottom: 10 },
  moneda: { width: 40, height: 40, objectFit: 'contain' },
  monto: { fontWeight: 800, fontSize: 26, color: '#4A2C2A' },
  filaNavidad: { display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 18, margin: '0 0 6px' },
  paquete: { height: 150, width: 'auto', objectFit: 'contain', filter: 'drop-shadow(0 4px 6px rgba(0,0,0,0.35))' },
  dorsoCaja: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, margin: '4px 0 10px' },
  dorsoEtiqueta: { fontFamily: "'Nunito', sans-serif", fontWeight: 800, fontSize: 13, color: '#B9770E' },
  mensaje: { margin: '6px 0', fontFamily: "'Nunito', sans-serif", fontWeight: 700, fontSize: 15, color: '#4A2C2A', textAlign: 'center', lineHeight: 1.35 },
};
