import type { SVGProps } from "react";

interface SpotifyIconProps extends SVGProps<SVGSVGElement> {
  strokeWidth?: number;
}

/**
 * Ícone vetorial limpo do Spotify (3 ondas acústicas em disco),
 * compatível com a assinatura de ícones lucide-react no projeto.
 */
export function SpotifyIcon({ className = "h-4 w-4", ...props }: SpotifyIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
      {...props}
    >
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth={1.75} />
      <path
        d="M7.6 9.9c2.95-.85 6.3-.62 8.95.75"
        stroke="currentColor"
        strokeWidth={1.85}
        strokeLinecap="round"
      />
      <path
        d="M8.4 13.1c2.45-.68 5.2-.48 7.35.65"
        stroke="currentColor"
        strokeWidth={1.7}
        strokeLinecap="round"
      />
      <path
        d="M9.3 16.15c1.9-.48 4.05-.34 5.7.52"
        stroke="currentColor"
        strokeWidth={1.55}
        strokeLinecap="round"
      />
    </svg>
  );
}
