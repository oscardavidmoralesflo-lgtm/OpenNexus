"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, BadgeCheck, Bot, CheckCircle2, CircleAlert, ClipboardCopy, KeyRound, LoaderCircle, Plug, Plus, Power, RefreshCw, ShieldCheck, Smartphone, Trash2, Webhook } from "lucide-react";
import { Alert, Modal } from "@/components/ui";
import { AccountList } from "@/components/account-list";
import { ConfirmModal } from "@/components/confirm-modal";
import { api, messageFrom } from "@/lib/api";
import { accountName, accountTitle, messagingLimitLabel, qualityLabel, qualityTone, rememberLine, requestedLine, type ChannelSetupProps } from "@/lib/channels";
import { useLanguage, useT, type I18nKey } from "@/lib/i18n";
import type { WhatsAppCloudChannel } from "@/types";

const stateKeys: Record<WhatsAppCloudChannel["status"], { label: I18nKey; copy: I18nKey }> = {
  disconnected: { label: "clients.whatsappCloud.statusDisconnectedLabel", copy: "clients.whatsappCloud.statusDisconnectedCopy" },
  connected: { label: "clients.whatsappCloud.statusConnectedLabel", copy: "clients.whatsappCloud.statusConnectedCopy" },
  error: { label: "clients.whatsappCloud.statusErrorLabel", copy: "clients.whatsappCloud.statusErrorCopy" },
};

function CopyField({ label, value }: { label: string; value: string }) {
  const t = useT();
  const [copied, setCopied] = useState(false);
  async function copy() {
    await navigator.clipboard.writeText(value);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  }
  return <div className="wa-copy-field">
    <label>{label}<input readOnly value={value} onFocus={(event) => event.currentTarget.select()} /></label>
    <button type="button" className="button secondary" onClick={copy}><ClipboardCopy size={15} /> {copied ? t("clients.whatsappCloud.copied") : t("clients.whatsappCloud.copy")}</button>
  </div>;
}

/** A client's WhatsApp API numbers, inside the client's Channels tab. The
 * view opens on the list of them; one is picked from there (or named by
 * `?line=<id>`) and the panels below then configure that one. `?new`, or an
 * empty list, starts another. */
export function WhatsAppCloudSetup({ client, onBack }: ChannelSetupProps) {
  const { t, lang } = useLanguage();
  const id = client.id;
  const [lines, setLines] = useState<WhatsAppCloudChannel[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [agentId, setAgentId] = useState("");
  const [label, setLabel] = useState("");
  const [phoneNumberId, setPhoneNumberId] = useState("");
  const [wabaId, setWabaId] = useState("");
  const [accessToken, setAccessToken] = useState("");
  const [appSecret, setAppSecret] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [refreshNotice, setRefreshNotice] = useState("");
  const [inboundChecking, setInboundChecking] = useState(false);
  const [inboundResult, setInboundResult] = useState<{ connection: string; receivedAt: string | null; error?: string } | null>(null);
  const [removing, setRemoving] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const channel = adding ? null : lines.find((line) => line.id === selectedId) ?? null;

  const upsert = useCallback((saved: WhatsAppCloudChannel) => {
    setLines((items) => items.some((item) => item.id === saved.id) ? items.map((item) => (item.id === saved.id ? saved : item)) : [...items, saved]);
  }, []);

  /** Open one number, or with `null` the list of them. */
  const show = useCallback((line: WhatsAppCloudChannel | null) => {
    setAdding(false);
    setSelectedId(line?.id ?? null);
    setAgentId(line?.agent_id || client.agents.find((agent) => agent.is_active)?.id || client.agents[0]?.id || "");
    setLabel(line?.label || "");
    setPhoneNumberId(line?.phone_number_id || "");
    setWabaId(line?.waba_id || "");
    setAccessToken(""); setAppSecret(""); setError("");
    setInboundResult(null);
    rememberLine(line?.id ?? null);
  }, [client.agents]);
  const startAdding = useCallback(() => { show(null); setAdding(true); }, [show]);

  useEffect(() => {
    api<WhatsAppCloudChannel[]>(`/whatsapp-cloud/clients/${id}/channels`)
      .then((items) => {
        setLines(items);
        const wanted = requestedLine();
        const line = items.find((item) => item.id === wanted.line) ?? null;
        if (wanted.adding || (!line && !items.length)) startAdding(); else show(line);
      })
      .catch((err) => setError(messageFrom(err))).finally(() => setLoading(false));
  }, [id, show, startAdding]);

  async function save(): Promise<WhatsAppCloudChannel | null> {
    if (!agentId) return null;
    const payload: Record<string, string> = { agent_id: agentId, label: label.trim() };
    if (!channel?.coexistence) {
      payload.phone_number_id = phoneNumberId.trim();
      payload.waba_id = wabaId.trim();
      if (accessToken.trim()) payload.access_token = accessToken.trim();
      if (appSecret.trim()) payload.app_secret = appSecret.trim();
    }
    const body = JSON.stringify(payload);
    const saved = channel
      ? await api<WhatsAppCloudChannel>(`/whatsapp-cloud/channels/${channel.id}`, { method: "PUT", body })
      : await api<WhatsAppCloudChannel>(`/whatsapp-cloud/clients/${id}/channels`, { method: "POST", body });
    upsert(saved); setAdding(false); setSelectedId(saved.id); rememberLine(saved.id);
    setAccessToken(""); setAppSecret("");
    return saved;
  }

  async function saveOnly() {
    setBusy(true); setError("");
    try { await save(); } catch (err) { setError(messageFrom(err)); } finally { setBusy(false); }
  }

  async function saveAndConnect() {
    setBusy(true); setError(""); setInboundResult(null);
    try {
      const saved = await save();
      if (saved) upsert(await api<WhatsAppCloudChannel>(`/whatsapp-cloud/channels/${saved.id}/connect`, { method: "POST" }));
    } catch (err) { setError(messageFrom(err)); } finally { setBusy(false); }
  }

  /** Re-read the number as Meta has it now: display name, formatting, quality. */
  async function refreshStatus() {
    if (!channel) return;
    setBusy(true); setError(""); setRefreshNotice("");
    try {
      upsert(await api<WhatsAppCloudChannel>(`/whatsapp-cloud/channels/${channel.id}/refresh`, { method: "POST" }));
      setRefreshNotice(t("clients.whatsappCloud.refreshed"));
    } catch (err) { setError(messageFrom(err)); } finally { setBusy(false); }
  }

  async function checkInbound() {
    if (!channel || !connection || inboundChecking) return;
    setInboundChecking(true);
    try {
      const result = await api<{ received_at: string | null }>(`/whatsapp-cloud/channels/${channel.id}/inbound-status`);
      setInboundResult({ connection, receivedAt: result.received_at });
    } catch (err) {
      setInboundResult({ connection, receivedAt: null, error: messageFrom(err) });
    } finally {
      setInboundChecking(false);
    }
  }

  async function disconnect() {
    if (!channel) return;
    upsert(await api<WhatsAppCloudChannel>(`/whatsapp-cloud/channels/${channel.id}/disconnect`, { method: "POST" }));
  }

  async function remove() {
    if (!channel) return;
    setBusy(true); setError("");
    try {
      await api(`/whatsapp-cloud/channels/${channel.id}`, { method: "DELETE" });
      const rest = lines.filter((line) => line.id !== channel.id);
      setLines(rest); setRemoving(false);
      if (rest.length) show(null); else startAdding();
    } catch (err) { setError(messageFrom(err)); } finally { setBusy(false); }
  }

  if (loading) return <div className="page-loading"><LoaderCircle className="spin" /> {t("clients.whatsappCloud.loading")}</div>;
  const state = stateKeys[channel?.status || "disconnected"];
  const assignedAgent = client.agents.find((agent) => agent.id === agentId);
  const credentialsComplete = Boolean(phoneNumberId.trim() && (accessToken.trim() || channel?.has_access_token) && (appSecret.trim() || channel?.has_app_secret));
  const canConnect = Boolean(assignedAgent && credentialsComplete && !busy);
  const credentialsMatch = !accessToken.trim() && !appSecret.trim() && phoneNumberId.trim() === channel?.phone_number_id;
  const connection = channel?.status === "connected" && channel.is_enabled && credentialsMatch ? `${channel.id}:${channel.last_connected_at}` : null;
  const inbound = connection && inboundResult?.connection === connection ? inboundResult : null;
  const receivedAt = inbound?.receivedAt ? new Intl.DateTimeFormat(lang, { dateStyle: "medium", timeStyle: "short" }).format(new Date(inbound.receivedAt)) : null;
  const nameOf = (line: WhatsAppCloudChannel) => accountName(line, t("clients.whatsappCloud.numberFallback", { n: lines.indexOf(line) + 1 }));
  const listView = !adding && !channel;
  const agentNameOf = (line: WhatsAppCloudChannel) => client.agents.find((agent) => agent.id === line.agent_id)?.name || t("clients.detail.noAgent");
  const rows = lines.map((line) => ({
    id: line.id, title: line.phone_number || line.display_name || nameOf(line), inboxName: nameOf(line),
    agentName: `${t("clients.detail.colAgent")}: ${agentNameOf(line)}`,
    state: line.status === "connected" && line.is_enabled ? "connected" as const : "disconnected" as const,
    stateLabel: t(stateKeys[line.status].label),
  }));
  const connectedCount = rows.filter((row) => row.state === "connected").length;
  return <div className="wa-page">
    {listView || !lines.length
      ? <button type="button" className="back-link" onClick={onBack}><ArrowLeft size={17} /> {t("clients.detail.channelsBack")}</button>
      : <button type="button" className="back-link" onClick={() => show(null)}><ArrowLeft size={17} /> {t("clients.whatsappCloud.title")}</button>}
    <header className="wa-header"><div className="wa-mark"><BadgeCheck size={26} /></div><div><span>{listView ? t("clients.whatsapp.channelOf", { name: client.name }) : `${t("clients.whatsappCloud.title")} · ${client.name}`}</span><h1>{channel ? accountTitle(channel, nameOf(channel)) : adding ? t("clients.whatsappCloud.newNumber") : t("clients.whatsappCloud.title")}</h1><p>{t("clients.whatsappCloud.headerCopy")}</p></div>{channel && <div className={`wa-state ${channel.status}`}>{channel.status === "connected" ? <CheckCircle2 size={17} /> : channel.status === "error" ? <CircleAlert size={17} /> : <RefreshCw size={17} />} {t(state.label)}</div>}</header>
    {error && <Alert>{error}</Alert>}
    {listView && <AccountList rows={rows} summary={lines.length === 1 ? t("clients.detail.channelNumberOne") : t("clients.detail.channelNumbers", { count: lines.length, connected: connectedCount })} addLabel={t("clients.detail.addNumber")} openLabel={t("clients.detail.configure")} onOpen={(lineId) => show(lines.find((line) => line.id === lineId) ?? null)} onAdd={startAdding} />}
    {!listView && <div className="wa-layout"><main>
      <section className="wa-panel"><div className="wa-panel-head"><span><Bot size={19} /></span><div><h2>{t("clients.whatsapp.assignedAgent")}</h2><p>{t("clients.whatsapp.assignedAgentCopy")}</p></div></div><div className="wa-agent-row"><label>{t("clients.whatsapp.agentToRespond")}<select value={agentId} onChange={(event) => setAgentId(event.target.value)} disabled={busy}><option value="">{t("clients.whatsapp.selectAgent")}</option>{client.agents.map((agent) => <option key={agent.id} value={agent.id}>{agent.name}{agent.is_active ? "" : t("clients.whatsapp.inactiveSuffix")}</option>)}</select></label><label>{t("clients.whatsapp.lineName")}<input value={label} maxLength={80} placeholder={t("clients.whatsapp.lineNamePlaceholder")} onChange={(event) => setLabel(event.target.value)} disabled={busy} /></label></div><p className="social-meta">{t("clients.whatsapp.lineNameHint")}</p>
        {!client.agents.length && <Alert type="info"><span>{t("clients.whatsapp.needsAgent")}</span> <Link href={{ pathname: "/agents/new", query: { client: id, from: "whatsapp-cloud" } }} className="button secondary small"><Plus size={14} /> {t("clients.whatsappCloud.setup.createAgent")}</Link></Alert>}
        {assignedAgent && !assignedAgent.is_active && <Alert type="info">{t("clients.whatsappCloud.setup.pausedAgent")}</Alert>}
      </section>
      <section className="wa-panel"><div className="wa-panel-head"><span><KeyRound size={19} /></span><div><h2>{t("clients.whatsappCloud.credentialsTitle")}</h2><p>{t("clients.whatsappCloud.credentialsCopy")} <a href={t("clients.whatsappCloud.guideUrl")} target="_blank" rel="noreferrer">{t("clients.whatsappCloud.guideLink")}</a>.</p></div></div>
        {channel?.coexistence ? <p className="social-meta">{t("clients.whatsappCloud.setup.managedCredentials")}</p> : <div className="wa-cloud-form">
          <label>{t("clients.whatsappCloud.phoneNumberIdLabel")}<input value={phoneNumberId} onChange={(event) => setPhoneNumberId(event.target.value)} disabled={busy} /></label>
          <label>{t("clients.whatsappCloud.wabaIdLabel")}<input value={wabaId} onChange={(event) => setWabaId(event.target.value)} disabled={busy} /></label>
          <label>{t("clients.whatsappCloud.accessTokenLabel")}<input type="password" value={accessToken} onChange={(event) => setAccessToken(event.target.value)} placeholder={channel?.has_access_token ? t("clients.whatsappCloud.secretSavedPlaceholder") : ""} disabled={busy} /></label>
          <label>{t("clients.whatsappCloud.appSecretLabel")}<input type="password" value={appSecret} onChange={(event) => setAppSecret(event.target.value)} placeholder={channel?.has_app_secret ? t("clients.whatsappCloud.secretSavedPlaceholder") : ""} disabled={busy} /></label>
        </div>}
        {channel?.status === "connected" && <div className="wa-connected"><div className="wa-phone"><Smartphone size={24} /><span><small>{t("clients.whatsapp.connectedNumber")}</small><strong>{channel.phone_number || channel.phone_number_id}</strong>{channel.display_name && <em>{channel.display_name}</em>}</span></div><div className="wa-connected-side"><div className="wa-ready"><CheckCircle2 size={18} /> {t("clients.whatsappCloud.setup.numberVerified")}</div><button type="button" className="button ghost small" onClick={refreshStatus} disabled={busy}>{busy ? <LoaderCircle className="spin" size={14} /> : <RefreshCw size={14} />} {busy ? t("clients.whatsappCloud.refreshing") : t("clients.whatsappCloud.refresh")}</button></div></div>}
        {channel?.status === "connected" && (channel.quality_rating || channel.messaging_limit) && <p className="wa-quality"><i className={`channel-state-dot ${qualityTone(channel.quality_rating)}`} aria-hidden="true" /><span>{t("clients.whatsappCloud.qualityLabel")}: <strong>{qualityLabel(channel.quality_rating, t)}</strong></span>{messagingLimitLabel(channel.messaging_limit, t) && <span>· {messagingLimitLabel(channel.messaging_limit, t)}</span>}</p>}
        {channel?.last_error && <Alert>{channel.last_error}</Alert>}
        {refreshNotice && <p className="social-meta" role="status">{refreshNotice}</p>}
        <div className="wa-actions">
          {channel && <div className="wa-actions-side">
            <button className="button quiet" onClick={() => setRemoving(true)} disabled={busy}><Trash2 size={16} /> {t("clients.whatsappCloud.removeNumber")}</button>
            {channel.status === "connected" && <button className="button quiet" onClick={() => setDisconnecting(true)} disabled={busy}><Power size={16} /> {t("clients.whatsappCloud.disconnect")}</button>}
          </div>}
          <button className="button secondary" onClick={saveOnly} disabled={!agentId || busy}>{t("clients.whatsappCloud.save")}</button>
          <button className="button primary" onClick={saveAndConnect} disabled={!canConnect}>{busy ? <LoaderCircle className="spin" size={17} /> : <Plug size={17} />} {t("clients.whatsappCloud.connectVerify")}</button>
        </div>
      </section>
      {channel && <section className="wa-panel"><div className="wa-panel-head"><span><Webhook size={19} /></span><div><h2>{t("clients.whatsappCloud.webhookTitle")}</h2><p>{t("clients.whatsappCloud.webhookCopy")}</p></div></div>
        <CopyField label={t("clients.whatsappCloud.webhookUrlLabel")} value={channel.webhook_url} />
        <CopyField label={t("clients.whatsappCloud.verifyTokenLabel")} value={channel.webhook_verify_token} />
        <ol className="wa-webhook-steps"><li>{t("clients.whatsappCloud.webhookStep1")}</li><li>{t("clients.whatsappCloud.webhookStep2")}</li><li>{t("clients.whatsappCloud.webhookStep3")}</li></ol>
      </section>}
    </main><aside className="wa-side">
      <ShieldCheck size={22} />
      <h3>{t("clients.whatsappCloud.setup.title")}</h3>
      <ol className="wa-setup-checklist">
        <li data-complete={Boolean(assignedAgent?.is_active)}>
          <strong>{t("clients.whatsappCloud.setup.agent")}</strong>
          <p>{assignedAgent?.is_active ? t("clients.whatsappCloud.setup.agentReady", { name: assignedAgent.name }) : t("clients.whatsappCloud.setup.agentPending")}</p>
        </li>
        <li data-complete={Boolean(connection)}>
          <strong>{t("clients.whatsappCloud.setup.credentials")}</strong>
          <p>{connection ? t("clients.whatsappCloud.setup.credentialsReady") : t(credentialsComplete ? "clients.whatsappCloud.setup.verify" : "clients.whatsappCloud.setup.credentialsPending")}</p>
        </li>
        <li data-complete={Boolean(receivedAt)}>
          <strong>{t("clients.whatsappCloud.setup.inbound")}</strong>
          <p>{t(connection ? "clients.whatsappCloud.setup.inboundPrompt" : "clients.whatsappCloud.setup.inboundLocked")}</p>
          {connection && <button type="button" className="button secondary small" onClick={checkInbound} disabled={busy || inboundChecking}>
            {inboundChecking ? <LoaderCircle className="spin" size={14} /> : <RefreshCw size={14} />}
            {t(inboundChecking ? "clients.whatsappCloud.setup.checking" : "clients.whatsappCloud.setup.check")}
          </button>}
          {inbound && <p className={receivedAt ? "wa-inbound-success" : ""} role="status">
            {inbound.error || (receivedAt ? t("clients.whatsappCloud.setup.inboundReady", { when: receivedAt }) : t("clients.whatsappCloud.setup.inboundPending"))}
          </p>}
        </li>
      </ol>
      <hr /><h3>{t("clients.whatsapp.humanControlTitle")}</h3><p>{t("clients.whatsapp.humanControlCopy")}</p>
    </aside></div>}
    {disconnecting && channel && <ConfirmModal title={t("clients.whatsappCloud.disconnect")} message={t("clients.whatsappCloud.confirmDisconnect")} confirmLabel={t("clients.whatsappCloud.disconnect")} cancelLabel={t("common.cancel")} confirmIcon={<Power size={15} />} onConfirm={disconnect} onClose={() => setDisconnecting(false)} />}
    <Modal open={removing && Boolean(channel)} title={t("clients.whatsappCloud.removeNumberTitle", { name: channel ? nameOf(channel) : "" })} onClose={() => setRemoving(false)}>
      <div className="modal-form">
        <p className="modal-copy">{t("clients.whatsappCloud.removeNumberCopy")}</p>
        <div className="modal-actions"><button type="button" className="button" onClick={() => setRemoving(false)}>{t("common.cancel")}</button><button type="button" className="button danger" disabled={busy} onClick={remove}>{busy ? <LoaderCircle className="spin" size={16} /> : <><Trash2 size={15} /> {t("clients.whatsappCloud.removeNumber")}</>}</button></div>
      </div>
    </Modal>
  </div>;
}
