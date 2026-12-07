import type { Metadata } from "next";
import Image from "next/image";
import { headers } from "next/headers";
import { connection } from "next/server";
import {
  ArrowDown, ArrowRight, CalendarCheck, Check, ChevronDown, CircleHelp, Clock, MessageCircle,
} from "lucide-react";
import { pilot } from "@/lib/i18n/dicts/pilot";
import styles from "./pilot.module.css";

export async function generateMetadata(): Promise<Metadata> {
  const request = await headers();
  const host = request.get("x-forwarded-host") ?? request.get("host") ?? "";
  const scheme = request.get("x-forwarded-proto") === "https" ? "https" : "http";
  const origin = scheme + "://" + host;
  const metadataBase = /^(?:[a-z0-9.-]+|\[[a-f0-9:]+\])(?::\d+)?$/i.test(host) && URL.canParse(origin)
    ? new URL(origin)
    : undefined;

  return {
    metadataBase,
    title: pilot.es.title,
    description: pilot.es.description,
    robots: { index: false, follow: false },
    openGraph: {
      type: "website",
      title: pilot.es.title,
      description: pilot.es.description,
      locale: "es_CO",
    },
  };
}

const stepIcons = [MessageCircle, Clock, CalendarCheck];

function Wordmark() {
  return <a className={styles.wordmark} href="#top">
    <Image src="/brand/opennexus-mark.svg" alt="" width={32} height={32} />
    <span>Open Nexus</span>
  </a>;
}

export default async function PilotPage({ searchParams }: { searchParams: Promise<{ lang?: string | string[] }> }) {
  await connection(); // The demo widget is configured on the running installation.
  const lang = (await searchParams).lang === "en" ? "en" : "es";
  const copy = pilot[lang];
  const widgetId = process.env.OPENNEXUS_PILOT_WIDGET_ID || "";
  const widgetReady = /^[a-f0-9]{32}$/.test(widgetId);
  const amount = new Intl.NumberFormat(lang === "es" ? "es-CO" : "en-US").format(149000);
  const features = [copy.line, copy.setup, copy.human, copy.usage, copy.results];
  const report = [
    { label: copy.completed, count: 8, color: styles.completed },
    { label: copy.confirmed, count: 2, color: styles.confirmed },
    { label: copy.cancelled, count: 1, color: styles.cancelled },
    { label: copy.noShow, count: 1, color: styles.noShow },
  ];
  const total = report.reduce((sum, item) => sum + item.count, 0);

  return <div className={styles.page} id="top" lang={lang}>
    <header className={styles.header}>
      <div className={styles.wrap}>
        <Wordmark />
        <nav className={styles.nav} aria-label={copy.navigation}>
          <a href="#demo">{copy.navDemo}</a>
          <a href="#reporte">{copy.navReport}</a>
          <a href="#plan">{copy.navPlan}</a>
        </nav>
        <a className={styles.headerAction} href="#plan">{copy.viewPlan}<ArrowRight size={16} aria-hidden="true" /></a>
      </div>
    </header>

    <main>
      <section className={styles.wrap + " " + styles.hero} aria-labelledby="pilot-title">
        <div className={styles.pitch}>
          <p className={styles.eyebrow}>{copy.audience}</p>
          <h1 id="pilot-title">{copy.headline} <span>{copy.headlineAccent}</span></h1>
          <p className={styles.intro}>{copy.introduction}</p>
          <div className={styles.heroActions}>
            <a className={styles.primary} href="#demo">{copy.tryDemo}<ArrowDown size={18} aria-hidden="true" /></a>
            <a className={styles.textLink} href="#plan">{copy.viewPlan}<ArrowRight size={17} aria-hidden="true" /></a>
          </div>
          <div className={styles.heroOffer}>
            <p className={styles.heroPrice}>COP <strong>{amount}</strong> {copy.pricePeriod}</p>
            <p>{copy.cohort}</p>
          </div>
        </div>

        <div className={styles.heroArt}>
          <Image className={styles.heroImage} src="/pilot/salon.webp" alt="" fill preload
            sizes="(max-width: 760px) 100vw, (max-width: 1280px) 48vw, 560px" />
          <div className={styles.receipt}>
            <span className={styles.receiptIcon}><CalendarCheck size={22} aria-hidden="true" /></span>
            <div>
              <small>{copy.receiptLabel}</small>
              <strong>{copy.receiptService}</strong>
              <span>{copy.receiptTime}</span>
            </div>
            <span className={styles.receiptStatus}><Check size={14} aria-hidden="true" />{copy.receiptStatus}</span>
          </div>
        </div>
      </section>

      <section className={styles.demo} id="demo" aria-labelledby="pilot-demo-title">
        <div className={styles.wrap + " " + styles.demoLayout}>
          <div className={styles.demoCopy}>
            <p className={styles.eyebrow}>{copy.demoLabel}</p>
            <h2 id="pilot-demo-title">{copy.demoTitle}</h2>
            <p>{copy.demoNote}</p>
            <ol className={styles.steps}>
              {copy.steps.map((step, index) => {
                const Icon = stepIcons[index];
                return <li key={step.title}>
                  <span className={styles.stepIcon}><Icon size={19} aria-hidden="true" /></span>
                  <div><h3>{step.title}</h3><p>{step.body}</p></div>
                </li>;
              })}
            </ol>
          </div>
          <div className={styles.chat}>
            {widgetReady
              ? <iframe title={copy.frameTitle} className={styles.frame} src={"/widget/" + widgetId + "?mode=inline&lang=" + lang} loading="lazy" />
              : <p className={styles.unavailable}>{copy.demoUnavailable}</p>}
          </div>
        </div>
      </section>

      <section className={styles.wrap + " " + styles.reportLayout} id="reporte" aria-labelledby="pilot-report-title">
        <div className={styles.reportCopy}>
          <p className={styles.eyebrow}>{copy.reportLabel}</p>
          <h2 id="pilot-report-title">{copy.reportTitle}</h2>
          <p>{copy.reportDescription}</p>
        </div>
        <div className={styles.report}>
          <header className={styles.reportHeader}>
            <div><h3>{copy.reportName}</h3><p>{copy.reportCaption}</p></div>
            <div className={styles.reportTotal}><strong>{total}</strong><span>{copy.booked}</span></div>
          </header>
          <div className={styles.reportBar} aria-hidden="true">
            {report.map(({ label, count, color }) => <span key={label} className={color} style={{ flexGrow: count }} />)}
          </div>
          <dl className={styles.reportMetrics}>
            {report.map(({ label, count, color }) => <div key={label}>
              <dt><span className={color} aria-hidden="true" />{label}</dt><dd>{count}</dd>
            </div>)}
          </dl>
        </div>
      </section>

      <section className={styles.plan} id="plan" aria-labelledby="pilot-plan-title">
        <div className={styles.wrap + " " + styles.planLayout}>
          <div className={styles.planCopy}>
            <p className={styles.eyebrow}>{copy.planLabel}</p>
            <h2 id="pilot-plan-title">{copy.included}</h2>
            <p>{copy.planDescription}</p>
            <p>{copy.cohort}</p>
          </div>
          <div className={styles.planCard}>
            <p className={styles.price}><span>COP</span> <strong>{amount}</strong> <small>{copy.pricePeriod}</small></p>
            <ul>{features.map(feature => <li key={feature}><Check size={18} aria-hidden="true" />{feature}</li>)}</ul>
            <p className={styles.chargeNote}>{copy.charges}</p>
            <a className={styles.primary} href="#cupo">{copy.requestSpot}<ArrowRight size={17} aria-hidden="true" /></a>
          </div>
        </div>
      </section>

      <section className={styles.wrap + " " + styles.faq} aria-labelledby="pilot-faq-title">
        <div><CircleHelp size={26} aria-hidden="true" /><h2 id="pilot-faq-title">{copy.faqTitle}</h2></div>
        <div className={styles.questions}>
          {copy.questions.map(item => <details key={item.question}>
            <summary>{item.question}<ChevronDown size={19} aria-hidden="true" /></summary>
            <p>{item.answer}</p>
          </details>)}
        </div>
      </section>

      <section className={styles.wrap + " " + styles.next} id="cupo" aria-labelledby="pilot-next-title">
        <div><h2 id="pilot-next-title">{copy.nextTitle}</h2><p>{copy.nextStep}</p></div>
        <a className={styles.primary} href="#demo">{copy.tryDemo}<ArrowRight size={17} aria-hidden="true" /></a>
      </section>
    </main>

    <footer className={styles.footer}>
      <div className={styles.wrap}>
        <Wordmark />
        <a className={styles.textLink} href="#top">{copy.backToTop}</a>
      </div>
    </footer>
  </div>;
}
