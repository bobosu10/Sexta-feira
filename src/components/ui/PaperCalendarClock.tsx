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
 * Textura orgânica sutil de fibra de papel (SVG fractalNoise inline, leve e offline).
 */
function PaperGrainOverlay({ opacity = 0.055 }: { opacity?: number }) {
  const filterId = useId();
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-10 h-full w-full select-none mix-blend-multiply"
      style={{ opacity }}
    >
      <filter id={filterId}>
        <feTurbulence
          type="fractalNoise"
          baseFrequency="0.82"
          numOctaves="3"
          stitchTiles="stitch"
        />
        <feColorMatrix type="saturate" values="0" />
      </filter>
      <rect width="100%" height="100%" filter={`url(#${filterId})`} />
    </svg>
  );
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
 * Canto inferior direito dobrado realista revelando a próxima folha do bloco por baixo (ref-16).
 */
function PaperPageCurl({ size = 24 }: { size?: number }) {
  const gradId = useId();
  const shadowId = useId();
  const underPageId = useId();
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className="pointer-events-none absolute right-0 bottom-0 z-20 block select-none"
    >
      <defs>
        <linearGradient id={underPageId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#DDD5C7" />
          <stop offset="55%" stopColor="#EAE3D6" />
          <stop offset="100%" stopColor="#D6CEBF" />
        </linearGradient>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFDF9" />
          <stop offset="46%" stopColor="#ECE6DA" />
          <stop offset="82%" stopColor="#C8BFB1" />
          <stop offset="100%" stopColor="#A69D8F" />
        </linearGradient>
        <linearGradient id={shadowId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="rgba(25, 18, 12, 0.3)" />
          <stop offset="55%" stopColor="rgba(25, 18, 12, 0.1)" />
          <stop offset="100%" stopColor="rgba(25, 18, 12, 0)" />
        </linearGradient>
      </defs>
      {/* Próxima folha do calendário exposta por baixo da dobra */}
      <path d="M 64 4 L 64 64 L 4 64 C 28 62, 54 44, 64 4 Z" fill={`url(#${underPageId})`} />
      {/* Linhas sutis das páginas empilhadas sob o canto levantado */}
      <line x1="22" y1="59" x2="62" y2="59" stroke="rgba(120,108,92,0.28)" strokeWidth="0.9" />
      <line x1="34" y1="53" x2="62" y2="53" stroke="rgba(120,108,92,0.2)" strokeWidth="0.8" />
      {/* Sombra projetada da dobra na folha inferior */}
      <path d="M 64 10 L 64 64 L 10 64 C 34 58, 52 40, 64 10 Z" fill={`url(#${shadowId})`} />
      {/* Verso curvado da folha virando */}
      <path
        d="M 64 4 C 58 25, 45 37, 33 31 C 29 44, 21 57, 4 64 C 28 58, 48 44, 64 4 Z"
        fill={`url(#${gradId})`}
      />
      {/* Borda sutil luminosa do papel dobrado */}
      <path
        d="M 64 4 C 58 25, 45 37, 33 31 C 29 44, 21 57, 4 64"
        fill="none"
        stroke="rgba(120, 108, 92, 0.42)"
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
 * Widget combinado: Calendário Físico de Papel em Pilha (ref-16) + Relógio Digital Grande Empilhado HH/MM (ref-17).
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
      {/* ================= FOLHA DE CALENDÁRIO FÍSICO EM PILHA DE PAPEL (REF-16) ================= */}
      <div
        data-testid={isHero ? "hero-paper-calendar-card" : "header-paper-calendar-card"}
        className={`relative shrink-0 ${isHero ? "pt-2.5 pb-2.5" : "pt-1.5 pb-1.5"}`}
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

        {/* Pilha real de páginas abaixo da folha principal */}
        <div
          aria-hidden="true"
          className={`absolute inset-x-[3px] bottom-0 border border-[#B9B0A0]/70 bg-[#CFC7B9] ${
            isHero ? "h-4 rounded-b-[11px]" : "h-2 rounded-b-[7px]"
          }`}
          style={{ boxShadow: "0 6px 14px rgba(0, 0, 0, 0.5)" }}
        />
        <div
          aria-hidden="true"
          className={`absolute inset-x-[2px] border border-[#C6BEB0]/80 bg-[#DDD6C9] ${
            isHero ? "bottom-[3px] h-4 rounded-b-[11px]" : "bottom-[1.5px] h-2 rounded-b-[7px]"
          }`}
        />
        <div
          aria-hidden="true"
          className={`absolute inset-x-[1px] border border-[#D4CCC0]/90 bg-[#EBE5DA] ${
            isHero ? "bottom-[6px] h-4 rounded-b-[11px]" : "bottom-[3px] h-2 rounded-b-[7px]"
          }`}
        />

        {/* Folha principal com textura de papel */}
        <div
          className={`relative overflow-hidden border border-[#DFD8CA] bg-gradient-to-b from-[#FFFEFA] via-[#FAF6EE] to-[#EFE8DB] text-center ${
            isHero
              ? "w-[104px] rounded-[11px] shadow-[0_12px_24px_-10px_rgba(0,0,0,0.68)]"
              : "w-[54px] rounded-[7px] shadow-[0_6px_14px_-5px_rgba(0,0,0,0.62)]"
          }`}
        >
          <PaperGrainOverlay opacity={0.05} />

          {/* Faixa superior vermelha brilhante */}
          <div
            className={`relative z-10 w-full ${isHero ? "h-[24px]" : "h-[13px]"}`}
            style={{
              background:
                "linear-gradient(180deg, #F03636 0%, #DF2222 54%, #BE1818 100%)",
              boxShadow:
                "inset 0 1px 0 rgba(255,255,255,0.35), 0 1px 2px rgba(0,0,0,0.22)",
            }}
          />

          {/* Linha de vinco / picote sutil abaixo da encadernação */}
          <div
            aria-hidden="true"
            className="relative z-10 h-[2px] w-full border-b border-dashed border-[#D3C9B9]"
            style={{ boxShadow: "inset 0 2px 3px -1px rgba(85, 55, 35, 0.22)" }}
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
                isHero ? "px-2 pt-1.5 pb-2.5" : "px-1 pt-0.5 pb-1"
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
        className="group cursor-pointer rounded-2xl px-1.5 py-0.5 transition-transform duration-150 hover:-translate-y-0.5 active:scale-[0.98]"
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
  /** Badge ou controles opcionais alinhados à direita na faixa vermelha */
  headerRight?: ReactNode;
  /** Identificador de teste da visão interna */
  testId: string;
  /** Modo compacto para mini-calendário do Início mantendo argolas, pilha de páginas e dobra */
  compact?: boolean;
  /** Classes adicionais no container raiz */
  className?: string;
  children: ReactNode;
}

/**
 * Moldura de Calendário Físico em Pilha de Folhas de Papel (ref-16) aplicada à seção Agenda & Calendário
 * e ao mini-calendário da página Início: argolas metálicas 3D, faixa vermelha com picote de destaque,
 * textura fibrosa de papel marfim, pilha visível de múltiplas páginas empilhadas e canto dobrado realista.
 */
export function PaperCalendarSheet({
  headerTitle,
  headerSubtitle,
  headerRight,
  testId,
  compact = false,
  className = "",
  children,
}: PaperCalendarSheetProps) {
  return (
    <div
      data-testid="paper-calendar-sheet"
      className={`relative flex flex-col ${
        compact ? "h-full pt-2.5 pr-2 pb-4" : "pt-3.5 pr-3 pb-6"
      } ${className}`}
    >
      {/* Argolas metálicas no topo da pilha */}
      <div
        className={`pointer-events-none absolute top-0 z-40 ${
          compact ? "inset-x-3 right-5" : "inset-x-4 right-7"
        }`}
      >
        <SpiralRingsRow
          count={compact ? 7 : 10}
          ringWidth={compact ? 7 : 9}
          ringHeight={compact ? 20 : 26}
          holeSize={compact ? 9 : 12}
        />
      </div>

      {/* ================= PILHA DE FOLHAS DE PAPEL (5 PÁGINAS VISÍVEIS EMPILHADAS) ================= */}
      {/* Base traseira da pilha (bloco mais profundo com leve inclinação natural de papel) */}
      <div
        aria-hidden="true"
        data-testid="paper-calendar-stack-layers"
        className={`pointer-events-none absolute right-0 bottom-0 border border-[#ADA494]/65 bg-[#BEB5A6] ${
          compact
            ? "inset-x-1.5 top-6 rounded-[20px]"
            : "inset-x-2 top-8 rounded-[22px]"
        }`}
        style={{
          transform: "rotate(0.45deg)",
          boxShadow: compact
            ? "0 18px 34px -14px rgba(0, 0, 0, 0.72)"
            : "0 24px 44px -14px rgba(0, 0, 0, 0.78)",
        }}
      />
      {/* Página 5 */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute border border-[#BBB2A3]/75 bg-[#CFC7B9] ${
          compact
            ? "inset-x-1 top-5 right-[1.5px] bottom-[3px] rounded-[20px]"
            : "inset-x-1.5 top-7 right-[2px] bottom-[4px] rounded-[22px]"
        }`}
        style={{ transform: "rotate(-0.25deg)" }}
      />
      {/* Página 4 */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute border border-[#C8BFB1]/85 bg-[#DDD5C7] ${
          compact
            ? "inset-x-[3px] top-4 right-[3px] bottom-[6px] rounded-[20px]"
            : "inset-x-1 top-6 right-[4px] bottom-[8px] rounded-[23px]"
        }`}
      />
      {/* Página 3 */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute border border-[#D4CCB9]/90 bg-[#E8E1D4] ${
          compact
            ? "inset-x-0.5 top-3.5 right-[4.5px] bottom-[9px] rounded-[21px]"
            : "inset-x-0.5 top-5 right-[6px] bottom-[12px] rounded-[23px]"
        }`}
      />
      {/* Página 2 (logo abaixo da folha atual — com estrias sutis de bloco de papel) */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute border border-[#DDD5C7] bg-[#F2ECE0] ${
          compact
            ? "inset-x-0 top-3 right-[6px] bottom-[12px] rounded-[22px]"
            : "inset-x-0 top-4 right-[8px] bottom-[16px] rounded-[24px]"
        }`}
        style={{
          backgroundImage:
            "repeating-linear-gradient(180deg, rgba(160,145,120,0.06) 0px, rgba(160,145,120,0.06) 1px, transparent 1px, transparent 4px)",
        }}
      />

      {/* ================= FOLHA PRINCIPAL DO MÊS (PAPEL TEXTURIZADO MARFIM) ================= */}
      <div
        data-testid={testId}
        className={`relative z-10 flex flex-1 flex-col overflow-hidden border border-[#DED6C8] bg-gradient-to-b from-[#FFFDF9] via-[#FAF5EC] to-[#EFE8DA] text-[#17171F] ${
          compact ? "rounded-[22px]" : "rounded-[24px]"
        }`}
        style={{
          boxShadow:
            "0 10px 26px -10px rgba(25, 18, 12, 0.45), inset 0 0 42px rgba(175, 155, 125, 0.16)",
        }}
      >
        {/* Textura de fibra de papel natural */}
        <PaperGrainOverlay opacity={0.055} />

        {/* Cabeçalho superior vermelho de encadernação */}
        <div
          className={`relative z-10 flex flex-wrap items-center justify-between gap-2 text-white ${
            compact ? "px-4 pt-4 pb-2.5" : "items-end gap-3 px-6 pt-6 pb-3.5"
          }`}
          style={{
            background:
              "linear-gradient(180deg, #EB3131 0%, #D92020 55%, #BC1717 100%)",
            boxShadow:
              "inset 0 1px 0 rgba(255,255,255,0.32), 0 3px 10px -2px rgba(120,10,10,0.35)",
          }}
        >
          <div className="min-w-0">
            <h3
              className={`truncate font-bold uppercase tracking-[0.06em] text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.2)] ${
                compact ? "text-[13px]" : "text-[19px]"
              }`}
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
          {headerRight && <div className="flex shrink-0 items-center gap-1.5">{headerRight}</div>}
        </div>

        {/* Vinco + picote de destaque da folha física logo abaixo da faixa vermelha */}
        <div
          aria-hidden="true"
          className="relative z-10 flex h-2.5 w-full shrink-0 items-center justify-between px-4"
          style={{
            background:
              "linear-gradient(180deg, rgba(110, 75, 50, 0.14) 0%, rgba(110, 75, 50, 0.03) 55%, transparent 100%)",
          }}
        >
          <div
            className="h-[2px] w-full opacity-55"
            style={{
              backgroundImage:
                "repeating-linear-gradient(90deg, #B7AC9A 0px, #B7AC9A 5px, transparent 5px, transparent 11px)",
            }}
          />
        </div>

        {/* Corpo da folha de papel */}
        <div
          className={`relative z-10 flex flex-1 flex-col ${
            compact ? "justify-between px-3.5 pt-2 pb-6" : "px-5 pt-3 pb-9"
          }`}
        >
          {children}
        </div>

        {/* Canto inferior direito dobrado realista revelando as páginas empilhadas */}
        <PaperPageCurl size={compact ? 38 : 62} />
      </div>
    </div>
  );
}
