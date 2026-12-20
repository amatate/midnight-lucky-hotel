import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "@/app/App";
import "@/app/styles.css";
import "@/app/help.css";
import "@/app/playtest.css";
import "@/app/art-deco.css";
import "@/app/cabinet-builds.css";
import "@/app/mobile-console.css";
import { registerSW } from "virtual:pwa-register";
import { gameUpdates } from "@/app/update-policy";
import { initialLanguage, setLanguage } from "@/i18n/language";
import "@/app/language.css";
import "@/app/ui-art.css";
import "@/app/build-feedback.css";

import { prepareStorage } from "@/transfer/boot";

const readiness = prepareStorage();
const english = initialLanguage() === "en";
setLanguage(english ? "en" : "zh", false);

const updateSW = registerSW({
  immediate: true,
  onNeedRefresh: () => gameUpdates.offer(() => updateSW()),
  onNeedReload: () => gameUpdates.activationReady()
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {readiness === "locked" ? <main className="chime-boundary" role="alert">
      <h2>{english ? "Transfer interrupted" : "上次搬家未完成"}</h2>
      <p>{english ? "Close other game tabs and free up storage, then reload. Keep your backup. Don’t clear site data." : "进度保护中。请关掉其他游戏标签页，腾出设备空间，再重新载入。保留备份，不要清除网站数据。"}</p>
      <button type="button" onClick={() => location.reload()}>{english ? "Try again" : "重新载入"}</button>
    </main> : <App />}
  </StrictMode>
);
