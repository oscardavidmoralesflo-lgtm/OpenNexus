"use client";

import { useEffect, useRef, useState } from "react";
import { Calculator, Check, Copy } from "lucide-react";
import type { PilotCopy } from "@/lib/i18n/dicts/pilot";
import styles from "./pilot.module.css";

export function PilotCalculator({ copy, price, locale }: { copy: PilotCopy; price: number; locale: string }) {
  const [margin, setMargin] = useState("35000");
  const amount = Number(margin);
  const visits = Number.isFinite(amount) && amount >= 1 ? Math.ceil(price / amount) : null;
  const formatter = new Intl.NumberFormat(locale);
  return <div className={styles.calculator}>
    <h3><Calculator size={20} aria-hidden="true" />{copy.calculatorTitle}</h3>
    <label htmlFor="pilot-margin">{copy.calculatorLabel}</label>
    <div className={styles.moneyInput}>
      <span aria-hidden="true">COP</span>
      <input id="pilot-margin" min="1" step="1" type="number" inputMode="numeric" value={margin}
        onChange={event => setMargin(event.target.value)} aria-describedby="pilot-margin-help" />
    </div>
    <p className={styles.caption} id="pilot-margin-help">{copy.calculatorHelp}</p>
    <output className={styles.calculatorOutput} htmlFor="pilot-margin" aria-live="polite">
      {visits === null ? <span>{copy.calculatorInvalid}</span> : <>
        <strong>{formatter.format(visits)}</strong>
        <span>{visits === 1 ? copy.calculatorResultOne : copy.calculatorResult}</span>
      </>}
    </output>
    <p className={styles.caption}>{copy.calculatorBasis.replace("{price}", formatter.format(price))}</p>
  </div>;
}

export function CopyRequest({ copy }: { copy: PilotCopy }) {
  const [copied, setCopied] = useState(false);
  const [manualCopy, setManualCopy] = useState(false);
  const manualField = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (manualCopy) {
      manualField.current?.focus();
      manualField.current?.select();
    }
  }, [manualCopy]);

  async function copyText() {
    try {
      await navigator.clipboard.writeText(copy.requestText);
      setCopied(true);
      setManualCopy(false);
    } catch {
      setManualCopy(true);
    }
  }

  return <div className={styles.requestControl}>
    <button type="button" onClick={copyText} className={styles.primary}>
      {copied ? <Check size={17} aria-hidden="true" /> : <Copy size={17} aria-hidden="true" />}
      <span aria-live="polite">{copied ? copy.copied : copy.copyRequest}</span>
    </button>
    {manualCopy && <input ref={manualField} aria-label={copy.copyRequest}
      value={copy.requestText} readOnly onFocus={event => event.currentTarget.select()} />}
  </div>;
}
