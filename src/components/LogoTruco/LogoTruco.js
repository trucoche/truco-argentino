import React from 'react';
import useTemaFestivo, { LOGO_NORMAL, LOGO_NAVIDAD, LOGO_NAVIDAD_2 } from '../../hooks/useTemaFestivo';

// Pase 807: logo de TrucoChe con tema navideño por fecha (15/12 al 7/1). En Navidad las lamparitas de la guirnalda "parpadean":
// dos imágenes casi iguales (luces cálidas / luces de colores) apiladas, la de arriba entra y sale suavemente.
// Fuera de la fecha es el mismo <img> de siempre. Con "reducir movimiento" del sistema queda quieto.
const CSS = `
@keyframes lt-parpadeo { 0%, 40% { opacity: 0; } 50%, 90% { opacity: 1; } 100% { opacity: 0; } }
.lt-luces { animation: lt-parpadeo 2.4s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) { .lt-luces { animation: none; opacity: 0; } }
`;

export default function LogoTruco({ className, style, alt = 'TrucoChe' }) {
  const { navidad } = useTemaFestivo();
  if (!navidad) return <img src={LOGO_NORMAL} alt={alt} className={className} style={style} />;
  const marco = { display: 'inline-block', ...style, position: 'relative' };
  const imagen = { width: '100%', height: 'auto', display: 'block' };
  return (
    <div className={className} style={marco}>
      <style>{CSS}</style>
      <img src={LOGO_NAVIDAD} alt={alt} style={imagen} />
      <img src={LOGO_NAVIDAD_2} alt="" aria-hidden="true" className="lt-luces" style={{ ...imagen, position: 'absolute', top: 0, left: 0 }} />
    </div>
  );
}
