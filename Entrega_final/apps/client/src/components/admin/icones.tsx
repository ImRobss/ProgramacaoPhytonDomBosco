// Ícones de traço (24×24), herdam a cor do texto. Todos são decorativos: aria-hidden.

type Props = { className?: string };

function Icone({
  className = 'size-4',
  children,
}: Props & { children: React.ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      {children}
    </svg>
  );
}

export const IconeBusca = (p: Props) => (
  <Icone {...p}>
    <circle cx="11" cy="11" r="6.5" />
    <path d="m20 20-4.4-4.4" />
  </Icone>
);

export const IconeX = (p: Props) => (
  <Icone {...p}>
    <path d="M6 6l12 12M18 6 6 18" />
  </Icone>
);

export const IconeMaleta = (p: Props) => (
  <Icone {...p}>
    <rect x="3" y="7" width="18" height="13" rx="2.5" />
    <path d="M8.5 7V5.5A1.5 1.5 0 0 1 10 4h4a1.5 1.5 0 0 1 1.5 1.5V7M3 12.5h18" />
  </Icone>
);

export const IconeGrafico = (p: Props) => (
  <Icone {...p}>
    <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
  </Icone>
);

export const IconeLocal = (p: Props) => (
  <Icone {...p}>
    <path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21Z" />
    <circle cx="12" cy="9.5" r="2.5" />
  </Icone>
);

export const IconeCalendario = (p: Props) => (
  <Icone {...p}>
    <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" />
    <path d="M8 3v4M16 3v4M3.5 10h17" />
  </Icone>
);

export const IconePessoas = (p: Props) => (
  <Icone {...p}>
    <circle cx="9" cy="8" r="3.5" />
    <path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.6a3.5 3.5 0 0 1 0 6.8M18.5 14.5A6.5 6.5 0 0 1 21.5 20" />
  </Icone>
);

export const IconeExterno = (p: Props) => (
  <Icone {...p}>
    <path d="M14 4h6v6M20 4l-9 9M18 14v4.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 4 18.5v-11A1.5 1.5 0 0 1 5.5 6H10" />
  </Icone>
);

export const IconeSeta = (p: Props) => (
  <Icone {...p}>
    <path d="m9 6 6 6-6 6" />
  </Icone>
);

export const IconeVoltar = (p: Props) => (
  <Icone {...p}>
    <path d="M19 12H5M11 18l-6-6 6-6" />
  </Icone>
);

export const IconeTopo = (p: Props) => (
  <Icone {...p}>
    <path d="M12 19V5M6 11l6-6 6 6" />
  </Icone>
);

export const IconeArquivo = (p: Props) => (
  <Icone {...p}>
    <rect x="3" y="4" width="18" height="5" rx="1.5" />
    <path d="M5 9v9.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V9M10 13h4" />
  </Icone>
);

export const IconeCheck = (p: Props) => (
  <Icone {...p}>
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </Icone>
);

export const IconeEtiqueta = (p: Props) => (
  <Icone {...p}>
    <path d="M3 12.6V4.5A1.5 1.5 0 0 1 4.5 3h8.1a1.5 1.5 0 0 1 1 .4l7 7a1.5 1.5 0 0 1 0 2.2l-8 8a1.5 1.5 0 0 1-2.2 0l-7-7a1.5 1.5 0 0 1-.4-1Z" />
    <circle cx="8" cy="8" r="1.25" />
  </Icone>
);

export const IconeCodigo = (p: Props) => (
  <Icone {...p}>
    <path d="m8 7-5 5 5 5M16 7l5 5-5 5" />
  </Icone>
);

export const IconeLupaVazia = (p: Props) => (
  <Icone {...p}>
    <circle cx="11" cy="11" r="6.5" />
    <path d="m20 20-4.4-4.4M8.5 11h5" />
  </Icone>
);

export const IconeOrdenar = (p: Props) => (
  <Icone {...p}>
    <path d="M7 4v16M3.5 16.5 7 20l3.5-3.5M17 20V4M13.5 7.5 17 4l3.5 3.5" />
  </Icone>
);
