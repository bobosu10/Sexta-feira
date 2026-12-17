import { useState, type FormEvent } from "react";
import { motion } from "motion/react";
import {
  ArrowLeft,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  User,
  UserPlus,
} from "lucide-react";
import { MascotRenderer } from "@/components/mascot/MascotRenderer";
import { LiquidGlassButton } from "@/components/ui/LiquidGlassButton";
import { requestPasswordResetEmailCode } from "@/lib/auth/authService";
import { soundEngine } from "@/lib/soundEngine";
import { useAssistantStore } from "@/stores/assistantStore";
import { useAuthStore } from "@/stores/authStore";

export type AuthScreenMode = "login" | "register" | "forgot";

interface AuthScreenProps {
  initialMode?: AuthScreenMode;
  onAuthenticated?: () => void;
}

export function AuthScreen({ initialMode, onAuthenticated }: AuthScreenProps) {
  const muted = useAssistantStore((s) => s.muted);
  const { hasAnyAccount, login, register, resetPassword } = useAuthStore();

  const [mode, setMode] = useState<AuthScreenMode>(
    initialMode ?? (hasAnyAccount ? "login" : "login")
  );
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [recoveryToken, setRecoveryToken] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [busy, setBusy] = useState(false);
  const [sendingCode, setSendingCode] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const switchMode = (next: AuthScreenMode) => {
    setMode(next);
    setErrorMsg(null);
    setInfoMsg(null);
    setPassword("");
    setConfirmPassword("");
    soundEngine.play("tick", muted);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setBusy(true);

    try {
      if (mode === "login") {
        await login(email, password);
      } else if (mode === "register") {
        await register({ name, email, password, confirmPassword });
      } else {
        await resetPassword({
          email,
          recoveryCodeOrKey: recoveryToken,
          newPassword: password,
          confirmPassword,
        });
      }
      soundEngine.play("success", muted);
      onAuthenticated?.();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Não foi possível concluir a autenticação.");
    } finally {
      setBusy(false);
    }
  };

  const handleRequestEmailCode = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    setSendingCode(true);
    try {
      const res = await requestPasswordResetEmailCode(email);
      setInfoMsg(res.message);
      soundEngine.play("tick", muted);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Não foi possível enviar o código.");
    } finally {
      setSendingCode(false);
    }
  };

  const titleByMode: Record<AuthScreenMode, string> = {
    login: "Entrar na Sexta-Feira",
    register: "Criar sua conta",
    forgot: "Recuperar acesso",
  };

  const subtitleByMode: Record<AuthScreenMode, string> = {
    login: "Faça login uma única vez — sua sessão permanece ativa até você clicar em Sair.",
    register: "Seus dados ficam 100% privados no SQLite local do seu computador.",
    forgot: "Redefina sua senha com o código enviado por e-mail ou com sua Chave de Recuperação.",
  };

  return (
    <div
      data-testid="auth-screen"
      className="flex h-full min-h-screen w-full items-center justify-center overflow-y-auto bg-[#09090D] p-6 text-[#F4F4F8]"
      style={{
        backgroundImage:
          "radial-gradient(ellipse 65% 55% at 25% 35%, rgba(139, 92, 246, 0.14) 0%, transparent 72%)",
      }}
    >
      <div className="grid w-full max-w-4xl overflow-hidden rounded-[28px] bg-[#111119] shadow-[0_28px_80px_rgba(0,0,0,0.65)] md:grid-cols-[1fr_1.08fr]">
        {/* Palco Esquerdo — Mascote Sexta-Feira */}
        <div
          className="relative flex flex-col items-center justify-between gap-6 p-8 text-center md:p-10"
          style={{
            backgroundImage:
              "radial-gradient(circle at 50% 42%, rgba(139, 92, 246, 0.22) 0%, rgba(17, 17, 25, 0) 70%)",
          }}
        >
          <div className="inline-flex items-center gap-2 rounded-full bg-violet-500/15 px-3.5 py-1 text-[11.5px] font-medium text-violet-200">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Sessão única local · Offline-first</span>
          </div>

          <div className="flex flex-col items-center">
            <MascotRenderer
              state={busy ? "thinking" : mode === "register" ? "celebrating" : "waving"}
              size={128}
              interactive
              trackPointer
              glowIntensity="intense"
            />
            <h1 className="mt-5 text-[24px] font-semibold tracking-[-0.03em] text-[#F4F4F8]">
              Sexta-Feira
            </h1>
            <p className="mt-2 max-w-[260px] text-[13px] leading-relaxed text-[#9292AA]">
              Sua assistente pessoal leve em formato de Ilha Dinâmica e Hub completo.
            </p>
          </div>

          <div className="w-full rounded-2xl bg-white/[0.03] px-4 py-3 text-left text-[11.5px] leading-relaxed text-[#8B8BA4]">
            <p className="font-medium text-[#D6D6E6]">Login feito apenas 1 vez</p>
            <p className="mt-0.5">
              Ao reiniciar o Windows, você entra direto. Só pediremos sua senha novamente se você
              sair da conta.
            </p>
          </div>
        </div>

        {/* Coluna Direita — Formulário */}
        <div className="flex flex-col justify-center bg-[#151520] p-8 md:p-10">
          <motion.div
            key={mode}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.16 }}
          >
              {mode !== "login" && (
                <button
                  type="button"
                  onClick={() => switchMode("login")}
                  className="mb-4 inline-flex cursor-pointer items-center gap-1.5 text-[12px] font-medium text-[#9A9AB4] transition-colors hover:text-white"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Voltar para o login</span>
                </button>
              )}

              <h2 className="text-[21px] font-semibold tracking-[-0.025em] text-[#F4F4F8]">
                {titleByMode[mode]}
              </h2>
              <p className="mt-1 text-[12.5px] leading-relaxed text-[#8C8CA6]">
                {subtitleByMode[mode]}
              </p>

              {errorMsg && (
                <div
                  role="alert"
                  className="mt-4 rounded-2xl bg-rose-500/14 px-3.5 py-2.5 text-[12.5px] text-rose-200"
                >
                  {errorMsg}
                </div>
              )}

              {infoMsg && (
                <div className="mt-4 rounded-2xl bg-sky-500/14 px-3.5 py-2.5 text-[12.5px] text-sky-200">
                  {infoMsg}
                </div>
              )}

              <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 flex flex-col gap-3.5">
                {mode === "register" && (
                  <div>
                    <label
                      htmlFor="auth-name"
                      className="mb-1.5 block text-[11.5px] font-medium text-[#A4A4BE]"
                    >
                      Seu nome
                    </label>
                    <div className="relative">
                      <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6F6F88]" />
                      <input
                        id="auth-name"
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Ex.: Lucas"
                        className="h-11 w-full rounded-xl bg-[#1D1D2B] pl-10 pr-3.5 text-[13.5px] text-[#F4F4F8] placeholder:text-[#66667F] focus:outline-none focus:ring-2 focus:ring-violet-400/60"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="auth-email"
                    className="mb-1.5 block text-[11.5px] font-medium text-[#A4A4BE]"
                  >
                    E-mail
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6F6F88]" />
                    <input
                      id="auth-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="voce@email.com"
                      className="h-11 w-full rounded-xl bg-[#1D1D2B] pl-10 pr-3.5 text-[13.5px] text-[#F4F4F8] placeholder:text-[#66667F] focus:outline-none focus:ring-2 focus:ring-violet-400/60"
                    />
                  </div>
                </div>

                {mode === "forgot" && (
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between">
                      <label
                        htmlFor="auth-recovery"
                        className="text-[11.5px] font-medium text-[#A4A4BE]"
                      >
                        Código por e-mail ou Chave de Recuperação
                      </label>
                      <button
                        type="button"
                        disabled={sendingCode}
                        onClick={() => void handleRequestEmailCode()}
                        className="cursor-pointer text-[11.5px] font-medium text-violet-300 hover:text-violet-200 disabled:opacity-50"
                      >
                        {sendingCode ? "Enviando..." : "Enviar código por e-mail"}
                      </button>
                    </div>
                    <div className="relative">
                      <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6F6F88]" />
                      <input
                        id="auth-recovery"
                        type="text"
                        required
                        value={recoveryToken}
                        onChange={(e) => setRecoveryToken(e.target.value)}
                        placeholder="SF-XXXX-XXXX-XXXX ou código de 6 dígitos"
                        className="h-11 w-full rounded-xl bg-[#1D1D2B] pl-10 pr-3.5 text-[13px] text-[#F4F4F8] placeholder:text-[#66667F] focus:outline-none focus:ring-2 focus:ring-violet-400/60"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label
                      htmlFor="auth-password"
                      className="text-[11.5px] font-medium text-[#A4A4BE]"
                    >
                      {mode === "forgot" ? "Nova senha" : "Senha"}
                    </label>
                    {mode === "login" && (
                      <button
                        type="button"
                        onClick={() => switchMode("forgot")}
                        className="cursor-pointer text-[11.5px] font-medium text-violet-300 transition-colors hover:text-violet-200"
                      >
                        Esqueci minha senha
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6F6F88]" />
                    <input
                      id="auth-password"
                      type={showPassword ? "text" : "password"}
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Mínimo de 6 caracteres"
                      className="h-11 w-full rounded-xl bg-[#1D1D2B] pl-10 pr-10 text-[13.5px] text-[#F4F4F8] placeholder:text-[#66667F] focus:outline-none focus:ring-2 focus:ring-violet-400/60"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                      className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer text-[#7E7E98] hover:text-white"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                {(mode === "register" || mode === "forgot") && (
                  <div>
                    <label
                      htmlFor="auth-confirm-password"
                      className="mb-1.5 block text-[11.5px] font-medium text-[#A4A4BE]"
                    >
                      Confirmar {mode === "forgot" ? "nova senha" : "senha"}
                    </label>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6F6F88]" />
                      <input
                        id="auth-confirm-password"
                        type={showPassword ? "text" : "password"}
                        required
                        minLength={6}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Repita a senha"
                        className="h-11 w-full rounded-xl bg-[#1D1D2B] pl-10 pr-3.5 text-[13.5px] text-[#F4F4F8] placeholder:text-[#66667F] focus:outline-none focus:ring-2 focus:ring-violet-400/60"
                      />
                    </div>
                  </div>
                )}

                <LiquidGlassButton
                  type="submit"
                  variant="accent"
                  accentRgb="139, 92, 246"
                  disabled={busy}
                  className="mt-1 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full text-[13.5px] font-semibold"
                >
                  {busy ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : mode === "register" ? (
                    <UserPlus className="h-4 w-4" />
                  ) : mode === "forgot" ? (
                    <KeyRound className="h-4 w-4" />
                  ) : (
                    <ShieldCheck className="h-4 w-4" />
                  )}
                  <span>
                    {busy
                      ? "Validando..."
                      : mode === "login"
                        ? "Entrar"
                        : mode === "register"
                          ? "Criar conta e entrar"
                          : "Redefinir senha e entrar"}
                  </span>
                </LiquidGlassButton>
              </form>

              <div className="mt-5 border-t border-white/[0.06] pt-4 text-center text-[12.5px] text-[#8E8EA8]">
                {mode === "login" ? (
                  <p>
                    Ainda não tem conta?{" "}
                    <button
                      type="button"
                      onClick={() => switchMode("register")}
                      className="cursor-pointer font-semibold text-violet-300 transition-colors hover:text-violet-200"
                    >
                      Criar conta (Registro)
                    </button>
                  </p>
                ) : (
                  <p>
                    Já possui conta?{" "}
                    <button
                      type="button"
                      onClick={() => switchMode("login")}
                      className="cursor-pointer font-semibold text-violet-300 transition-colors hover:text-violet-200"
                    >
                      Fazer login
                    </button>
                  </p>
                )}
              </div>
            </motion.div>
        </div>
      </div>
    </div>
  );
}
