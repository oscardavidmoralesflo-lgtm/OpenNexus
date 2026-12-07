"use client";

import { useState } from "react";
import { BarChart3, CalendarCheck, CalendarDays, Check, Clock, MessageCircle } from "lucide-react";
import Image from "next/image";
import { brand } from "@/lib/brand";
import type { PilotCopy } from "@/lib/i18n/dicts/pilot";
import styles from "./pilot.module.css";

type Copy = PilotCopy["preview"];
const views = [
  { id: "conversation", icon: MessageCircle },
  { id: "calendar", icon: CalendarDays },
  { id: "report", icon: BarChart3 },
] as const;

const schedule = [
  ["09:00", "10:00", "11:30"],
  ["09:00", "10:30", "12:00"],
  ["09:30", "11:00", "14:00"],
  ["10:00", "13:30", "15:00"],
  ["09:00", "11:30", "14:30"],
];

function CalendarPreview({ copy, expanded = false }: { copy: Copy; expanded?: boolean }) {
  const [day, setDay] = useState(1);
  return <div className={styles.calendarPreview}>
    <div className={styles.previewHeading}>
      <span className={styles.previewIcon}><CalendarDays size={18} aria-hidden="true" /></span>
      <div><h3>{copy.calendar}</h3><p>{copy.dates[day]}</p></div>
    </div>
    {expanded && <div className={styles.week} role="group" aria-label={copy.selectDay}>
      {copy.days.map((item, index) => <button type="button" key={item.date} onClick={() => setDay(index)}
        aria-label={copy.dates[index]} aria-pressed={day === index}>
        <span>{item.short}</span><strong>{item.date}</strong>
      </button>)}
    </div>}
    <ul className={styles.slots} aria-label={copy.timeline}>
      {schedule[day].map((time, index) => {
        const available = index === 2;
        const service = [copy.otherServices[0], day === 1 ? copy.service : copy.otherServices[1], copy.pending][index];
        return <li key={time} className={day === 1 && index === 1 ? styles.highlightedSlot : undefined}>
          <span>{time}</span>
          <div><strong>{service}</strong>{day === 1 && index === 1 && <small>{copy.customer}</small>}</div>
          {available ? <Clock size={15} aria-hidden="true" /> : <Check size={15} role="img" aria-label={copy.confirmation} />}
        </li>;
      })}
    </ul>
  </div>;
}

export function ReportSnapshot({ copy, compact = false }: { copy: Copy; compact?: boolean }) {
  const rows = [
    { label: copy.completed, count: 8, className: styles.completed },
    { label: copy.confirmed, count: 2, className: styles.confirmed },
    { label: copy.cancelled, count: 1, className: styles.cancelled },
    { label: copy.noShow, count: 1, className: styles.noShow },
  ];
  const total = rows.reduce((sum, row) => sum + row.count, 0);
  return <div className={compact ? styles.miniReport : styles.reportSnapshot}>
    <div className={styles.reportTop}>
      <div className={styles.previewHeading}>
        <span className={styles.previewIcon}><BarChart3 size={18} aria-hidden="true" /></span>
        <div><h3>{copy.reportHeading}</h3><p>{copy.reportCaption}</p></div>
      </div>
      <div className={styles.reportTotal}><strong>{total}</strong><span>{copy.booked}</span></div>
    </div>
    <div className={styles.outcomeBar} aria-hidden="true">
      {rows.map(row => <span key={row.label} className={row.className} style={{ flexGrow: row.count }} />)}
    </div>
    {compact
      ? <p className={styles.miniOutcome}><strong>{rows[0].count}</strong> {rows[0].label.toLowerCase()}</p>
      : <dl className={styles.outcomes}>
        {rows.map(row => <div key={row.label}>
          <dt><span className={row.className} aria-hidden="true" />{row.label}</dt><dd>{row.count}</dd>
        </div>)}
      </dl>}
  </div>;
}

export function ProductPreview({ copy }: { copy: Copy }) {
  const [view, setView] = useState<(typeof views)[number]["id"]>("conversation");
  return <section className={styles.product} aria-label={copy.example} data-pilot-preview>
    <div className={styles.productHeader}>
      <div><Image src={brand.mark} alt="" width={26} height={26} /><strong>{copy.business}</strong></div>
      <span>{copy.example}</span>
    </div>
    <div className={styles.viewSelector} role="group" aria-label={copy.controls}>
      {views.map(({ id, icon: Icon }) => <button key={id} type="button" aria-pressed={view === id}
        aria-controls="pilot-product-view" onClick={() => setView(id)}>
        <Icon size={17} aria-hidden="true" />{copy[id]}
      </button>)}
    </div>
    <div id="pilot-product-view" className={styles.productView} data-view={view} role="region" aria-label={copy[view]}>
      {view === "conversation" && <div className={styles.productOverview}>
        <div className={styles.conversation}>
          <div className={styles.previewHeading}>
            <span className={styles.previewIcon}><MessageCircle size={18} aria-hidden="true" /></span>
            <div><h3>{copy.customer}</h3><p>WhatsApp</p></div>
          </div>
          <ol className={styles.thread}>
            <li className={styles.customerMessage}><p>{copy.first}</p></li>
            <li className={styles.agentMessage}><small>{copy.assistant}</small><p>{copy.reply}</p></li>
            <li className={styles.customerMessage}><p>{copy.accept}</p></li>
          </ol>
          <div className={styles.bookingConfirmation}>
            <CalendarCheck size={21} aria-hidden="true" />
            <div><strong>{copy.confirmation}</strong><p>{copy.service}, {copy.starts}</p></div>
          </div>
        </div>
        <div className={styles.productSide}>
          <CalendarPreview copy={copy} />
          <ReportSnapshot copy={copy} compact />
        </div>
      </div>}
      {view === "calendar" && <CalendarPreview copy={copy} expanded />}
      {view === "report" && <ReportSnapshot copy={copy} />}
    </div>
  </section>;
}
