import type { Metadata } from "next";
import Image from "next/image";
import { headers } from "next/headers";
import { connection } from "next/server";
import { BarChart3, CalendarCheck, Check, ChevronDown, MessageCircle } from "lucide-react";
import { brand } from "@/lib/brand";
import { pilot } from "@/lib/i18n/dicts/pilot";
import { CopyRequest, PilotCalculator } from "./pilot-actions";
import { ProductPreview, ReportSnapshot } from "./product-preview";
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

const pilotPrice = 149_000;
const flowIcons = [MessageCircle, CalendarCheck, BarChart3];

function Wordmark() {
  return <a href="#top" className={styles.wordmark}>
    <Image src={brand.mark} alt="" width={36} height={36} />
    <span>{brand.name}</span>
  </a>;
}

export default async function PilotPage({ searchParams }: { searchParams: Promise<{ lang?: string | string[] }> }) {
  await connection();
  const lang = (await searchParams).lang === "en" ? "en" : "es";
  const copy = pilot[lang];
  const locale = lang === "es" ? "es-CO" : "en-US";
  const amount = new Intl.NumberFormat(locale).format(pilotPrice);
  const widgetId = process.env.OPENNEXUS_PILOT_WIDGET_ID || "";
  const widgetReady = /^[a-f0-9]{32}$/.test(widgetId);

  return <div className={styles.page} id="top" lang={lang}>
    <header className={styles.header}>
      <div className={styles.wrap}>
        <Wordmark />
        <nav className={styles.nav} aria-label={copy.navigation}>
          <a href="#como-funciona">{copy.navProduct}</a>
          <a href="#demo">{copy.navDemo}</a>
          <a href="#plan">{copy.navPlan}</a>
        </nav>
        <a className={styles.headerAction} href="#cupo">{copy.requestSpot}</a>
      </div>
    </header>

    <main>
      <div className={styles.masthead}>
        <section className={styles.wrap + " " + styles.hero} aria-labelledby="pilot-title">
          <div className={styles.pitch}>
            <p className={styles.audience}>{copy.audience}</p>
            <h1 id="pilot-title">{copy.headline}</h1>
            <p className={styles.intro}>{copy.introduction}</p>
            <div className={styles.heroActions}>
              <a className={styles.primary} href="#demo">{copy.tryDemo}</a>
              <a className={styles.textLink} href="#plan">{copy.viewPlan}</a>
            </div>
            <div className={styles.heroOffer}>
              <p><strong>COP {amount}</strong> {copy.pricePeriod}</p>
              <p>{copy.cohort}</p>
            </div>
          </div>
          <ProductPreview copy={copy.preview} />
        </section>
      </div>
      <section className={styles.wrap + " " + styles.flow} id="como-funciona" aria-labelledby="pilot-flow-title">
        <h2 id="pilot-flow-title">{copy.flowTitle}</h2>
        <ol>
          {copy.flow.map((step, index) => {
            const Icon = flowIcons[index];
            return <li key={step.title}>
              <span className={styles.flowIcon}><Icon size={23} aria-hidden="true" /></span>
              <div><h3>{step.title}</h3><p>{step.body}</p></div>
            </li>;
          })}
        </ol>
      </section>

      <section className={styles.demo} id="demo" aria-labelledby="pilot-demo-title">
        <div className={styles.wrap + " " + styles.demoLayout}>
          <div className={styles.demoCopy}>
            <div className={styles.liveLabel}><span aria-hidden="true" />{copy.navDemo}</div>
            <h2 id="pilot-demo-title">{copy.demoTitle}</h2>
            <p>{copy.demoNote}</p>
            <ol className={styles.demoSteps}>
              {copy.demoSteps.map((step, index) => <li key={step}><span aria-hidden="true">{index + 1}</span>{step}</li>)}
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
          <h2 id="pilot-report-title">{copy.reportTitle}</h2>
          <p>{copy.reportDescription}</p>
        </div>
        <ReportSnapshot copy={copy.preview} />
      </section>

      <section className={styles.plan} id="plan" aria-labelledby="pilot-plan-title">
        <div className={styles.wrap + " " + styles.planLayout}>
          <div className={styles.planCopy}>
            <h2 id="pilot-plan-title">{copy.planTitle}</h2>
            <p>{copy.planDescription}</p>
            <PilotCalculator copy={copy} price={pilotPrice} locale={locale} />
          </div>
          <div className={styles.planCard}>
            <p className={styles.cohort}>{copy.cohort}</p>
            <p className={styles.price}><span>COP</span> <strong>{amount}</strong> <small>{copy.pricePeriod}</small></p>
            <ul>{copy.features.map(feature => <li key={feature}><Check size={19} aria-hidden="true" />{feature}</li>)}</ul>
            <p className={styles.charges}>{copy.charges}</p>
            <a className={styles.primary} href="#cupo">{copy.requestSpot}</a>
          </div>
        </div>
      </section>

      <section className={styles.wrap + " " + styles.faq} aria-labelledby="pilot-faq-title">
        <h2 id="pilot-faq-title">{copy.faqTitle}</h2>
        <div className={styles.questions}>
          {copy.questions.map(item => <details key={item.question}>
            <summary>{item.question}<ChevronDown size={19} aria-hidden="true" /></summary>
            <p>{item.answer}</p>
          </details>)}
        </div>
      </section>

      <section className={styles.wrap + " " + styles.next} id="cupo" aria-labelledby="pilot-next-title">
        <div><h2 id="pilot-next-title">{copy.nextTitle}</h2><p>{copy.nextStep}</p></div>
        <CopyRequest copy={copy} />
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
