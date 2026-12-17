import clsx, { type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export const cn = (...c: ClassValue[]) => twMerge(clsx(c));

/** 150000 → "150 000" */
export const money = (n: number) => n.toLocaleString("ru-RU").replace(/[\u00a0\u202f]/g, " ");

type Lang = "uz" | "ru" | "en";

// Browsers format Uzbek dates poorly ("M12 17"), so Uzbek month names are written out here.
const UZ_MONTHS = ["yan", "fev", "mar", "apr", "may", "iyn", "iyl", "avg", "sen", "okt", "noy", "dek"];
const pad = (n: number) => String(n).padStart(2, "0");

export const date = (iso: string, lang: Lang) => {
  const d = new Date(iso);
  if (lang === "uz") return `${d.getDate()}-${UZ_MONTHS[d.getMonth()]}, ${d.getFullYear()}`;
  return d.toLocaleDateString(lang === "ru" ? "ru-RU" : "en-GB", { day: "numeric", month: "short", year: "numeric" });
};

export const dateTime = (iso: string, lang: Lang) => {
  const d = new Date(iso);
  if (lang === "uz") return `${d.getDate()}-${UZ_MONTHS[d.getMonth()]}, ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  return d.toLocaleString(lang === "ru" ? "ru-RU" : "en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
};
