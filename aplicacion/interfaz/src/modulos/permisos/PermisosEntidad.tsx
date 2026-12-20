import { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { Boton, Cargando, ErrorVisible, Modal } from '@/componentes/controles';
import { useConsulta, useMutacion } from '@/ganchos/operaciones';
import { solicitar, type Efecto, type Permiso, type Regla } from '@/servicios/api';

export function PermisosEntidad({ ruta, nombre, protegido, cerrar, avisar }:
{ ruta: string; nombre: string; protegido: boolean; cerrar: () => void; avisar: (mensaje: string) => void }) {
  const catalogo = useConsulta<{ permisos: Permiso[] }>('/perfiles/catalogo-permisos');
  const reglas = useConsulta<{ permisos: Regla[] }>(ruta);
  const mutacion = useMutacion();
  const [cambios, cambiar] = useState<Record<string, Efecto | ''>>({});

  async function guardar(permiso: string, efecto: Efecto | '') {
    await mutacion.ejecutar(async () => {
      await solicitar(ruta + '/' + permiso, { metodo: 'PUT', datos: { efecto: efecto || null } });
      cambiar(actual => Object.fromEntries(Object.entries(actual).filter(([clave]) => clave !== permiso)));
      reglas.recargar();
      avisar('Permiso actualizado.');
    });
  }

  return <Modal titulo="Permisos explícitos" descripcion={nombre} ancho cerrar={cerrar} ocupado={mutacion.ocupada}>
    <div className="modal-cuerpo">
      {protegido && <p className="ayuda-inline"><ShieldCheck aria-hidden="true" /> El Administrador usa los permisos del sistema.</p>}
      <ErrorVisible mensaje={catalogo.error || reglas.error} reintentar={() => { catalogo.recargar(); reglas.recargar(); }} />
      <ErrorVisible mensaje={mutacion.error} />
      {(catalogo.cargando || reglas.cargando) && <Cargando />}
      {catalogo.datos && reglas.datos && <ul className="permisos-lista">{catalogo.datos.permisos.map(permiso => {
        const original = reglas.datos?.permisos.find(regla => regla.permiso === permiso.clave)?.efecto ?? '';
        const valor = cambios[permiso.clave] ?? original;
        const reservado = protegido || permiso.alcance === 'administrativo';
        return <li key={permiso.clave}>
          <div><strong>{permiso.descripcion}</strong><small>{permiso.clave}</small></div>
          {reservado ? <span className="etiqueta">Sistema</span> : <div className="acciones-en-linea">
            <select aria-label={permiso.clave} value={valor} disabled={mutacion.ocupada}
              onChange={e => cambiar(previo => ({ ...previo, [permiso.clave]: e.target.value as Efecto | '' }))}>
              <option value="">Sin regla explícita</option><option value="conceder">Conceder</option><option value="denegar">Denegar</option>
            </select>
            <Boton disabled={valor === original || mutacion.ocupada} onClick={() => void guardar(permiso.clave, valor)}>Guardar</Boton>
          </div>}
        </li>;
      })}</ul>}
    </div>
  </Modal>;
}
