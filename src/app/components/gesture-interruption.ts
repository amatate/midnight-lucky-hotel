// A tab switch, suspended page or phone interruption may not send pointercancel.
// Clear only uncommitted input; this never changes a settled spin or a reveal.
export function onGestureInterruption(cancel: () => void) {
  const visibility = () => { if (document.hidden) cancel(); };
  window.addEventListener("blur", cancel);
  window.addEventListener("pagehide", cancel);
  document.addEventListener("visibilitychange", visibility);
  return () => {
    window.removeEventListener("blur", cancel);
    window.removeEventListener("pagehide", cancel);
    document.removeEventListener("visibilitychange", visibility);
  };
}
