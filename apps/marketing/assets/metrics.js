// Counts are anonymous and storage is optional. Never record chat text or outbound URLs.
(() => {
  if (!window.crypto?.randomUUID) return;
  const key = "nexuschat.landing.visitor";
  let visitor = crypto.randomUUID();
  try {
    const stored = localStorage.getItem(key);
    if (/^[a-f\d]{8}-[a-f\d]{4}-4[a-f\d]{3}-[89ab][a-f\d]{3}-[a-f\d]{12}$/i.test(stored)) visitor = stored;
    else localStorage.setItem(key, visitor);
  } catch { /* Use a page-scoped visitor when storage is unavailable. */ }

  function record(kind) {
    const body = JSON.stringify({event_id: crypto.randomUUID(), visitor_id: visitor, kind});
    const url = "/api/landing/events";
    if (navigator.sendBeacon?.(url, new Blob([body], {type: "application/json"}))) return;
    fetch(url, {method:"POST", headers:{"Content-Type":"application/json"}, body, keepalive:true}).catch(() => {});
  }
  record("visit");
  function trackContact(event) {
    const anchor = event.target.closest?.("a[href]");
    if (!anchor) return;
    const url = new URL(anchor.href);
    if ((url.hostname === "wa.me" && url.pathname === "/573133247071") ||
        (url.hostname === "web.whatsapp.com" && url.searchParams.get("phone") === "573133247071")) record("whatsapp");
  }
  document.addEventListener("click", trackContact, true);
  document.addEventListener("auxclick", event => { if (event.button === 1) trackContact(event); }, true);
  const tried = new Set();
  const sectors = {tienda:"demo_store", servicio:"demo_service", agenda:"demo_booking"};
  window.addEventListener("message", event => {
    if (event.origin !== location.origin || event.data?.type !== "nexuschat-demo-message-accepted") return;
    const frame = [...document.querySelectorAll("#live-chats iframe[data-widget]")].find(f => f.contentWindow === event.source);
    const kind = frame && sectors[frame.dataset.widget];
    if (!kind || tried.has(kind)) return;
    tried.add(kind);
    record(kind);
  });
})();

