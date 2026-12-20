/** @jsxImportSource react */
import { Component, createContext, Suspense, useContext, type ReactNode } from "react";
import "./boundary.css";

interface Props {
  english: boolean;
  onBack: () => void;
  children: ReactNode;
}

const InsideStay = createContext(false);

function Notice({english,onBack,failed}: Omit<Props,"children"> & {failed:boolean}) {
  const nested=useContext(InsideStay);
  const t=(zh:string,en:string)=>english?en:zh;
  const offline=typeof navigator!=="undefined" && navigator.onLine===false;
  return <section className="chime-boundary" lang={english?"en":"zh-CN"}>
    <small>MIDNIGHT · 1313</small>
    <div role={failed?"alert":"status"}>
      <h2>{failed?t("这一页没能打开","This page couldn’t open"):t("正在接通…","Connecting…")}</h2>
      {failed&&<>
        <p>{offline?t("设备已离线。请联网后再试。","You’re offline. Reconnect before trying again."):
          t("请检查网络。如果游戏刚更新，可能需要重新载入。","Check your connection. A recent game update may require a reload.")}</p>
        <p>{t("返回后先检查存档。未保存的进度可能丢失，请勿直接刷新。","Check your save after going back. Reloading could lose unsaved progress.")}</p>
      </>}
    </div>
    <button type="button" onClick={onBack}>{nested?t("返回上一级","Go back"):t("返回前台","Back to reception")}</button>
  </section>;
}

// This (including its CSS) belongs to the shell, not to the chunk it protects.
// A nested failure must leave the cabinet session in its parent mounted.
export class ChimeBoundary extends Component<Props,{failed:boolean}> {
  state={failed:false};
  static getDerivedStateFromError() { return {failed:true}; }
  render() {
    const {english,onBack,children}=this.props;
    const notice=<Notice english={english} onBack={onBack} failed={this.state.failed}/>;
    if(this.state.failed)return notice;
    return <Suspense fallback={notice}>
      <InsideStay.Provider value={true}>{children}</InsideStay.Provider>
    </Suspense>;
  }
}
