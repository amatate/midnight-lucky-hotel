import { RULES_VERSION } from "@/persistence/archives";
import { getLanguage } from "@/i18n/language";

export const BUILD_VERSION = typeof __BUILD_VERSION__ === "string" ? __BUILD_VERSION__ : "local";
// An absent Chime context denotes the Original mode. Unreadable, unopened or
// still-loading Chime saves must never borrow an unrelated Original seed.
export type ChimeFeedback = "checking" | "empty" | "failed" | {
  readonly room: string; readonly seed: number; readonly rules: number;
};

export function feedbackText(seed: number | null, story?: ChimeFeedback): string {
  const english = getLanguage() === "en";
  const t = (zh: string, en: string) => english ? en : zh;
  const lines = [t("游戏版本：", "Game version: ") + BUILD_VERSION];
  if (story === undefined) {
    lines.push(t("模式：原版入住", "Mode: Original stay"),
      t("规则版本：", "Rules version: ") + RULES_VERSION,
      t("种子：", "Seed: ") + (seed ?? t("尚未开局", "No run yet")));
  } else {
    lines.push(t("模式：第十三声", "Mode: The Thirteenth Chime"));
    if (typeof story === "object") {
      lines.push(t("房间：", "Room: ") + story.room,
        t("规则版本：", "Rules version: ") + "c" + story.rules,
        t("种子：", "Seed: ") + story.seed);
    } else {
      lines.push(story === "empty" ? t("尚无故事存档", "No saved story yet")
        : story === "failed" ? t("故事存档读取失败", "Unreadable story save")
        : t("正在核对故事存档", "Checking story save"));
    }
  }
  lines.push("", t("发生了什么？", "What happened?"), "", t("我原本预期：", "Expected result:"), "",
    t("复现步骤：", "Steps to reproduce:"), "", t("浏览器 / 手机型号：", "Browser / phone model:"), "",
    t("（如需附日志，请先检查内容，再手动添加。GitHub Issue 是公开的。）",
      "(Inspect exported logs before attaching them manually. Issues are public.)"));
  return lines.join("\n");
}
export function feedbackIssueUrl(seed: number | null, story?: ChimeFeedback): string {
  const url = new URL("https://github.com/amatate/midnight-lucky-hotel/issues/new");
  url.searchParams.set("title", getLanguage() === "en" ? "[Playtest feedback] " : "[试玩反馈] ");
  url.searchParams.set("body", feedbackText(seed, story));
  return url.href;
}
