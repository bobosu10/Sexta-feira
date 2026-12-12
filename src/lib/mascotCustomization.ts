import { getSetting, setSetting } from "./database";

export type MascotHeadAccessory =
  | "none"
  | "crown"
  | "santa-hat"
  | "witch-hat"
  | "beanie"
  | "party-hat"
  | "bow"
  | "super-saiyan";

export type MascotEyeAccessory = "none" | "sunglasses" | "glasses";

export type MascotNeckAccessory = "none" | "scarf";

export type MascotCostume = "none" | "pumpkin";

export type MascotSlot = "head" | "eyes" | "neck" | "costume";

export type MascotFunAnimation =
  | "none"
  | "wink"
  | "dancing"
  | "proud"
  | "love"
  | "greeting"
  | "surprised"
  | "yawn"
  | "dizzy"
  | "ki-charge";

export interface MascotAppearance {
  head: MascotHeadAccessory;
  eyes: MascotEyeAccessory;
  neck: MascotNeckAccessory;
  costume: MascotCostume;
}

export const DEFAULT_MASCOT_APPEARANCE: MascotAppearance = {
  head: "none",
  eyes: "none",
  neck: "none",
  costume: "none",
};

export const MASCOT_APPEARANCE_SETTING_KEY = "mascot_appearance";

export interface MascotCatalogItem {
  id: string;
  slot: MascotSlot;
  value:
    | MascotHeadAccessory
    | MascotEyeAccessory
    | MascotNeckAccessory
    | MascotCostume;
  label: string;
  subtitle: string;
  accentHex: string;
  reaction: MascotFunAnimation;
  specialBadge?: string;
}

export const MASCOT_CATALOG: ReadonlyArray<MascotCatalogItem> = [
  {
    id: "head:super-saiyan",
    slot: "head",
    value: "super-saiyan",
    label: "Super Saiyajin",
    subtitle: "Cabelo lendário dourado · chance de carregar o Ki ao clicar",
    accentHex: "#FACC15",
    reaction: "ki-charge",
    specialBadge: "Efeito Ki",
  },
  {
    id: "head:crown",
    slot: "head",
    value: "crown",
    label: "Coroa Real",
    subtitle: "Coroa dourada com joias brilhantes",
    accentHex: "#F59E0B",
    reaction: "proud",
  },
  {
    id: "head:santa-hat",
    slot: "head",
    value: "santa-hat",
    label: "Chapéu de Natal",
    subtitle: "Gorro natalino clássico com pompom",
    accentHex: "#EF4444",
    reaction: "dancing",
  },
  {
    id: "head:witch-hat",
    slot: "head",
    value: "witch-hat",
    label: "Chapéu de Bruxa",
    subtitle: "Chapéu místico roxo com fivela dourada",
    accentHex: "#8B5CF6",
    reaction: "wink",
  },
  {
    id: "head:beanie",
    slot: "head",
    value: "beanie",
    label: "Touca Azul",
    subtitle: "Touca aconchegante com pompom branco",
    accentHex: "#3B82F6",
    reaction: "greeting",
  },
  {
    id: "head:party-hat",
    slot: "head",
    value: "party-hat",
    label: "Chapéu de Festa",
    subtitle: "Cone festivo rosa com confetes",
    accentHex: "#EC4899",
    reaction: "dancing",
  },
  {
    id: "head:bow",
    slot: "head",
    value: "bow",
    label: "Lacinho Rosa",
    subtitle: "Laço delicado no topo da cabeça",
    accentHex: "#F472B6",
    reaction: "love",
  },
  {
    id: "eyes:sunglasses",
    slot: "eyes",
    value: "sunglasses",
    label: "Óculos Escuros",
    subtitle: "Visual descolado com lentes espelhadas",
    accentHex: "#64748B",
    reaction: "wink",
  },
  {
    id: "eyes:glasses",
    slot: "eyes",
    value: "glasses",
    label: "Óculos Redondos",
    subtitle: "Armação dourada clássica",
    accentHex: "#D97706",
    reaction: "surprised",
  },
  {
    id: "neck:scarf",
    slot: "neck",
    value: "scarf",
    label: "Cachecol",
    subtitle: "Cachecol listrado vermelho e branco",
    accentHex: "#F43F5E",
    reaction: "love",
  },
  {
    id: "costume:pumpkin",
    slot: "costume",
    value: "pumpkin",
    label: "Abóbora",
    subtitle: "Fantasia temática de abóbora brilhante",
    accentHex: "#F97316",
    reaction: "surprised",
  },
];

export const MASCOT_SLOT_LABELS: Record<MascotSlot, string> = {
  head: "Cabeça & Cabelo",
  eyes: "Rosto & Óculos",
  neck: "Pescoço",
  costume: "Fantasia",
};

export const RANDOM_STUDIO_ANIMATIONS: ReadonlyArray<{
  id: Exclude<MascotFunAnimation, "none" | "ki-charge">;
  label: string;
}> = [
  { id: "wink", label: "Piscadinha" },
  { id: "dancing", label: "Dançando" },
  { id: "proud", label: "Orgulhosa" },
  { id: "love", label: "Apaixonada" },
  { id: "greeting", label: "Acenando" },
  { id: "surprised", label: "Surpresa" },
  { id: "yawn", label: "Bocejando" },
  { id: "dizzy", label: "Girando" },
];

export const FUN_ANIMATION_LABELS: Record<MascotFunAnimation, string> = {
  none: "Observando",
  wink: "Piscadinha",
  dancing: "Dançando",
  proud: "Orgulhosa",
  love: "Apaixonada",
  greeting: "Acenando",
  surprised: "Surpresa!",
  yawn: "Bocejando...",
  dizzy: "Tontinha",
  "ki-charge": "Carregando o Ki!",
};

const VALID_HEADS = new Set<MascotHeadAccessory>([
  "none",
  "crown",
  "santa-hat",
  "witch-hat",
  "beanie",
  "party-hat",
  "bow",
  "super-saiyan",
]);

const VALID_EYES = new Set<MascotEyeAccessory>(["none", "sunglasses", "glasses"]);
const VALID_NECKS = new Set<MascotNeckAccessory>(["none", "scarf"]);
const VALID_COSTUMES = new Set<MascotCostume>(["none", "pumpkin"]);

export function sanitizeMascotAppearance(raw: unknown): MascotAppearance {
  if (!raw || typeof raw !== "object") {
    return { ...DEFAULT_MASCOT_APPEARANCE };
  }
  const obj = raw as Record<string, unknown>;
  const head = VALID_HEADS.has(obj.head as MascotHeadAccessory)
    ? (obj.head as MascotHeadAccessory)
    : "none";
  const eyes = VALID_EYES.has(obj.eyes as MascotEyeAccessory)
    ? (obj.eyes as MascotEyeAccessory)
    : "none";
  const neck = VALID_NECKS.has(obj.neck as MascotNeckAccessory)
    ? (obj.neck as MascotNeckAccessory)
    : "none";
  const costume = VALID_COSTUMES.has(obj.costume as MascotCostume)
    ? (obj.costume as MascotCostume)
    : "none";

  return { head, eyes, neck, costume };
}

export function parseMascotAppearance(serialized: string | null | undefined): MascotAppearance {
  if (!serialized || !serialized.trim()) {
    return { ...DEFAULT_MASCOT_APPEARANCE };
  }
  try {
    return sanitizeMascotAppearance(JSON.parse(serialized));
  } catch {
    return { ...DEFAULT_MASCOT_APPEARANCE };
  }
}

export function countEquippedItems(appearance: MascotAppearance): number {
  let count = 0;
  if (appearance.head !== "none") count += 1;
  if (appearance.eyes !== "none") count += 1;
  if (appearance.neck !== "none") count += 1;
  if (appearance.costume !== "none") count += 1;
  return count;
}

export function getEquippedLabels(appearance: MascotAppearance): string[] {
  const labels: string[] = [];
  for (const item of MASCOT_CATALOG) {
    if (appearance[item.slot] === item.value) {
      labels.push(item.label);
    }
  }
  return labels;
}

export function buildRandomMascotAppearance(rng: () => number = Math.random): MascotAppearance {
  const heads: MascotHeadAccessory[] = [
    "crown",
    "santa-hat",
    "witch-hat",
    "beanie",
    "party-hat",
    "bow",
    "super-saiyan",
  ];
  const eyes: MascotEyeAccessory[] = ["none", "sunglasses", "glasses"];
  const necks: MascotNeckAccessory[] = ["none", "scarf"];
  const costumes: MascotCostume[] = ["none", "none", "none", "pumpkin"];

  const pick = <T,>(arr: T[]): T => arr[Math.floor(rng() * arr.length) % arr.length];

  return {
    head: pick(heads),
    eyes: pick(eyes),
    neck: pick(necks),
    costume: pick(costumes),
  };
}

export async function loadMascotAppearance(): Promise<MascotAppearance> {
  const raw = await getSetting(MASCOT_APPEARANCE_SETTING_KEY, "");
  return parseMascotAppearance(raw);
}

export async function saveMascotAppearance(appearance: MascotAppearance): Promise<void> {
  const clean = sanitizeMascotAppearance(appearance);
  await setSetting(MASCOT_APPEARANCE_SETTING_KEY, JSON.stringify(clean));
}
