import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement> & { strokeWidth?: number };

/**
 * Ícone preenchido de Casa (estilo SF Symbols / referência) com recorte limpo da porta.
 */
export function SolidHomeIcon({ className = "h-4 w-4", ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
      {...props}
    >
      <path d="M11.32 2.48a1.1 1.1 0 0 1 1.36 0l8.2 6.56a1.1 1.1 0 0 1 .42.86v9.7A2.4 2.4 0 0 1 18.9 22h-3.65a1 1 0 0 1-1-1v-5.1a1.25 1.25 0 0 0-1.25-1.25h-2a1.25 1.25 0 0 0-1.25 1.25V21a1 1 0 0 1-1 1H5.1a2.4 2.4 0 0 1-2.4-2.4V9.9a1.1 1.1 0 0 1 .42-.86l8.2-6.56Z" />
    </svg>
  );
}

/**
 * Ícone preenchido de Chat (balão sólido arredondado estilo referência).
 */
export function SolidChatIcon({ className = "h-4 w-4", ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
      {...props}
    >
      <path d="M4.6 3.5h14.8A2.6 2.6 0 0 1 22 6.1v9.6a2.6 2.6 0 0 1-2.6 2.6H9.2l-4.65 3.1a.85.85 0 0 1-1.32-.71V18.3A2.6 2.6 0 0 1 2 15.7V6.1a2.6 2.6 0 0 1 2.6-2.6Z" />
    </svg>
  );
}

/**
 * Ícone preenchido de Calendário/Agenda com barra superior e recortes suaves.
 */
export function SolidCalendarIcon({ className = "h-4 w-4", ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
      {...props}
    >
      <path d="M7.5 2a1 1 0 0 1 1 1v1h7V3a1 1 0 1 1 2 0v1h1.3A2.7 2.7 0 0 1 21.5 6.7V8.5h-19V6.7A2.7 2.7 0 0 1 5.2 4h1.3V3a1 1 0 0 1 1-1Z" />
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M2.5 10h19v8.8a2.7 2.7 0 0 1-2.7 2.7H5.2a2.7 2.7 0 0 1-2.7-2.7V10Zm4.5 3.25a1 1 0 1 0 0 2h2a1 1 0 1 0 0-2H7Zm5 0a1 1 0 1 0 0 2h5a1 1 0 1 0 0-2h-5Z"
      />
    </svg>
  );
}

/**
 * Ícone preenchido de Microfone.
 */
export function SolidMicIcon({ className = "h-3.5 w-3.5", ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
      {...props}
    >
      <rect x="8.25" y="2.2" width="7.5" height="12.1" rx="3.75" />
      <path
        d="M5.5 11.2a1 1 0 0 1 1 1 5.5 5.5 0 0 0 11 0 1 1 0 1 1 2 0 7.5 7.5 0 0 1-6.5 7.43V21.5h2.25a1 1 0 1 1 0 2h-6.5a1 1 0 1 1 0-2H11v-1.87A7.5 7.5 0 0 1 4.5 12.2a1 1 0 0 1 1-1Z"
      />
    </svg>
  );
}

/**
 * Ícone de Volume com corpo do alto-falante preenchido e ondas limpas.
 */
export function SolidVolumeIcon({ className = "h-4 w-4", ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
      {...props}
    >
      <path d="M11.65 4.44a1.1 1.1 0 0 1 1.85.8v13.52a1.1 1.1 0 0 1-1.85.8l-4.2-3.71H4.3A1.8 1.8 0 0 1 2.5 14.05v-4.1a1.8 1.8 0 0 1 1.8-1.8h3.15l4.2-3.71Z" />
      <path
        d="M16.4 8.55a1 1 0 0 1 1.4.08 5.2 5.2 0 0 1 0 6.74 1 1 0 1 1-1.48-1.34 3.2 3.2 0 0 0 0-4.06 1 1 0 0 1 .08-1.42Z"
      />
      <path
        d="M19.1 5.85a1 1 0 0 1 1.4.09 8.8 8.8 0 0 1 0 12.12 1 1 0 1 1-1.49-1.33 6.8 6.8 0 0 0 0-9.46 1 1 0 0 1 .09-1.42Z"
      />
    </svg>
  );
}

/**
 * Ícone de Volume Silenciado com corpo preenchido.
 */
export function SolidVolumeMutedIcon({ className = "h-4 w-4", ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
      {...props}
    >
      <path d="M11.65 4.44a1.1 1.1 0 0 1 1.85.8v13.52a1.1 1.1 0 0 1-1.85.8l-4.2-3.71H4.3A1.8 1.8 0 0 1 2.5 14.05v-4.1a1.8 1.8 0 0 1 1.8-1.8h3.15l4.2-3.71Z" />
      <path d="M16.3 9.2a1 1 0 0 1 1.4 0L19 10.5l1.3-1.3a1 1 0 1 1 1.4 1.4L20.4 11.9l1.3 1.3a1 1 0 0 1-1.4 1.4L19 13.3l-1.3 1.3a1 1 0 0 1-1.4-1.4l1.3-1.3-1.3-1.3a1 1 0 0 1 0-1.4Z" />
    </svg>
  );
}
