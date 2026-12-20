import { useState, type FormEvent } from 'react';
import { ArrowRight, Eye, EyeOff, MapPin, ShieldCheck } from 'lucide-react';
import { Boton, Campo, ErrorVisible } from '@/componentes/controles';
import { ErrorApi, mensajeError, solicitar, type Identidad } from '@/servicios/api';

export function Ingreso({ ingresar, mensaje }: { ingresar: () => Promise<void>; mensaje?: string }) {
  const [sucursales, mostrarSucursales] = useState<Identidad[]>();
  const [error, mostrarError] = useState('');
  const [ocupado, cambiarOcupado] = useState(false);
  const [visible, cambiarVisibilidad] = useState(false);

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (ocupado) return;
    const formulario = evento.currentTarget;
    const datos = new FormData(formulario);
    mostrarError('');
    cambiarOcupado(true);
    try {
      await solicitar('/acceso/login', { metodo: 'POST', acceso: true, datos: {
        nombreUsuario: datos.get('usuario'), contrasena: datos.get('contrasena'),
        ...(sucursales ? { sucursalId: datos.get('sucursal') } : {}),
      } });
      formulario.reset();
      await ingresar();
    } catch (problema) {
      if (problema instanceof ErrorApi && problema.estado === 409 && problema.datos?.sucursales?.length) {
        mostrarSucursales(problema.datos.sucursales);
        cambiarVisibilidad(false);
      } else if (problema instanceof ErrorApi && problema.estado === 401) {
        mostrarError('El usuario o la contraseña son incorrectos.');
        mostrarSucursales(undefined);
      } else if (problema instanceof ErrorApi && problema.estado === 403) {
        mostrarError('La cuenta no tiene acceso a la sucursal elegida. Volvé a verificar las sucursales disponibles.');
        mostrarSucursales(undefined);
      } else {
        mostrarError(mensajeError(problema));
      }
    } finally {
      cambiarOcupado(false);
    }
  }

  return <main className="ingreso">
    <div className="ingreso-lado">
      <div className="marca marca-ingreso"><span>MyA</span><span>La Ferretera</span></div>
      <section className="ingreso-contenido">
        <span className="ingreso-icono"><ShieldCheck aria-hidden="true" /></span>
        <h1>{sucursales ? 'Elegí una sucursal' : 'Iniciar sesión'}</h1>
        <p>{sucursales ? 'Seleccioná la sede en la que vas a trabajar.' : 'Ingresá con tu cuenta para acceder a la administración.'}</p>
        <form onSubmit={enviar} className="formulario">
          <Campo etiqueta="Usuario"><input name="usuario" autoComplete="username" required maxLength={100}
            placeholder="Tu nombre de usuario" readOnly={Boolean(sucursales)} /></Campo>
          <div className="contrasena-campo" hidden={Boolean(sucursales)}>
            <Campo etiqueta="Contraseña">
              <input name="contrasena" type={visible ? 'text' : 'password'} autoComplete="current-password"
                required maxLength={1024} placeholder="Tu contraseña" readOnly={Boolean(sucursales)} />
            </Campo>
            <Boton variante="discreto" aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'} onClick={() => cambiarVisibilidad(!visible)}>
              {visible ? <EyeOff /> : <Eye />}
            </Boton>
          </div>
          {sucursales && <Campo etiqueta="Sucursal"><select name="sucursal" required defaultValue="" autoFocus>
            <option value="" disabled>Seleccioná una sucursal</option>
            {sucursales.map(sede => <option key={sede.id} value={sede.id}>{sede.nombre} · {sede.codigo}</option>)}
          </select></Campo>}
          {mensaje === 'Cerraste sesión.' && !error ? <p className="aviso-informativo" role="status">{mensaje}</p>
            : <ErrorVisible mensaje={error || mensaje} />}
          <Boton type="submit" variante="principal" className="ingreso-boton" disabled={ocupado}>
            {ocupado ? 'Verificando…' : sucursales ? 'Ingresar a la sucursal' : 'Ingresar'} <ArrowRight aria-hidden="true" />
          </Boton>
          {sucursales && <Boton variante="discreto" disabled={ocupado} onClick={evento => {
            evento.currentTarget.form?.reset();
            mostrarSucursales(undefined);
            mostrarError('');
          }}>Cambiar credenciales</Boton>}
        </form>
      </section>
      <span className="ingreso-pie">Área de administración</span>
    </div>
    <div className="ingreso-marca" aria-hidden="true">
      <div className="trazo-marca"><i /><i /><i /></div>
      <MapPin className="ingreso-mapa" strokeWidth={1.2} />
      <div><strong>MyA</strong><span>LA FERRETERA</span></div>
    </div>
  </main>;
}
