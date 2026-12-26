import { useEffect, useState } from "react";
import { getUserInitials } from "@/lib/auth/authService";

interface UserAvatarProps {
  name: string;
  avatarUrl?: string | null;
  size?: "sm" | "md" | "lg";
  className?: string;
  testId?: string;
}

const SIZE_CLASSES: Record<"sm" | "md" | "lg", string> = {
  sm: "h-8 w-8 text-[11px]",
  md: "h-10 w-10 text-[13px]",
  lg: "h-14 w-14 text-[17px]",
};

/**
 * Avatar circular do usuário: exibe foto personalizada ou foto da conta de e-mail/Google
 * e recai automaticamente para as iniciais do nome se estiver offline ou sem foto pública.
 */
export function UserAvatar({
  name,
  avatarUrl,
  size = "sm",
  className = "",
  testId,
}: UserAvatarProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  useEffect(() => {
    setFailedUrl(null);
  }, [avatarUrl]);

  const showImage = Boolean(avatarUrl && avatarUrl.trim() && failedUrl !== avatarUrl);

  return (
    <div
      data-testid={testId}
      data-avatar-mode={showImage ? "image" : "initials"}
      className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-violet-500/25 font-semibold text-violet-200 ring-1 ring-white/10 select-none ${SIZE_CLASSES[size]} ${className}`}
    >
      {showImage ? (
        <img
          src={avatarUrl!}
          alt={`Foto de perfil de ${name}`}
          referrerPolicy="no-referrer"
          onError={() => setFailedUrl(avatarUrl ?? null)}
          className="h-full w-full object-cover"
        />
      ) : (
        <span>{getUserInitials(name)}</span>
      )}
    </div>
  );
}
