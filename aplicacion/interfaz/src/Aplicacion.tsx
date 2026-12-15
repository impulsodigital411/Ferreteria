import { Wrench } from 'lucide-react';
import { Tarjeta, TarjetaContenido, TarjetaDescripcion, TarjetaEncabezado, TarjetaTitulo } from '@/componentes/ui/tarjeta';

export function Aplicacion() {
  return (
    <main className="mx-auto flex min-h-screen max-w-4xl items-center px-6 py-16">
      <div className="w-full space-y-6">
        <div className="inline-flex items-center gap-2 rounded-full bg-principal-suave px-4 py-2 text-sm font-medium text-principal">
          <Wrench className="h-4 w-4" aria-hidden="true" />
          Base técnica local
        </div>

        <header className="space-y-3">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-texto-suave">MyA – La Ferretera</p>
          <h1 className="max-w-2xl text-4xl font-semibold tracking-tight text-texto sm:text-5xl">
            Interfaz inicial del sistema
          </h1>
          <p className="max-w-2xl text-base leading-7 text-texto-suave">
            Esta pantalla confirma que la base de frontend está instalada y funcionando en entorno local.
            Los módulos funcionales del ERP se implementarán en etapas posteriores.
          </p>
        </header>

        <Tarjeta className="max-w-2xl">
          <TarjetaEncabezado>
            <TarjetaTitulo>Estado de la base</TarjetaTitulo>
            <TarjetaDescripcion>
              Frontend en React + Vite + Tailwind CSS + shadcn/ui listo para desarrollo local.
            </TarjetaDescripcion>
          </TarjetaEncabezado>
          <TarjetaContenido>
            <ul className="space-y-2 text-sm text-texto-suave">
              <li><span className="font-medium text-texto">Backend esperado:</span> Fastify en <code>/api/salud</code></li>
              <li><span className="font-medium text-texto">Alcance actual:</span> cimientos técnicos, sin módulos de negocio</li>
              <li><span className="font-medium text-texto">Entorno:</span> instalación y ejecución local</li>
            </ul>
          </TarjetaContenido>
        </Tarjeta>
      </div>
    </main>
  );
}
