"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Bell, Check, CheckCheck } from "lucide-react";
import { Modal } from "@/components/ui";
import { useT } from "@/lib/i18n";

const updates = [
  { id: "whatsapp", href: "/clients" },
  { id: "telegram", href: "/clients" },
  { id: "webchat", href: "/clients" },
] as const;

function readStoredUpdates(key: string): string[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(stored) ? stored.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}

export function ProductUpdates({ audienceKey, onNavigate }: { audienceKey: string; onNavigate: () => void }) {
  const t = useT();
  const storageKey = `opennexus.updates.read.${audienceKey}`;
  const [read, setRead] = useState<string[] | null>(null);
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);

  useEffect(() => {
    setRead(readStoredUpdates(storageKey));
    const sync = (event: StorageEvent) => {
      if (event.key === storageKey || event.key === null) setRead(readStoredUpdates(storageKey));
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [storageKey]);

  useEffect(() => { if (open) list.current?.focus(); }, [open]);

  const unread = read === null ? 0 : updates.filter(({ id }) => !read.includes(id)).length;
  const label = unread ? t("updates.unreadButton", { count: unread }) : t("updates.button");

  function markRead(ids: readonly string[]) {
    const next = [...new Set([...(read ?? []), ...readStoredUpdates(storageKey), ...ids])];
    setRead(next);
    try { localStorage.setItem(storageKey, JSON.stringify(next)); } catch {}
  }

  function close() {
    setOpen(false);
    trigger.current?.focus();
  }

  return <>
    <button ref={trigger} type="button" className="product-updates-trigger" onClick={() => setOpen(true)} aria-label={label} title={label} aria-haspopup="dialog">
      <Bell size={17} aria-hidden="true" />
      <span className="product-updates-label">{t("updates.button")}</span>
      {unread > 0 && <span className="product-updates-count" aria-hidden="true">{unread}</span>}
    </button>
    <Modal open={open} title={t("updates.heading")} description={t("updates.more")} onClose={close}>
      <div className="product-updates-content">
        <ul ref={list} tabIndex={-1} className="product-updates-list">
          {updates.map(({ id, href }) => {
            const isUnread = read !== null && !read.includes(id);
            return <li className="product-update" key={id}>
              <div className="product-update-head">
                <h3>{t(`updates.${id}.title`)}</h3>
                {isUnread && <span className="product-update-unread">{t("updates.unread")}</span>}
              </div>
              <p>{t(`updates.${id}.body`)}</p>
              <div className="product-update-actions">
                <Link href={href} className="button secondary small" onClick={() => { markRead([id]); setOpen(false); onNavigate(); }}>
                  {t(`updates.${id}.action`)} <ArrowRight size={14} aria-hidden="true" />
                </Link>
                {isUnread && <button type="button" className="button quiet small" onClick={() => { list.current?.focus(); markRead([id]); }}>
                  <Check size={14} aria-hidden="true" /> {t("updates.markRead")}
                </button>}
              </div>
            </li>;
          })}
        </ul>
        {unread > 0 && <button type="button" className="button quiet small product-updates-mark-all" onClick={() => { list.current?.focus(); markRead(updates.map(({ id }) => id)); }}>
          <CheckCheck size={16} aria-hidden="true" /> {t("updates.markAll")}
        </button>}
      </div>
    </Modal>
  </>;
}
