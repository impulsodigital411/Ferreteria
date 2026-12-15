import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { combinarClases } from '@/utilidades/utilidades';

const variantesTarjeta = cva(
  'rounded-xl border border-borde bg-superficie text-texto shadow-sm',
);

export interface PropiedadesTarjeta
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof variantesTarjeta> {}

export function Tarjeta({ className, ...propiedades }: PropiedadesTarjeta) {
  return <div className={combinarClases(variantesTarjeta(), className)} {...propiedades} />;
}

export function TarjetaEncabezado({ className, ...propiedades }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={combinarClases('flex flex-col gap-1.5 p-6', className)} {...propiedades} />;
}

export function TarjetaTitulo({ className, ...propiedades }: React.HTMLAttributes<HTMLHeadingElement>) {
  return <h2 className={combinarClases('text-lg font-semibold leading-none', className)} {...propiedades} />;
}

export function TarjetaDescripcion({ className, ...propiedades }: React.HTMLAttributes<HTMLParagraphElement>) {
  return <p className={combinarClases('text-sm text-texto-suave', className)} {...propiedades} />;
}

export function TarjetaContenido({ className, ...propiedades }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={combinarClases('p-6 pt-0', className)} {...propiedades} />;
}
