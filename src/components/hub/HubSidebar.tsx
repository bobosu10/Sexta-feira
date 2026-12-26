import type { ComponentType } from "react";
import { motion } from "motion/react";
import {
  ChevronLeft,
  ChevronRight,
  Database,
  Dumbbell,
  LogOut,
  Mail,
  Settings,
  TrendingUp,
} from "lucide-react";
import { SolidCalendarIcon, SolidHomeIcon, WhatsAppIcon } from "@/components/icons/SolidIcons";
import { MascotRenderer } from "@/components/mascot/MascotRenderer";
import { SpotifyIcon } from "@/components/spotify/SpotifyIcon";
import { UserAvatar } from "@/components/ui/UserAvatar";
import type { AuthUserPublic } from "@/lib/auth/authService";
import type { HubTabId } from "@/lib/tauriBridge";

export interface HubNavItem {
  id: HubTabId;
  label: string;
  subtitle: string;
  icon: ComponentType<{ className?: string; strokeWidth?: number }>;
}

export const HUB_NAV_ITEMS: HubNavItem[] = [
  { id: "inicio", label: "Início", subtitle: "Resumo do dia", icon: SolidHomeIcon },
  { id: "treinos", label: "Treinos", subtitle: "Academia & Corrida", icon: Dumbbell },
  { id: "agenda", label: "Agenda", subtitle: "Calendário & Tarefas", icon: SolidCalendarIcon },
  { id: "financeiro", label: "Financeiro", subtitle: "Caixa & Investimentos", icon: TrendingUp },
  { id: "spotify", label: "Spotify", subtitle: "Player & Controle", icon: SpotifyIcon },
  { id: "whatsapp", label: "WhatsApp", subtitle: "Mensagens & Contatos", icon: WhatsAppIcon },
  { id: "email", label: "E-mail", subtitle: "Gmail, Outlook & IMAP", icon: Mail },
  { id: "configuracoes", label: "Configurações", subtitle: "Sistema, IA & Sons", icon: Settings },
];

interface HubSidebarProps {
  activeTab: HubTabId;
  collapsed: boolean;
  version: string;
  dbConnected: boolean;
  authUser?: AuthUserPublic | null;
  onSelectTab: (tab: HubTabId) => void;
  onToggleCollapse: () => void;
  onLogout?: () => void;
}

export function HubSidebar({
  activeTab,
  collapsed,
  version,
  dbConnected,
  authUser,
  onSelectTab,
  onToggleCollapse,
  onLogout,
}: HubSidebarProps) {
  return (
    <aside
      aria-label="Navegação principal do Hub"
      className={`relative flex h-full shrink-0 flex-col bg-[#0B0B11] transition-[width] duration-200 ease-out ${
        collapsed ? "w-[78px]" : "w-[248px]"
      }`}
    >
      {/* Cabeçalho da marca */}
      <div className="flex h-[74px] items-center justify-between px-4">
        <div className="flex min-w-0 items-center gap-3">
          <MascotRenderer state="idle" size={34} interactive trackPointer />
          {!collapsed && (
            <div className="min-w-0">
              <p className="truncate text-[15px] font-semibold tracking-[-0.02em] text-[#F4F4F8]">
                Sexta-Feira
              </p>
              <p className="tabular-nums text-[11px] text-[#7D7D94]">Hub · v{version}</p>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={collapsed ? "Expandir menu lateral" : "Recolher menu lateral"}
          title={collapsed ? "Expandir menu lateral" : "Recolher menu lateral"}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[#8888A0] transition-colors duration-150 hover:bg-white/[0.06] hover:text-[#F4F4F8] active:scale-95"
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </button>
      </div>

      {/* Lista de abas */}
      <nav className="flex flex-1 flex-col gap-1.5 px-3 py-4">
        {HUB_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              title={collapsed ? `${item.label} — ${item.subtitle}` : undefined}
              aria-current={active ? "page" : undefined}
              className={`group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/70 ${
                active
                  ? "text-[#F4F4F8]"
                  : "text-[#8E8EA6] hover:bg-white/[0.04] hover:text-[#E2E2EE]"
              }`}
            >
              {active && (
                <motion.span
                  layoutId="hub-sidebar-active"
                  transition={{ type: "spring", stiffness: 460, damping: 34 }}
                  className="absolute inset-0 rounded-xl bg-violet-500/[0.15]"
                />
              )}

              <Icon
                className={`relative z-10 h-[18px] w-[18px] shrink-0 transition-colors duration-150 ${
                  active
                    ? item.id === "spotify"
                      ? "text-[#1DB954]"
                      : item.id === "whatsapp"
                        ? "text-[#25D366]"
                        : item.id === "email"
                          ? "text-sky-400"
                          : "text-violet-300"
                    : "text-[#7B7B93] group-hover:text-[#D1D1E0]"
                }`}
                strokeWidth={1.85}
              />

              {!collapsed && (
                <div className="relative z-10 min-w-0 flex-1">
                  <p className="truncate text-[13.5px] font-medium leading-tight">{item.label}</p>
                  <p className="truncate text-[11px] text-[#73738B]">{item.subtitle}</p>
                </div>
              )}
            </button>
          );
        })}
      </nav>

      {/* Rodape com perfil autenticado + status do banco local */}
      <div className="flex flex-col gap-2 px-3.5 py-3">
        {authUser && (
          <div
            data-testid="sidebar-auth-profile"
            className={`flex items-center gap-2.5 rounded-xl bg-white/[0.04] px-2.5 py-2 ${
              collapsed ? "justify-center" : ""
            }`}
          >
            <button
              type="button"
              onClick={() => onSelectTab("configuracoes")}
              title="Alterar foto de perfil nas Configurações"
              aria-label="Abrir configurações de foto de perfil"
              className="group relative shrink-0 cursor-pointer rounded-full transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/70"
            >
              <UserAvatar
                name={authUser.name}
                avatarUrl={authUser.avatarUrl}
                size="sm"
                testId="sidebar-user-avatar"
              />
            </button>
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <p className="truncate text-[12px] font-medium text-[#E8E8F4]">{authUser.name}</p>
                <p className="truncate text-[10.5px] text-[#7D7D94]">{authUser.email}</p>
              </div>
            )}
            {onLogout && (
              <button
                type="button"
                onClick={onLogout}
                title="Sair da conta"
                aria-label="Sair da conta"
                className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[#8888A0] transition-colors hover:bg-rose-500/15 hover:text-rose-300"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}

        <div
          className={`flex items-center gap-2.5 rounded-xl bg-white/[0.03] px-2.5 py-2 ${
            collapsed ? "justify-center" : ""
          }`}
          title={
            dbConnected
              ? "SQLite local conectado (offline-first)"
              : "Modo preview no navegador (armazenamento local temporário)"
          }
        >
          <Database
            className={`h-3.5 w-3.5 shrink-0 ${
              dbConnected ? "text-emerald-400" : "text-amber-400"
            }`}
          />
          {!collapsed && (
            <div className="min-w-0">
              <p className="truncate text-[11.5px] font-medium text-[#D6D6E4]">
                {dbConnected ? "SQLite local ativo" : "Preview navegador"}
              </p>
              <p className="truncate text-[10.5px] text-[#73738A]">
                {dbConnected ? "Dados 100% privados no PC" : "Rode via pnpm tauri dev"}
              </p>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
