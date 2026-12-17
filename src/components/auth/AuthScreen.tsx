import { useEffect, useState, type FormEvent } from "react";
import { motion } from "motion/react";
import {
  ArrowLeft,
  Check,
  Copy,
  ExternalLink,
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
import {
  getBundledGoogleOAuthConfig,
  GOOGLE_AUTH_REDIRECT_URI,
  loadSavedGoogleOAuthConfig,
  requestPasswordResetEmailCode,
  validateStrongPassword,
} from "@/lib/auth/authService";
import { soundEngine } from "@/lib/soundEngine";
import { cancelEmailOAuth, openExternalUrl } from "@/lib/tauriBridge";
import { useAssistantStore } from "@/stores/assistantStore";
import { useAuthStore } from "@/stores/authStore";

export type AuthScreenMode = "login" | "register" | "forgot";

interface AuthScreenProps {
  initialMode?: AuthScreenMode;
  onAuthenticated?: () => void;
}

function GoogleLogoIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.4c-.2 1.3-1.5 3.9-5.4 3.9-3.2 0-5.9-2.7-5.9-6s2.7-6 5.9-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.9 9.1-9.3 0-.6-.1-1.1-.2-1.6H12Z"
      />
      <path
        fill="#34A853"
        d="M3.6 7.4 6.8 9.7C7.6 7.6 9.6 6 12 6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.4 14.6 2.5 12 2.5 8.2 2.5 5 4.6 3.6 7.4Z"
      />
      <path
        fill="#FBBC05"
        d="M12 21.5c2.5 0 4.7-.8 6.3-2.3l-2.9-2.4c-.8.6-1.9 1.1-3.4 1.1-2.6 0-4.8-1.7-5.6-4.1l-3.2 2.5c1.5 3.1 4.7 5.2 8.8 5.2Z"
      />
      <path
        fill="#4285F4"
        d="M21.1 12.2c0-.6-.1-1.1-.2-1.6H12v3.9h5.4c-.3 1.2-1 2.2-2 2.9l2.9 2.4c1.7-1.6 2.8-4 2.8-7.6Z"
      />
    </svg>
  );
}

export function AuthScreen({ initialMode, onAuthenticated }: AuthScreenProps) {
  const muted = useAssistantStore((s) => s.muted);
  const { hasAnyAccount, login, loginWithGoogle, register, resetPassword } = useAuthStore();

  const [mode, setMode] = useState<AuthScreenMode>(
    initialMode ?? (hasAnyAccount ? "login" : "login")
  );
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [recoveryToken, setRecoveryToken] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // Estado da opção expressa Google OAuth 2.0 PKCE (já nasce pronto se .env.local estiver preenchido)
  const bundledGoogle = getBundledGoogleOAuthConfig();
  const [googleClientId, setGoogleClientId] = useState(bundledGoogle.clientId);
  const [googleClientSecret, setGoogleClientSecret] = useState(bundledGoogle.clientSecret);
  const [showGoogleConfig, setShowGoogleConfig] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [redirectCopied, setRedirectCopied] = useState(false);

  const [busy, setBusy] = useState(false);
  const [sendingCode, setSendingCode] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  useEffect(() => {
    void loadSavedGoogleOAuthConfig()
      .then((cfg) => {
        if (cfg.clientId) setGoogleClientId(cfg.clientId);
        if (cfg.clientSecret) setGoogleClientSecret(cfg.clientSecret);
      })
      .catch(() => {});
  }, []);

  const passwordCheck = validateStrongPassword(password);
  const showPasswordRules = mode === "register" || mode === "forgot";

  const switchMode = (next: AuthScreenMode) => {
    setMode(next);
    setErrorMsg(null);
    setInfoMsg(null);
    setPassword("");
    setConfirmPassword("");
    setShowGoogleConfig(false);
    soundEngine.play("tick", muted);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    if (showPasswordRules && !passwordCheck.isValid) {
      setErrorMsg(
        passwordCheck.errorMessage ??
          "A senha precisa conter maiúscula, número, símbolo e pelo menos 6 caracteres."
      );
      return;
    }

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

  const handleGoogleExpressAction = async () => {
    setErrorMsg(null);
    setInfoMsg(null);

    if (!googleClientId.trim()) {
      setShowGoogleConfig(true);
      soundEngine.play("tick", muted);
      return;
    }

    setGoogleBusy(true);
    try {
      await loginWithGoogle({
        clientId: googleClientId,
        clientSecret: googleClientSecret || undefined,
      });
      soundEngine.play("success", muted);
      onAuthenticated?.();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Não foi possível autenticar com a Conta Google."
      );
    } finally {
      setGoogleBusy(false);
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
      <div className="grid w-full max-w-4xl overflow-hidden rounded-[28px] bg-[#111119] shadow-[0_28px_80px_rgba(0,0,0,0.65)] md:grid-cols-[1fr_1.12fr]">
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
              state={busy || googleBusy ? "thinking" : mode === "register" ? "celebrating" : "waving"}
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

            {/* Opção Expressa com o Google (Login e Registro) */}
            {mode !== "forgot" && (
              <div className="mt-5 flex flex-col gap-2.5">
                <button
                  type="button"
                  disabled={googleBusy || busy}
                  onClick={() => void handleGoogleExpressAction()}
                  data-testid="auth-google-button"
                  className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2.5 rounded-full bg-white/[0.08] px-4 text-[13px] font-medium text-[#F4F4F8] transition-colors hover:bg-white/[0.14] active:scale-[0.99] disabled:opacity-55"
                >
                  {googleBusy ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <GoogleLogoIcon className="h-4 w-4" />
                  )}
                  <span>
                    {googleBusy
                      ? "Aguardando conta Google no navegador..."
                      : mode === "register"
                        ? "Criar conta com o Google"
                        : "Entrar com o Google"}
                  </span>
                </button>

                {googleBusy && (
                  <button
                    type="button"
                    onClick={() => void cancelEmailOAuth()}
                    className="self-center cursor-pointer text-[11.5px] text-[#9A9AB4] hover:text-white"
                  >
                    Cancelar espera do navegador
                  </button>
                )}

                {showGoogleConfig && (
                  <div
                    data-testid="auth-google-config-panel"
                    className="flex flex-col gap-2.5 rounded-2xl bg-[#1B1B29] p-3.5 text-[12px]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-[#E4E4F2]">
                        Configurar Google OAuth (1 única vez)
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          void openExternalUrl("https://console.cloud.google.com/apis/credentials")
                        }
                        className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-medium text-sky-300 hover:text-sky-200"
                      >
                        <span>Google Cloud</span>
                        <ExternalLink className="h-3 w-3" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-2 rounded-xl bg-black/30 px-2.5 py-1.5 text-[11px] text-[#A2A2BC]">
                      <code className="truncate text-sky-300">{GOOGLE_AUTH_REDIRECT_URI}</code>
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard?.writeText(GOOGLE_AUTH_REDIRECT_URI);
                          setRedirectCopied(true);
                        }}
                        className="inline-flex shrink-0 cursor-pointer items-center gap-1 text-white/80 hover:text-white"
                      >
                        <Copy className="h-3 w-3" />
                        <span>{redirectCopied ? "Copiado" : "Copiar URI"}</span>
                      </button>
                    </div>

                    <input
                      type="text"
                      value={googleClientId}
                      onChange={(e) => setGoogleClientId(e.target.value)}
                      placeholder="Cole o Google OAuth Client ID (Desktop App)"
                      aria-label="Google OAuth Client ID"
                      className="h-9 w-full rounded-xl bg-[#12121C] px-3 text-[12px] text-[#F4F4F8] placeholder:text-[#686882] focus:outline-none focus:ring-2 focus:ring-violet-400/50"
                    />
                    <input
                      type="password"
                      value={googleClientSecret}
                      onChange={(e) => setGoogleClientSecret(e.target.value)}
                      placeholder="Client Secret (opcional)"
                      aria-label="Google OAuth Client Secret"
                      className="h-9 w-full rounded-xl bg-[#12121C] px-3 text-[12px] text-[#F4F4F8] placeholder:text-[#686882] focus:outline-none focus:ring-2 focus:ring-violet-400/50"
                    />

                    <button
                      type="button"
                      disabled={googleBusy || !googleClientId.trim()}
                      onClick={() => void handleGoogleExpressAction()}
                      className="h-9 w-full cursor-pointer rounded-full bg-violet-500/25 text-[12px] font-semibold text-violet-100 transition-colors hover:bg-violet-500/35 disabled:opacity-45"
                    >
                      Autorizar com o Google agora
                    </button>
                  </div>
                )}

                <div className="my-1 flex items-center gap-3 text-[11px] text-[#6E6E88]">
                  <span className="h-px flex-1 bg-white/[0.07]" />
                  <span>ou continue com e-mail e senha</span>
                  <span className="h-px flex-1 bg-white/[0.07]" />
                </div>
              </div>
            )}

            {errorMsg && (
              <div
                role="alert"
                className="mt-3 rounded-2xl bg-rose-500/14 px-3.5 py-2.5 text-[12.5px] text-rose-200"
              >
                {errorMsg}
              </div>
            )}

            {infoMsg && (
              <div className="mt-3 rounded-2xl bg-sky-500/14 px-3.5 py-2.5 text-[12.5px] text-sky-200">
                {infoMsg}
              </div>
            )}

            <form onSubmit={(e) => void handleSubmit(e)} className="mt-3.5 flex flex-col gap-3.5">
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
                    autoComplete={mode === "login" ? "current-password" : "new-password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={
                      showPasswordRules ? "Ex.: Sexta@2026" : "Digite sua senha"
                    }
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

                {/* Checklist visual dos requisitos de senha forte */}
                {showPasswordRules && (
                  <div
                    data-testid="password-rules-checklist"
                    className="mt-2 grid grid-cols-2 gap-1.5 rounded-xl bg-white/[0.03] px-3 py-2 text-[11px]"
                  >
                    {[
                      { ok: passwordCheck.minLength, label: "6+ caracteres" },
                      { ok: passwordCheck.hasUppercase, label: "1 letra maiúscula" },
                      { ok: passwordCheck.hasNumber, label: "1 número" },
                      { ok: passwordCheck.hasSymbol, label: "1 símbolo (!@#$)" },
                    ].map((rule) => (
                      <span
                        key={rule.label}
                        className={`inline-flex items-center gap-1.5 transition-colors ${
                          rule.ok ? "text-emerald-300" : "text-[#7F7F99]"
                        }`}
                      >
                        <Check
                          className={`h-3 w-3 shrink-0 ${
                            rule.ok ? "opacity-100" : "opacity-30"
                          }`}
                        />
                        <span>{rule.label}</span>
                      </span>
                    ))}
                  </div>
                )}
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
                      autoComplete="new-password"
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
                disabled={busy || googleBusy}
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
