// Pase 806: tema navideño por fecha. El servidor manda `tema` en GET /api/app-version ('navidad' | null, reloj del servidor; se puede
// apagar o mover desde Railway). Mientras responde (o sin conexión) se usa el reloj del navegador con la misma ventana, así no hay parpadeo.
// Por ahora solo cambia el logo del login y de las pantallas de carga.
import { useEffect, useState } from 'react';
import { API_URL } from '../config';

const DESDE = Date.parse('2026-12-15T00:00:00-03:00');
const HASTA = Date.parse('2027-01-07T23:59:59-03:00');

let respuestaServidor = null;   // se guarda para no repetir el pedido en cada pantalla

function porReloj() {
  const ahora = Date.now();
  return ahora >= DESDE && ahora <= HASTA;
}

export const LOGO_NORMAL = '/assets/trucoche-logo.png';
export const LOGO_NAVIDAD = '/assets/trucoche-logo-navidad.png';
export const LOGO_NAVIDAD_2 = '/assets/trucoche-logo-navidad-2.png';   // Pase 807: misma imagen con las lamparitas de otro color (parpadeo)

export default function useTemaFestivo() {
  const [navidad, setNavidad] = useState(respuestaServidor === null ? porReloj() : respuestaServidor);

  useEffect(() => {
    if (respuestaServidor !== null) return undefined;
    let cancelado = false;
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 5000);
    (async () => {
      try {
        const res = await fetch(`${API_URL}/api/app-version`, { signal: ctrl.signal });
        if (!res.ok) return;
        const data = await res.json();
        if (data && 'tema' in data) {   // un backend viejo no manda `tema`: se queda con el reloj
          respuestaServidor = data.tema === 'navidad';
          if (!cancelado) setNavidad(respuestaServidor);
        }
      } catch (err) { /* sin conexión: se queda con el reloj */ } finally { clearTimeout(t); }
    })();
    return () => { cancelado = true; clearTimeout(t); ctrl.abort(); };
  }, []);

  return { navidad, logo: navidad ? LOGO_NAVIDAD : LOGO_NORMAL };
}
