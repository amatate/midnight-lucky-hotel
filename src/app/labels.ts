import type { SymbolId } from "@/core/types";

export const SYMBOL_LABELS: Readonly<Record<SymbolId, string>> = {
  cherry: "樱桃",
  lemon: "柠檬",
  bell: "铃铛",
  seven: "幸运7",
  wild: "百搭",
  blank: "空白",
  food: "食物",
  crack: "裂纹"
};

const ENGLISH_SYMBOLS: Readonly<Record<SymbolId, string>> = {
  cherry: "Cherry", lemon: "Lemon", bell: "Bell", seven: "Seven", wild: "Wild",
  blank: "Blank", food: "Food", crack: "Crack"
};

export const symbolLabels = (english: boolean) => english ? ENGLISH_SYMBOLS : SYMBOL_LABELS;
