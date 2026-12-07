/* eslint-disable @next/next/no-img-element -- ImageResponse uses native image elements. */
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { brand } from "@/lib/brand";
import { pilot } from "@/lib/i18n/dicts/pilot";

export const alt = pilot.es.title;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpenGraphImage() {
  const copy = pilot.es;
  const mark = await readFile(join(process.cwd(), "public", brand.mark.slice(1)));
  const { night, paper, ink, iris, lilac } = brand.color;
  return new ImageResponse(
    <div style={{
      display: "flex",
      width: "100%",
      height: "100%",
      alignItems: "center",
      justifyContent: "space-between",
      padding: "56px 62px",
      backgroundColor: night,
      color: paper,
    }}>
      <div style={{ display: "flex", flexDirection: "column", width: 585, gap: 18 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 34, fontWeight: 750 }}>
          <img src={"data:image/png;base64," + mark.toString("base64")} alt="" width={54} height={54}
            style={{ backgroundColor: paper, borderRadius: 9 }} />
          {brand.name}
        </div>
        <div style={{ display: "flex", fontSize: 70, fontWeight: 800, letterSpacing: -4, lineHeight: 1.03 }}>
          {copy.headline}
        </div>
        <div style={{ display: "flex", color: lilac, fontSize: 26 }}>{copy.audience}</div>
      </div>
      <div style={{
        display: "flex", flexDirection: "column", gap: 21, width: 450,
        padding: 33, borderRadius: 24, backgroundColor: paper, color: ink,
      }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 21, color: iris }}>
          <strong>{copy.preview.business}</strong>
          <span>10:30 a. m.</span>
        </div>
        <div style={{ display: "flex", borderTop: "2px solid " + lilac, paddingTop: 21, fontSize: 23, lineHeight: 1.35 }}>
          {copy.preview.first}
        </div>
        <div style={{
          display: "flex", flexDirection: "column", gap: 6, padding: "15px 17px", borderRadius: 12,
          backgroundColor: "#dff5ea", color: "#18583f", fontSize: 21,
        }}>
          <strong>{copy.preview.confirmation}</strong>
          <span>{copy.preview.service}</span>
        </div>
      </div>
    </div>,
    size,
  );
}
