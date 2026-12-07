import type { Metadata } from "next";
import Image from "next/image";
import { connection } from "next/server";
import { ArrowDown, CalendarCheck, CircleCheck, MessagesSquare } from "lucide-react";
import { pilot } from "@/lib/i18n/dicts/pilot";
import styles from "./pilot.module.css";

export const metadata: Metadata = {
  title: "Open Nexus | WhatsApp para salones y barberías",
  description: pilot.es.description,
  robots: { index: false, follow: false },
  openGraph: { title: "Open Nexus | WhatsApp para salones y barberías", description: pilot.es.description, locale: "es_CO" },
};

export default async function PilotPage({ searchParams }: { searchParams: Promise<{ lang?: string | string[] }> }) {
  await connection(); // The demo widget is configured on the running installation.
  const lang = (await searchParams).lang === "en" ? "en" : "es";
  const copy = pilot[lang];
  const widgetId = process.env.OPENNEXUS_PILOT_WIDGET_ID || "";
  const widgetReady = /^[a-f0-9]{32}$/.test(widgetId);
  const amount = new Intl.NumberFormat(lang === "es" ? "es-CO" : "en-US").format(149000);
  const features = [copy.line, copy.setup, copy.human, copy.usage, copy.results];

  return <main className={styles.page} lang={lang}>
    <header className={styles.header}>
      <div className={styles.wordmark}>
        <Image src="/brand/opennexus-mark.svg" alt="" width={36} height={36} />
        <span>Open Nexus</span>
      </div>
      <a className={styles.navLink} href="#plan">{copy.viewPlan}</a>
    </header>

    <div className={styles.content}>
      <section className={styles.hero} aria-labelledby="pilot-title">
        <div className={styles.pitch}>
          <p className={styles.audience}>{copy.audience}</p>
          <h1 id="pilot-title">{copy.headline}</h1>
          <p className={styles.intro}>{copy.introduction}</p>
          <div className={styles.offer}>
            <p className={styles.price}><span>COP</span> {amount} <small>{copy.pricePeriod}</small></p>
            <p className={styles.cohort}>{copy.cohort}</p>
          </div>
          <a className={styles.primary} href="#demo">{copy.tryDemo}<ArrowDown size={17} aria-hidden="true" /></a>
        </div>

        <section className={styles.demo} id="demo" aria-labelledby="pilot-demo-title">
          <div className={styles.panelHeading}>
            <MessagesSquare size={22} aria-hidden="true" />
            <div><h2 id="pilot-demo-title">{copy.demoTitle}</h2><p>{copy.demoNote}</p></div>
          </div>
          {widgetReady
            ? <iframe title={copy.frameTitle} className={styles.frame} src={`/widget/${widgetId}?mode=inline&lang=${lang}`} />
            : <p className={styles.unavailable}>{copy.demoUnavailable}</p>}
        </section>
      </section>

      <div className={styles.detail} id="plan">
        <section className={styles.plan} aria-labelledby="pilot-plan-title">
          <h2 id="pilot-plan-title">{copy.included}</h2>
          <ul>{features.map(feature => <li key={feature}><CircleCheck size={18} aria-hidden="true" />{feature}</li>)}</ul>
          <p className={styles.chargeNote}>{copy.charges}</p>
        </section>

        <section className={styles.report} aria-labelledby="pilot-report-title">
          <div className={styles.panelHeading}>
            <CalendarCheck size={22} aria-hidden="true" />
            <div><h2 id="pilot-report-title">{copy.reportTitle}</h2><p>{copy.reportCaption}</p></div>
          </div>
          <dl>{copy.reportMetrics.map(metric => <div key={metric.label}><dt>{metric.label}</dt><dd>{metric.value}</dd></div>)}</dl>
        </section>
      </div>

      <section className={styles.next} aria-labelledby="pilot-next-title">
        <h2 id="pilot-next-title">{copy.nextTitle}</h2>
        <p>{copy.nextStep}</p>
      </section>
    </div>
  </main>;
}
