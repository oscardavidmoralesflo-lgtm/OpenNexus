"use client";

import Link from "next/link";
import { Activity, ArrowRight, BellRing, CircleAlert, RefreshCw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Alert, Modal } from "@/components/ui";
import { api } from "@/lib/api";
import { useLanguage, useT } from "@/lib/i18n";

type LineHealth = {
  id: string;
  client_id: string;
  client_name: string;
  kind: "whatsapp" | "whatsapp-cloud";
  label: string | null;
  phone_number: string | null;
  status: string;
  disconnected_at: string | null;
  last_inbound_at: string | null;
  last_delivery_at: string | null;
  last_failure_at: string | null;
  failed_receipts: number;
};

const knownStatuses = ["connected", "disconnected", "reconnecting", "connecting", "qr", "error"] as const;
type KnownStatus = (typeof knownStatuses)[number];

function useMonitor(clientId?: string) {
  const [lines, setLines] = useState<LineHealth[] | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const path = clientId ? `/whatsapp-monitor?client_id=${encodeURIComponent(clientId)}` : "/whatsapp-monitor";

  useEffect(() => {
    const controller = new AbortController();
    let pending = false;
    async function load() {
      if (pending || controller.signal.aborted) return;
      pending = true;
      try {
        const next = await api<LineHealth[]>(path, { signal: controller.signal, cache: "no-store" });
        if (!controller.signal.aborted) {
          setLines(next);
          setUnavailable(false);
        }
      } catch {
        if (!controller.signal.aborted) setUnavailable(true);
      } finally {
        pending = false;
      }
    }
    function refreshWhenVisible() {
      if (document.visibilityState === "visible") void load();
    }
    void load();
    const timer = window.setInterval(refreshWhenVisible, 30_000);
    document.addEventListener("visibilitychange", refreshWhenVisible);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, [path, attempt]);

  return { lines, unavailable, refresh: () => setAttempt(value => value + 1) };
}

function LineAlerts({ line }: { line: LineHealth }) {
  const { t, lang } = useLanguage();
  const date = new Intl.DateTimeFormat(lang, { dateStyle: "short", timeStyle: "short" });
  if (!line.disconnected_at && !line.last_failure_at) return null;
  return <ul className="whatsapp-health-issues">
    {line.disconnected_at && <li><CircleAlert size={15} aria-hidden="true" />
      {t("whatsappMonitor.lost", { time: date.format(new Date(line.disconnected_at)) })}
    </li>}
    {line.last_failure_at && <li><CircleAlert size={15} aria-hidden="true" />
      {line.kind === "whatsapp-cloud"
        ? t("whatsappMonitor.receiptFailed", { count: line.failed_receipts, time: date.format(new Date(line.last_failure_at)) })
        : t("whatsappMonitor.sendFailed", { time: date.format(new Date(line.last_failure_at)) })}
    </li>}
  </ul>;
}

function LineName({ line }: { line: LineHealth }) {
  const t = useT();
  const provider = t(line.kind === "whatsapp" ? "whatsappMonitor.qr" : "whatsappMonitor.cloud");
  return <div className="whatsapp-health-name">
    <strong>{line.label || line.phone_number || provider}</strong>
    {(line.label || line.phone_number) && <small>{[provider, line.label && line.phone_number].filter(Boolean).join(" · ")}</small>}
  </div>;
}

export function ClientWhatsAppMonitor({ clientId }: { clientId: string }) {
  const { t, lang } = useLanguage();
  const { lines, unavailable, refresh } = useMonitor(clientId);
  const format = new Intl.DateTimeFormat(lang, { dateStyle: "short", timeStyle: "short" });
  function renderTime(value: string | null) {
    return value ? <time dateTime={value}>{format.format(new Date(value))}</time> : t("whatsappMonitor.notRecorded");
  }

  return <section className="wa-panel whatsapp-health" id="whatsapp-monitor" aria-labelledby="whatsapp-monitor-title">
    <header className="wa-panel-head whatsapp-health-header">
      <span><Activity size={19} aria-hidden="true" /></span>
      <h2 id="whatsapp-monitor-title">{t("whatsappMonitor.title")}</h2>
      <button type="button" className="button secondary small" onClick={refresh}>
        <RefreshCw size={14} aria-hidden="true" /> {t("whatsappMonitor.refresh")}
      </button>
    </header>
    {unavailable && <Alert>{t("whatsappMonitor.unavailable")}</Alert>}
    {!unavailable && !lines && <p className="whatsapp-health-note" role="status">{t("whatsappMonitor.loading")}</p>}
    {!unavailable && lines?.length === 0 && <p className="whatsapp-health-note">{t("whatsappMonitor.empty")}</p>}
    {lines?.map(line => {
      const status = knownStatuses.includes(line.status as KnownStatus) ? line.status as KnownStatus : "unknown";
      return <article className="whatsapp-health-line" key={line.id}>
        <div className="whatsapp-health-line-head">
          <LineName line={line} />
          <span className="whatsapp-health-status" data-status={status}>{t(`whatsappMonitor.status.${status}`)}</span>
        </div>
        <LineAlerts line={line} />
        <dl className="whatsapp-health-metrics">
          <div><dt>{t("whatsappMonitor.lastInbound")}</dt><dd>{renderTime(line.last_inbound_at)}</dd></div>
          <div><dt>{t("whatsappMonitor.lastDelivery")}</dt><dd>{renderTime(line.last_delivery_at)}</dd></div>
        </dl>
        <Link className="button quiet small" href={`/clients/${clientId}/channels/${line.kind}?line=${line.id}`}>
          {t("whatsappMonitor.configure")} <ArrowRight size={14} aria-hidden="true" />
        </Link>
      </article>;
    })}
  </section>;
}

export function WhatsAppAlertCenter({ onNavigate }: { onNavigate: () => void }) {
  const t = useT();
  const { lines, unavailable, refresh } = useMonitor();
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const count = lines?.length ?? 0;
  const label = count ? t("whatsappMonitor.alertCount", { count }) : t("whatsappMonitor.alerts");
  function close() {
    setOpen(false);
    trigger.current?.focus();
  }

  return <>
    <button ref={trigger} className="product-updates-trigger whatsapp-health-trigger" type="button" aria-label={label}
      title={label} aria-haspopup="dialog" onClick={() => { refresh(); setOpen(true); }}>
      <BellRing size={17} aria-hidden="true" />
      <span className="product-updates-label">{t("whatsappMonitor.alerts")}</span>
      {count > 0 && <span className="product-updates-count" aria-hidden="true">{count}</span>}
    </button>
    <span className="whatsapp-health-announcement" role="status">{count > 0 && label}</span>
    <Modal title={t("whatsappMonitor.alerts")} open={open} onClose={close}>
      <div className="product-updates-content">
        {unavailable && <Alert>{t("whatsappMonitor.unavailable")}</Alert>}
        {!unavailable && !lines && <p className="whatsapp-health-note" role="status">{t("whatsappMonitor.loading")}</p>}
        {!unavailable && lines?.length === 0 && <p className="whatsapp-health-note">{t("whatsappMonitor.noAlerts")}</p>}
        {lines && lines.length > 0 && <ul className="product-updates-list">
          {lines.map(line => <li className="product-update" key={line.id}>
            <h3>{line.client_name}</h3>
            <LineName line={line} />
            <LineAlerts line={line} />
            <Link className="button secondary small" href={`/clients/${line.client_id}/channels#whatsapp-monitor`}
              onClick={() => { close(); onNavigate(); }}>
              {t("whatsappMonitor.viewClient")} <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </li>)}
        </ul>}
      </div>
    </Modal>
  </>;
}
