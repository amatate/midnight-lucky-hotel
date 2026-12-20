import type { PartId, RunState, ServiceId } from "@/core/types";

/** New-run loadouts, never retroactively granted to a migrated machine. */
export const ROUTE_KITS: Readonly<Record<ServiceId, { part: PartId; tips: number; omen: number; cracks: number; summary: string }>> = {
  kitchen: { part: "harvest-vat", tips: 0, omen: 0, cracks: 0, summary: "附送陈酿果桶：水果中奖存酿，第三次开桶。先补水果命中，再安排点餐。" },
  chapel: { part: "omen-collector", tips: 2, omen: 2, cracks: 0, summary: "附送恶兆收集器、2 恶兆和 2 小费；每轮 3 颗樱桃换成幸运7。付费转没中7就蓄力，攒到3层后中7，加钱再送一转。" },
  security: { part: "scrap-magnet", tips: 0, omen: 0, cracks: 3, summary: "附送废料磁铁，每轮加入1个永久裂纹。两处散落裂纹也能回收换钱；移除后补位，再查新中奖线。先预览再踹。" },
  repair: { part: "midnight-bell", tips: 0, omen: 0, cracks: 0, summary: "附送午夜钟声，每轮2颗樱桃换成铃铛。锁住好轮追铃铛线：铃铛变百搭、再查新中奖线，百搭永久留下。" }
};

export function applyRouteKit(state: RunState, service: ServiceId): RunState {
  if (!state.routeKits) return state;
  const kit = ROUTE_KITS[service];
  if (state.partSlots.some((part) => part !== null) || state.acquiredUpgrades.length > 0) return state;
  const reels = state.reels.map((strip) => {
    let replaced = 0;
    const converted = strip.map((symbol) => {
      if (service === "chapel" && symbol === "cherry" && replaced++ < 3) return "seven";
      if (service === "repair" && symbol === "cherry" && replaced++ < 2) return "bell";
      return symbol;
    });
    return kit.cracks > 0 ? [...converted, "crack"] : converted;
  }) as unknown as RunState["reels"];
  return { ...state, partSlots: [{ id: kit.part, level: 1 }, null, null, null, null],
    acquiredUpgrades: [kit.part], tips: state.tips + kit.tips, omen: state.omen + kit.omen,
    reels };
}
