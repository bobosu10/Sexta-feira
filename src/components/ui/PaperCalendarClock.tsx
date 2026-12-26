import { useEffect, useId, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";

const PT_MONTHS_UPPER = [
  "JANEIRO",
  "FEVEREIRO",
  "MARÇO",
  "ABRIL",
  "MAIO",
  "JUNHO",
  "JULHO",
  "AGOSTO",
  "SETEMBRO",
  "OUTUBRO",
  "NOVEMBRO",
  "DEZEMBRO",
] as const;

const PT_MONTHS_SHORT_UPPER = [
  "JAN",
  "FEV",
  "MAR",
  "ABR",
  "MAI",
  "JUN",
  "JUL",
  "AGO",
  "SET",
  "OUT",
  "NOV",
  "DEZ",
] as const;

const PT_WEEKDAYS_UPPER = [
  "DOMINGO",
  "SEGUNDA",
  "TERÇA",
  "QUARTA",
  "QUINTA",
  "SEXTA",
  "SÁBADO",
] as const;

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function useLiveNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);
  return now;
}

/**
 * Argolas metálicas 3D estilo espiral de calendário físico (inspirado em ref-16).
 */
function SpiralRingsRow({
  count,
  ringWidth,
  ringHeight,
  holeSize,
  className = "",
}: {
  count: number;
  ringWidth: number;
  ringHeight: number;
  holeSize: number;
  className?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none flex w-full items-start justify-around px-1.5 ${className}`}
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="relative flex flex-col items-center">
          {/* Furo perfurado na faixa vermelha */}
          <span
            className="absolute rounded-full bg-[#3A0909]"
            style={{
              width: holeSize,
              height: holeSize,
              bottom: -Math.round(holeSize * 0.25),
              boxShadow: "inset 0 1px 2px rgba(0,0,0,0.85), 0 0.5px 0 rgba(255,255,255,0.28)",
            }}
          />
          {/* Argola metálica cilíndrica prateada */}
          <span
            className="relative z-10 block rounded-full"
            style={{
              width: ringWidth,
              height: ringHeight,
              background:
                "linear-gradient(90deg, #94A3B8 0%, #F8FAFC 34%, #FFFFFF 50%, #CBD5E1 72%, #64748B 100%)",
              boxShadow:
                "0 2px 3px rgba(0,0,0,0.55), inset 0 1px 1px rgba(255,255,255,0.9), inset 0 -1px 2px rgba(15,23,42,0.45)",
            }}
          />
        </div>
      ))}
    </div>
  );
}

/**
 * Canto inferior direito dobrado realista (page curl SVG fiel à ref-16).
 */
function PaperPageCurl({ size = 24 }: { size?: number }) {
  const gradId = useId();
  const shadowId = useId();
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className="pointer-events-none absolute right-0 bottom-0 z-20 block select-none"
    >
      <defs>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="46%" stopColor="#EAE6DE" />
          <stop offset="82%" stopColor="#C8C2B7" />
          <stop offset="100%" stopColor="#A9A296" />
        </linearGradient>
        <linearGradient id={shadowId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="rgba(15, 15, 25, 0.24)" />
          <stop offset="55%" stopColor="rgba(15, 15, 25, 0.08)" />
          <stop offset="100%" stopColor="rgba(15, 15, 25, 0)" />
        </linearGradient>
      </defs>
      {/* Fundo da folha de baixo exposta sob a dobra */}
      <path d="M 64 6 L 64 64 L 6 64 C 28 62, 54 44, 64 6 Z" fill="#E6E1D8" />
      {/* Sombra projetada da dobra na folha inferior */}
      <path d="M 64 12 L 64 64 L 12 64 C 34 58, 52 40, 64 12 Z" fill={`url(#${shadowId})`} />
      {/* Verso curvado da folha virando */}
      <path
        d="M 64 6 C 58 26, 46 38, 34 32 C 30 45, 22 57, 6 64 C 28 58, 48 44, 64 6 Z"
        fill={`url(#${gradId})`}
      />
      {/* Borda sutil luminosa do papel dobrado */}
      <path
        d="M 64 6 C 58 26, 46 38, 34 32 C 30 45, 22 57, 6 64"
        fill="none"
        stroke="rgba(120, 113, 102, 0.35)"
        strokeWidth="1.2"
      />
    </svg>
  );
}

interface PaperCalendarClockProps {
  /** Data exibida na folha de papel. Se omitida, acompanha o relógio ao vivo. */
  date?: Date;
  /** `header`: barra superior de todas as páginas; `hero`: destaque amplo na seção Agenda & Calendário */
  variant?: "header" | "hero";
  /** Ação opcional ao clicar no calendário físico (ex.: abrir aba Agenda) */
  onClick?: () => void;
  className?: string;
}

/**
 * Widget combinado: Calendário Físico de Papel (ref-16) + Relógio Digital Grande Empilhado HH/MM (ref-17).
 */
export function PaperCalendarClock({
  date,
  variant = "header",
  onClick,
  className = "",
}: PaperCalendarClockProps) {
  const liveNow = useLiveNow();
  const displayDate = date ?? liveNow;
  const monthFull = PT_MONTHS_UPPER[displayDate.getMonth()];
  const monthShort = PT_MONTHS_SHORT_UPPER[displayDate.getMonth()];
  const dayNum = displayDate.getDate();
  const weekday = PT_WEEKDAYS_UPPER[displayDate.getDay()];

  const hours = pad2(liveNow.getHours());
  const minutes = pad2(liveNow.getMinutes());
  const pageKey = `${displayDate.getFullYear()}-${displayDate.getMonth()}-${dayNum}`;

  const isHero = variant === "hero";
  const ariaDateText = `${weekday.toLowerCase()}, ${dayNum} de ${monthFull.toLowerCase()}, ${hours}:${minutes}`;

  const content = (
    <div
      data-testid={isHero ? "hero-paper-calendar-clock" : "header-paper-calendar-clock"}
      className={`inline-flex items-center select-none ${isHero ? "gap-4" : "gap-2.5"} ${className}`}
    >
      {/* ================= FOLHA DE CALENDÁRIO FÍSICO DE PAPEL (REF-16) ================= */}
      <div
        data-testid={isHero ? "hero-paper-calendar-card" : "header-paper-calendar-card"}
        className={`relative shrink-0 ${isHero ? "pt-2.5" : "pt-1.5"}`}
      >
        {/* Argolas metálicas no topo */}
        <div
          className="absolute inset-x-0 top-0 z-30"
          style={{ paddingLeft: isHero ? 4 : 2, paddingRight: isHero ? 4 : 2 }}
        >
          <SpiralRingsRow
            count={isHero ? 6 : 5}
            ringWidth={isHero ? 6 : 3.5}
            ringHeight={isHero ? 19 : 10}
            holeSize={isHero ? 8 : 5}
          />
        </div>

        {/* Camadas de papel empilhadas embaixo */}
        <div
          aria-hidden="true"
          className={`absolute inset-x-1 -bottom-[3px] rounded-b-[7px] bg-[#D9D4CB] ${
            isHero ? "h-3" : "h-1.5"
          }`}
          style={{ boxShadow: "0 4px 12px rgba(0, 0, 0, 0.45)" }}
        />

        {/* Folha principal */}
        <div
          className={`relative overflow-hidden bg-gradient-to-b from-[#FFFFFF] via-[#FAF8F4] to-[#EFECE5] text-center ${
            isHero
              ? "w-[104px] rounded-[11px] shadow-[0_14px_28px_-10px_rgba(0,0,0,0.72)]"
              : "w-[54px] rounded-[7px] shadow-[0_8px_18px_-6px_rgba(0,0,0,0.68)]"
          }`}
        >
          {/* Faixa superior vermelha brilhante */}
          <div
            className={`relative w-full ${isHero ? "h-[24px]" : "h-[13px]"}`}
            style={{
              background:
                "linear-gradient(180deg, #F03636 0%, #DF2222 54%, #BE1818 100%)",
              boxShadow:
                "inset 0 1px 0 rgba(255,255,255,0.35), 0 1px 2px rgba(0,0,0,0.22)",
            }}
          />

          {/* Conteúdo tipográfico da folha (com animação suave de virada ao mudar o dia) */}
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={pageKey}
              initial={{ opacity: 0.4, y: -3 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0.3, y: 3 }}
              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
              className={`relative z-10 flex flex-col items-center justify-center ${
                isHero ? "px-2 pt-2 pb-2.5" : "px-1 pt-0.5 pb-1"
              }`}
              style={{ fontFamily: 'Georgia, "Times New Roman", Cambria, serif' }}
            >
              <span
                className={`font-bold uppercase tracking-[0.06em] text-[#17171D] ${
                  isHero ? "text-[10.5px] leading-none" : "text-[6.5px] leading-none"
                }`}
              >
                {isHero ? monthFull : monthShort}
              </span>
              <span
                className={`tabular-nums font-bold leading-none text-[#0F0F14] ${
                  isHero ? "my-1 text-[44px] tracking-[-0.04em]" : "my-[1px] text-[20px] tracking-[-0.04em]"
                }`}
              >
                {dayNum}
              </span>
              <span
                className={`font-semibold uppercase tracking-[0.06em] text-[#666470] ${
                  isHero ? "text-[9.5px] leading-none" : "text-[6px] leading-none"
                }`}
              >
                {isHero ? weekday : weekday.slice(0, 3)}
              </span>
            </motion.div>
          </AnimatePresence>

          {/* Canto inferior direito dobrado */}
          <PaperPageCurl size={isHero ? 30 : 15} />
        </div>
      </div>

      {/* ================= RELÓGIO DIGITAL GRANDE EMPILHADO HH / MM (REF-17) ================= */}
      <div
        data-testid={isHero ? "hero-stacked-clock" : "header-stacked-clock"}
        aria-label={`Horário atual ${hours}:${minutes}`}
        className={`flex flex-col items-center justify-center tabular-nums select-none ${
          isHero ? "leading-[0.86]" : "leading-[0.84]"
        }`}
      >
        <span
          className={`block font-light tracking-[-0.045em] text-[#F6F6FA] ${
            isHero ? "text-[50px]" : "text-[26px]"
          }`}
        >
          {hours}
        </span>
        <span
          className={`block font-light tracking-[-0.045em] text-[#D8D8E8] ${
            isHero ? "mt-0.5 text-[50px]" : "mt-[1px] text-[26px]"
          }`}
        >
          {minutes}
        </span>
      </div>
    </div>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        title={`Abrir Agenda & Calendário (${ariaDateText})`}
        aria-label={`Abrir Agenda e Calendário · ${ariaDateText}`}
        className="group cursor-pointer rounded-2xl px-2 py-1 transition-transform duration-150 hover:-translate-y-0.5 active:scale-[0.98]"
      >
        {content}
      </button>
    );
  }

  return content;
}

interface PaperCalendarSheetProps {
  /** Título exibido na faixa vermelha superior da folha (ex.: "DEZEMBRO · 2026") */
  headerTitle: string;
  /** Subtítulo discreto na faixa vermelha superior */
  headerSubtitle?: string;
  /** Badge opcional alinhada à direita na faixa vermelha */
  headerRight?: ReactNode;
  /** Identificador de teste da visão interna */
  testId: string;
  children: ReactNode;
}

/**
 * Moldura de Calendário Físico de Folha de Papel (ref-16) aplicada à seção Agenda & Calendário:
 * argolas metálicas 3D, faixa superior vermelha, folha de papel marfim em camadas e canto dobrado.
 */
export function PaperCalendarSheet({
  headerTitle,
  headerSubtitle,
  headerRight,
  testId,
  children,
}: PaperCalendarSheetProps) {
  return (
    <div
      data-testid="paper-calendar-sheet"
      className="relative pt-3.5 pb-2"
    >
      {/* Argolas metálicas no topo da folha inteira */}
      <div className="pointer-events-none absolute inset-x-4 top-0 z-30">
        <SpiralRingsRow count={10} ringWidth={9} ringHeight={26} holeSize={12} />
      </div>

      {/* Camadas de folhas empilhadas na base */}
      <div
        aria-hidden="true"
        className="absolute inset-x-3 bottom-0 h-5 rounded-b-[26px] bg-[#CFC9BE]"
        style={{ boxShadow: "0 18px 36px -14px rgba(0, 0, 0, 0.72)" }}
      />
      <div
        aria-hidden="true"
        className="absolute inset-x-1.5 bottom-[4px] h-5 rounded-b-[26px] bg-[#E3DED5]"
      />

      {/* Folha principal de papel físico */}
      <div
        data-testid={testId}
        className="relative overflow-hidden rounded-[24px] bg-gradient-to-b from-[#FFFFFF] via-[#FAF8F4] to-[#F3EFE8] text-[#17171F] shadow-[0_22px_45px_-20px_rgba(0,0,0,0.78)]"
      >
        {/* Cabeçalho superior vermelho de encadernação */}
        <div
          className="relative flex flex-wrap items-end justify-between gap-3 px-6 pt-6 pb-3.5 text-white"
          style={{
            background:
              "linear-gradient(180deg, #EB3131 0%, #D92020 55%, #BC1717 100%)",
            boxShadow:
              "inset 0 1px 0 rgba(255,255,255,0.32), 0 3px 10px -2px rgba(120,10,10,0.35)",
          }}
        >
          <div>
            <h3
              className="text-[19px] font-bold uppercase tracking-[0.06em] text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.2)]"
              style={{ fontFamily: 'Georgia, "Times New Roman", Cambria, serif' }}
            >
              {headerTitle}
            </h3>
            {headerSubtitle && (
              <p className="mt-0.5 text-[11.5px] font-medium text-white/85">
                {headerSubtitle}
              </p>
            )}
          </div>
          {headerRight && <div className="flex items-center gap-2">{headerRight}</div>}
        </div>

        {/* Corpo da folha de papel */}
        <div className="relative z-10 p-5 pb-8">{children}</div>

        {/* Canto inferior direito dobrado realista */}
        <PaperPageCurl size={54} />
      </div>
    </div>
  );
}
