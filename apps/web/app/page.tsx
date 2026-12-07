"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Bot, Building2, CircleDollarSign, Cpu, MessagesSquare, MessageSquareText, Radio, Sparkles, Timer, UserRound, X } from "lucide-react";
import { api } from "@/lib/api";
import { useLanguage } from "@/lib/i18n";
import { businessLabel, useIndustries } from "@/lib/industries";
import { PageHead, StatusBadge } from "@/components/ui";
import { ListRowsSkeleton, PanelSkeleton, Skeleton } from "@/components/skeleton";
import type { Agent, AgentSummary, Conversation, Provider } from "@/types";

type Dashboard = { clients: number; active_clients: number; agents: number; active_agents: number; conversations: number; channels: number; connected_channels: number; recent_agents: AgentSummary[] };
type DailyPoint = { date: string; count: number };
type TopAgent = { id: string; name: string; conversations: number };
type ModelUsage = { model: string; input_tokens: number; output_tokens: number };
type DemoRow = { sector: "store" | "service" | "booking"; tried: number; followed: number; attributed: number };
type Metrics = { landing: { demos: DemoRow[]; visitors: number; views: number; store: number; service: number; booking: number; clicks: number; clickers: number }; conversations: number; ai_resolved: number; ai_resolved_pct: number; first_reply_median_s: number | null; ai_replies: number; ai_cost_usd: number; messages: number; human_conversations: number; by_channel: Record<string, number>; daily_conversations: DailyPoint[]; top_agents: TopAgent[]; tokens_in: number; tokens_out: number; usage_by_model: ModelUsage[] };

// "7 s", "3 min", "1.5 h": the first reply time at a glance.
function formatDuration(seconds: number | null | undefined) {
  if (seconds == null) return "—";
  if (seconds < 60) return `${Math.round(seconds)} s`;
  if (seconds < 3600) return `${Math.round(seconds / 60)} min`;
  return `${(seconds / 3600).toFixed(1).replace(/\.0$/, "")} h`;
}

const STEPS_HIDDEN_KEY = "opennexus.home.nextStepsHidden";

export default function HomePage() {
  const { t, lang } = useLanguage();
  const catalog = useIndustries();
  const [data, setData] = useState<Dashboard | null>(null);
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [range, setRange] = useState(14);
  const [modelConnected, setModelConnected] = useState(false);
  const [loadedCore, setLoadedCore] = useState(false);
  const [loadedMetrics, setLoadedMetrics] = useState(false);
  // The first-steps card can be hidden for good; the choice lives in this
  // browser. Unknown until read, so the card never flashes before hiding.
  const [stepsHidden, setStepsHidden] = useState<boolean | null>(null);
  useEffect(() => {
    try { setStepsHidden(window.localStorage.getItem(STEPS_HIDDEN_KEY) === "1"); } catch { setStepsHidden(false); }
  }, []);
  function hideSteps() {
    setStepsHidden(true);
    try { window.localStorage.setItem(STEPS_HIDDEN_KEY, "1"); } catch { /* hidden for this visit only */ }
  }
  useEffect(() => { Promise.all([api<Dashboard>("/dashboard"), api<Agent[]>("/agents"), api<Conversation[]>("/conversations"), api<Provider[]>("/providers")]).then(([d, a, x, p]) => { setData(d); setAgents(a); setConversations(x); setModelConnected(p.some((item) => item.configured)); }).catch(() => {}).finally(() => setLoadedCore(true)); }, []);
  useEffect(() => {
    let current = true;
    setLoadedMetrics(false);
    setMetrics(null);
    api<Metrics>(`/dashboard/metrics?days=${range}`).then(result => {
      if (current) setMetrics(result);
    }).catch(() => {}).finally(() => { if (current) setLoadedMetrics(true); });
    return () => { current = false; };
  }, [range]);

  const demos = [...(metrics?.landing?.demos ?? [])].sort((a, b) => b.attributed - a.attributed);
  const leaders = demos.filter(demo => demo.attributed > 0 && demo.attributed === demos[0].attributed);
  const percent = new Intl.NumberFormat(lang, { style: "percent", maximumFractionDigits: 1 });
  function share(count: number, total: number) {
    return total ? percent.format(count / total) : "—";
  }

  const maxDaily = Math.max(1, ...(metrics?.daily_conversations.map((p) => p.count) ?? [0]));
  const trend = metrics?.daily_conversations ?? [];
  const usage = metrics?.usage_by_model ?? [];
  const maxUsage = Math.max(1, ...usage.map((u) => u.input_tokens + u.output_tokens));

  return (
    <div className="page">
      <PageHead eyebrow={t("home.head.eyebrow")} title={t("home.head.title")} description={t("home.head.description")} action={<label className="range-select"><select value={range} onChange={(e) => setRange(Number(e.target.value))}>{[7, 14, 30, 90].map((n) => <option key={n} value={n}>{t("home.range.days", { count: n })}</option>)}</select></label>} />
      {stepsHidden === false && <section className="panel next-steps home-next-steps">
        <div className="panel-head"><div><h3>{t("home.nextSteps.title")}</h3><p>{t("home.nextSteps.subtitle")}</p></div><button type="button" className="icon-button steps-dismiss" onClick={hideSteps} title={t("home.nextSteps.dismiss")} aria-label={t("home.nextSteps.dismiss")}><X size={16} /></button></div>
        <ol><li className={loadedCore && data?.clients ? "done" : ""}>{loadedCore ? <span>{data?.clients ? "✓" : "1"}</span> : <span><Skeleton style={{ width: 18, height: 18, borderRadius: 999 }} /></span>}<div><strong>{t("home.nextSteps.step1Title")}</strong><small>{t("home.nextSteps.step1Desc")}</small></div></li><li className={loadedCore && data?.agents ? "done" : ""}>{loadedCore ? <span>{data?.agents ? "✓" : "2"}</span> : <span><Skeleton style={{ width: 18, height: 18, borderRadius: 999 }} /></span>}<div><strong>{t("home.nextSteps.step2Title")}</strong><small>{t("home.nextSteps.step2Desc")}</small></div></li><li className={loadedCore && modelConnected ? "done" : ""}>{loadedCore ? <span>{modelConnected ? "✓" : "3"}</span> : <span><Skeleton style={{ width: 18, height: 18, borderRadius: 999 }} /></span>}<div><strong>{t("home.nextSteps.step3Title")}</strong><small>{t("home.nextSteps.step3Desc")}</small></div></li></ol>
      </section>}
      <section className="panel" aria-labelledby="landing-stats">
        <div className="panel-head"><div><h3 id="landing-stats">{t("home.landing.title")}</h3><p>{t("home.landing.help")}</p></div></div>
        {!loadedMetrics ? <ListRowsSkeleton rows={2} /> : !metrics?.landing ? <p role="status">{t("home.landing.error")}</p> :
          <><div className="landing-stats">
            {(["visitors", "views", "clickers", "clicks"] as const).map(key =>
              <div key={key}><small>{t(`home.landing.${key}`)}</small><strong>{metrics.landing[key].toLocaleString(lang)}</strong></div>)}
          </div>
          <div className="demo-funnel">
            <h4>{t("home.landing.comparison")}</h4>
            <p>{leaders.length ? t(leaders.length === 1 ? "home.landing.leader" : "home.landing.tie", {
              names: leaders.map(d => t(`home.landing.sector.${d.sector}`)).join(" · "),
              count: leaders[0].attributed,
            }) : t("home.landing.noLeader")}</p>
            <div className="funnel-scroll" role="region" aria-label={t("home.landing.comparison")} tabIndex={0}>
              <table><thead><tr>{(["sectorTitle","participation","after","credit"] as const).map(key =>
                <th key={key} scope="col">{t(`home.landing.${key}`)}</th>)}</tr></thead>
                <tbody>{demos.map(d => <tr key={d.sector}>
                  <th scope="row">{t(`home.landing.sector.${d.sector}`)}</th>
                  <td>{d.tried.toLocaleString(lang)} <small>({share(d.tried, metrics.landing.visitors)})</small></td>
                  <td>{d.followed.toLocaleString(lang)} <small>({share(d.followed, d.tried)})</small></td>
                  <td><strong>{d.attributed.toLocaleString(lang)}</strong></td>
                </tr>)}</tbody>
              </table>
            </div>
            <p>{t("home.landing.method")}</p>
          </div></>}
      </section>
      <section className="metrics-grid value-grid">
        <article className="metric-card"><span className="metric-icon green"><Sparkles size={20} /></span><div><small>{t("home.value.aiResolved")}</small><strong>{loadedMetrics ? `${metrics?.ai_resolved_pct ?? 0}%` : <Skeleton className="sk-line" style={{ width: 52, height: 28 }} />}</strong><p>{t("home.value.aiResolvedCaption", { solved: metrics?.ai_resolved ?? 0, total: metrics?.conversations ?? 0 })}</p></div></article>
        <article className="metric-card"><span className="metric-icon blue"><Timer size={20} /></span><div><small>{t("home.value.firstReply")}</small><strong>{loadedMetrics ? formatDuration(metrics?.first_reply_median_s) : <Skeleton className="sk-line" style={{ width: 52, height: 28 }} />}</strong><p>{t("home.value.firstReplyCaption")}</p></div></article>
        <article className="metric-card"><span className="metric-icon violet"><Bot size={20} /></span><div><small>{t("home.value.aiReplies")}</small><strong>{loadedMetrics ? (metrics?.ai_replies ?? 0).toLocaleString(lang) : <Skeleton className="sk-line" style={{ width: 52, height: 28 }} />}</strong><p>{t("home.value.aiRepliesCaption")}</p></div></article>
        <article className="metric-card"><span className="metric-icon amber"><CircleDollarSign size={20} /></span><div><small>{t("home.value.aiCost")}</small><strong>{loadedMetrics ? `$${(metrics?.ai_cost_usd ?? 0).toFixed(2)}` : <Skeleton className="sk-line" style={{ width: 52, height: 28 }} />}</strong><p>{t("home.value.aiCostCaption")}</p></div></article>
      </section>
      <section className="metrics-grid">
        <article className="metric-card"><span className="metric-icon blue"><Building2 size={20} /></span><div><small>{t("home.metrics.clients")}</small><strong>{loadedCore ? data?.clients ?? "—" : <Skeleton className="sk-line" style={{ width: 52, height: 28 }} />}</strong><p>{t("home.metrics.clientsActive", { count: data?.active_clients ?? 0 })}</p></div></article>
        <article className="metric-card"><span className="metric-icon violet"><Bot size={20} /></span><div><small>{t("home.metrics.agents")}</small><strong>{loadedCore ? agents.length || data?.agents || "—" : <Skeleton className="sk-line" style={{ width: 52, height: 28 }} />}</strong><p>{t("home.metrics.agentsActive", { count: agents.filter((item) => item.is_active).length })}</p></div></article>
        <article className="metric-card"><span className="metric-icon green"><MessageSquareText size={20} /></span><div><small>{t("home.metrics.conversations")}</small><strong>{loadedCore ? conversations.length : <Skeleton className="sk-line" style={{ width: 52, height: 28 }} />}</strong><p>{t("home.metrics.conversationsCaption")}</p></div></article>
        <article className="metric-card"><span className="metric-icon amber"><Radio size={20} /></span><div><small>{t("home.metrics.channels")}</small><strong>{loadedCore ? data?.channels ?? "—" : <Skeleton className="sk-line" style={{ width: 52, height: 28 }} />}</strong><p>{t("home.metrics.channelsConnected", { count: data?.connected_channels ?? 0 })}</p></div></article>
      </section>
      <section className="dashboard-row">
        <div className="panel trend-panel">
          <div className="panel-head"><div><h3>{t("home.activity.title")}</h3><p>{t("home.activity.subtitle", { count: range })}</p></div>
            <div className="trend-stats"><span><MessagesSquare size={14} /> {metrics?.messages ?? 0} · {t("home.activity.messages")}</span><span><UserRound size={14} /> {metrics?.human_conversations ?? 0} · {t("home.activity.humanHandled")}</span></div>
          </div>
          {!loadedMetrics ? <PanelSkeleton rows={3} slim /> : trend.some((p) => p.count > 0) ? <>
            <div className="trend-chart">{trend.map((p) => <div key={p.date} className="trend-col" title={`${p.date}: ${p.count}`}><div className="trend-bar" style={{ height: `${Math.round((p.count / maxDaily) * 100)}%` }} /></div>)}</div>
            <div className="trend-legend"><span>{new Date(`${trend[0].date}T00:00:00`).toLocaleDateString("es", { day: "numeric", month: "short" })}</span><span>{new Date(`${trend[trend.length - 1].date}T00:00:00`).toLocaleDateString("es", { day: "numeric", month: "short" })}</span></div>
          </> : <div className="inline-empty slim"><MessagesSquare size={22} /><div><strong>{t("home.activity.empty")}</strong></div></div>}
        </div>
        <div className="panel">
          <div className="panel-head"><div><h3>{t("home.topAgents.title")}</h3><p>{t("home.topAgents.subtitle")}</p></div></div>
          {!loadedMetrics ? <PanelSkeleton rows={3} /> : metrics?.top_agents.length ? <div className="rank-list">{metrics.top_agents.map((agent, index) => <Link href={`/agents/${agent.id}`} key={agent.id} className="rank-row"><span className="rank-num">{index + 1}</span><span className="agent-avatar"><Bot size={16} /></span><strong>{agent.name}</strong><span className="rank-count">{t("home.topAgents.conversations", { count: agent.conversations })}</span></Link>)}</div> : <div className="inline-empty slim"><Bot size={22} /><div><strong>{t("home.topAgents.empty")}</strong></div></div>}
        </div>
      </section>
      <section className="panel">
        <div className="panel-head"><div><h3>{t("home.usage.title")}</h3><p>{t("home.usage.subtitle")}</p></div>
          <div className="trend-stats"><span>↓ {(metrics?.tokens_in ?? 0).toLocaleString("es")} {t("home.usage.in")}</span><span>↑ {(metrics?.tokens_out ?? 0).toLocaleString("es")} {t("home.usage.out")}</span></div>
        </div>
        {!loadedMetrics ? <PanelSkeleton rows={3} /> : usage.length ? <div className="usage-list">{usage.map((item) => { const total = item.input_tokens + item.output_tokens; return <div className="usage-row" key={item.model}><strong>{item.model}</strong><div className="usage-track"><div className="usage-fill" style={{ width: `${Math.round((total / maxUsage) * 100)}%` }} /></div><span className="usage-count">{total.toLocaleString("es")} tok</span></div>; })}</div> : <div className="inline-empty slim"><Cpu size={22} /><div><strong>{t("home.usage.empty")}</strong></div></div>}
      </section>
      <section className="panel">
        <div className="panel-head"><div><h3>{t("home.recentAgents.title")}</h3><p>{t("home.recentAgents.subtitle")}</p></div><Link href="/agents" className="text-link">{t("home.recentAgents.viewAll")} <ArrowRight size={15} /></Link></div>
        {!loadedCore ? <ListRowsSkeleton rows={4} /> : agents.length ? <div className="compact-list">{agents.slice(0, 5).map((agent) => <Link href={`/agents/${agent.id}`} key={agent.id} className="compact-row"><span className="agent-avatar"><Bot size={18} /></span><div><strong>{agent.name}</strong><small>{agent.client.name}{businessLabel(catalog, agent.client, lang) ? ` · ${businessLabel(catalog, agent.client, lang)}` : ""}</small></div><StatusBadge active={agent.is_active} /><ArrowRight size={16} /></Link>)}</div> : <div className="inline-empty"><Bot size={24} /><div><strong>{t("home.recentAgents.emptyTitle")}</strong><span>{t("home.recentAgents.emptyDesc")}</span></div></div>}
      </section>
    </div>
  );
}
