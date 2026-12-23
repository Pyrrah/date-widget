/*!
 * Copyright 2026, Staffbase SE and contributors.
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *     http://www.apache.org/licenses/LICENSE-2.0
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import React, { ReactElement, useEffect, useState } from "react";

import { getPageDates, PageDates } from "./page-dates";
import { TEXT_STYLE } from "./platform-style";

export type DisplayLanguage = "fr" | "en";

/**
 * React Component
 */
export interface DateWidgetProps {
  pageId?: string;
  webUrl?: string;
  /** Date et heure de publication saisies (ISO 8601), prioritaires si valides. */
  publicationDateTime?: string;
  /** Date et heure de mise à jour saisies (ISO 8601), prioritaires sur la dernière publication si valides. */
  updateDateTime?: string;
  /** Langue de la page (ex. « fr_FR », « en ») : français si « fr… » ou inconnue, anglais sinon. */
  pageLanguage?: string;
  /** Affichage : « date » (défaut) ou « datetime ». */
  displayFormat?: string;
  /** Ancien champ : date seule (AAAA-MM-JJ), lu si `publicationDateTime` est vide. */
  publicationDate?: string;
  /** Ancien champ : heure (HH:MM), utilisée avec `publicationDate`. */
  publicationTime?: string;
  /** Ancienne case « Afficher l'heure », lue si `displayFormat` est vide. */
  showTime?: string | boolean;
}

/** Séparateur entre « Publié le » et « Mis à jour ». */
export const SEPARATOR = " - ";

/** Écart minimal entre publication et dernière publication pour afficher « Mis à jour ». */
export const MIN_UPDATE_GAP_MS = 60 * 1000;

// Formatage fait à la main, sans Intl : l'app Staffbase charge un polyfill
// Intl qui lève « RangeError: Invalid language tag » en production.
const MONTHS: Record<DisplayLanguage, string[]> = {
  fr: ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."],
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
};

/** Mois en entier, pour l'infobulle de survol (attribut natif `title`). */
const MONTHS_FULL: Record<DisplayLanguage, string[]> = {
  fr: ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"],
  en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
};

const pad2 = (n: number): string => String(n).padStart(2, "0");

/** « 30 nov. 2026 » / « Nov 30, 2026 » */
export const formatDay = (date: Date, lang: DisplayLanguage): string => {
  const month = MONTHS[lang][date.getMonth()];
  return lang === "en"
    ? `${month} ${date.getDate()}, ${date.getFullYear()}`
    : `${date.getDate()} ${month} ${date.getFullYear()}`;
};

/** « 30 novembre 2026 » / « November 30, 2026 » — précision de l'infobulle. */
export const formatFullDay = (date: Date, lang: DisplayLanguage): string => {
  const month = MONTHS_FULL[lang][date.getMonth()];
  return lang === "en"
    ? `${month} ${date.getDate()}, ${date.getFullYear()}`
    : `${date.getDate()} ${month} ${date.getFullYear()}`;
};

/** « 14h03 » / « 2:03 PM » */
export const formatTime = (date: Date, lang: DisplayLanguage): string => {
  const h = date.getHours();
  const m = pad2(date.getMinutes());
  if (lang === "en") {
    return `${h % 12 === 0 ? 12 : h % 12}:${m} ${h < 12 ? "AM" : "PM"}`;
  }
  return `${h}h${m}`;
};

interface Labels {
  published: (day: string, time?: string) => string;
  updated: (day: string, time?: string) => string;
  updatedSameDay: (time: string) => string;
}

const LABELS: Record<DisplayLanguage, Labels> = {
  fr: {
    published: (day, time) => `Publié le ${day}${time ? ` à ${time}` : ""}`,
    updated: (day, time) => `Mis à jour le ${day}${time ? ` à ${time}` : ""}`,
    updatedSameDay: (time) => `Mis à jour à ${time}`,
  },
  en: {
    published: (day, time) => `Published ${day}${time ? ` at ${time}` : ""}`,
    updated: (day, time) => `Updated ${day}${time ? ` at ${time}` : ""}`,
    updatedSameDay: (time) => `Updated at ${time}`,
  },
};

/**
 * Langue de la page → langue d'affichage : français si la page est en
 * français (ou si aucune langue n'est connue), anglais sinon.
 */
export const resolveLanguage = (value: string | null | undefined): DisplayLanguage => {
  const lang = value?.trim().toLowerCase() ?? "";
  return lang === "" || lang.startsWith("fr") ? "fr" : "en";
};

export const resolveShowTime = (value: string | boolean | undefined): boolean =>
  value === true || (typeof value === "string" && value.trim().toLowerCase() === "true");

/** « Date et heure » ? Option « Affichage » d'abord, ancienne case ensuite, sinon date seule. */
export const resolveWithTime = (displayFormat: string | undefined, legacyShowTime?: string | boolean): boolean => {
  const format = displayFormat?.trim().toLowerCase();
  if (format === "datetime") {
    return true;
  }
  if (format === "date") {
    return false;
  }
  return resolveShowTime(legacyShowTime);
};

/**
 * Date et heure saisies → Date. Accepte l'ISO avec fuseau (« …Z », « +01:00 »,
 * format enregistré par le sélecteur rjsf) et sans fuseau (heure locale,
 * « 2026-11-30T15:03 »). Valeur absente ou invalide → null.
 */
export const parseManualDateTime = (value: string | undefined): Date | null => {
  const text = value?.trim() ?? "";
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?$/i.exec(text);
  if (!match) {
    return null;
  }
  const [year, month, day, hours, minutes, seconds] = match.slice(1, 7).map((n) => Number(n ?? 0));
  if (month < 1 || month > 12 || hours > 23 || minutes > 59 || seconds > 59) {
    return null;
  }
  if (match[7]) {
    const date = new Date(text);
    return Number.isNaN(date.getTime()) ? null : date;
  }
  const date = new Date(year, month - 1, day, hours, minutes, seconds);
  // Rejette les dates impossibles (ex. 30 février)
  return date.getMonth() === month - 1 && date.getDate() === day ? date : null;
};

/**
 * Date saisie dans la configuration (AAAA-MM-JJ) → minuit heure locale.
 * `new Date("2026-11-27")` serait interprété en UTC et afficherait la veille
 * dans les fuseaux à l'ouest de Greenwich. Valeur absente ou invalide → null.
 */
export const parseManualDate = (value: string | undefined): Date | null => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value?.trim() ?? "");
  if (!match) {
    return null;
  }
  const [year, month, day] = [Number(match[1]), Number(match[2]) - 1, Number(match[3])];
  const date = new Date(year, month, day);
  // Rejette les dates impossibles (ex. 2026-02-30, que Date décalerait au 2 mars)
  return date.getFullYear() === year && date.getMonth() === month && date.getDate() === day ? date : null;
};

/** Heure saisie (HH:MM ou HH:MM:SS) → [heures, minutes], ou null si absente/invalide. */
export const parseManualTime = (value: string | undefined): [number, number] | null => {
  const match = /^([01]\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?$/.exec(value?.trim() ?? "");
  return match ? [Number(match[1]), Number(match[2])] : null;
};

const toDateOrNull = (iso: string | null | undefined): Date | null => (iso ? new Date(iso) : null);

const sameDay = (a: Date, b: Date): boolean =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

interface Publication {
  date: Date;
  /** L'heure est-elle connue (sinon on n'affiche que le jour) ? */
  hasTime: boolean;
}

/**
 * Date de publication, par ordre de priorité :
 *   1. date et heure saisies,
 *   2. ancien champ date seule (+ ancien champ heure si valide),
 *   3. création de la page (`createdAt`, stable), à défaut dernière publication.
 * Aucune date fiable (API en erreur, dates absentes) → null : jamais de date inventée.
 */
const resolvePublication = (
  pageDates: PageDates | null,
  publicationDateTime: string | undefined,
  publicationDate: string | undefined,
  publicationTime: string | undefined,
): Publication | null => {
  const manualDateTime = parseManualDateTime(publicationDateTime);
  if (manualDateTime) {
    return { date: manualDateTime, hasTime: true };
  }
  const manual = parseManualDate(publicationDate);
  if (manual) {
    const time = parseManualTime(publicationTime);
    if (time) {
      manual.setHours(time[0], time[1]);
    }
    return { date: manual, hasTime: time !== null };
  }
  const auto = toDateOrNull(pageDates?.createdAt) ?? toDateOrNull(pageDates?.publishedAt);
  return auto ? { date: auto, hasTime: true } : null;
};

export const DateWidget = ({
  pageId,
  webUrl,
  publicationDateTime,
  updateDateTime,
  pageLanguage,
  displayFormat,
  publicationDate,
  publicationTime,
  showTime,
}: DateWidgetProps): ReactElement | null => {
  const [pageDates, setPageDates] = useState<PageDates | null>(null);
  // Sans page (pas d'id / d'URL) rien à charger : on affiche directement la date de repli.
  const onPage = Boolean(pageId && webUrl);
  const manualUpdate = parseManualDateTime(updateDateTime);
  // Les deux dates saisies : l'API n'apporterait rien, aucun appel.
  const bothEntered =
    (parseManualDateTime(publicationDateTime) !== null || parseManualDate(publicationDate) !== null) && manualUpdate !== null;
  const canFetch = onPage && !bothEntered;
  const [loading, setLoading] = useState<boolean>(canFetch);

  useEffect(() => {
    if (!pageId || !webUrl || !canFetch) {
      setPageDates(null);
      setLoading(false);
      return;
    }
    // Si les props changent (page réutilisée sans remontage), repartir d'un état propre.
    setPageDates(null);
    setLoading(true);
    let cancelled = false;
    // Annule les appels en vol au démontage ou au changement de page
    const controller = typeof AbortController === "undefined" ? undefined : new AbortController();
    getPageDates(webUrl, pageId, { signal: controller?.signal })
      .then((result) => {
        if (!cancelled) {
          setPageDates(result);
        }
      })
      .catch((err: Error) => {
        if (!cancelled) {
          console.warn(`date-widget: ${err.message}`);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
      controller?.abort();
    };
  }, [pageId, webUrl, canFetch]);

  if (loading) {
    return null; // évite d'afficher brièvement la date du jour avant celle de la page
  }

  const lang = resolveLanguage(pageLanguage);
  const withTime = resolveWithTime(displayFormat, showTime);
  const labels = LABELS[lang];

  // Sur une vraie page, sans date fiable on n'affiche rien plutôt qu'une date fausse.
  // Hors page (aperçu, développement), la date du jour sert d'exemple d'affichage.
  const published =
    resolvePublication(pageDates, publicationDateTime, publicationDate, publicationTime) ??
    (onPage ? null : { date: new Date(), hasTime: false });
  if (!published) {
    return null;
  }
  const publishedText = labels.published(
    formatDay(published.date, lang),
    withTime && published.hasTime ? formatTime(published.date, lang) : undefined,
  );

  // Infobulle de survol (attribut natif `title`) : le même message que
  // l'affichage, mais avec le mois en entier et l'heure précise dès que la
  // date en a une de réelle — y compris quand le bloc est réglé sur « Date
  // seule ». Aucune heure inventée si la date n'en a pas (saisie date seule).
  const publishedTip = labels.published(
    formatFullDay(published.date, lang),
    published.hasTime ? formatTime(published.date, lang) : undefined,
  );

  // Mise à jour = date saisie, sinon dernière publication ; affichée si au moins une minute après la publication.
  const updated = manualUpdate ?? toDateOrNull(pageDates?.publishedAt);
  if (!updated || updated.getTime() - published.date.getTime() < MIN_UPDATE_GAP_MS) {
    return (
      <div style={TEXT_STYLE} title={publishedTip}>
        {publishedText}
      </div>
    );
  }

  let updatedText: string | null;
  let updatedTip: string | null;
  if (sameDay(updated, published.date)) {
    // Même jour : n'apporte quelque chose que si l'heure est affichée
    updatedText = withTime ? labels.updatedSameDay(formatTime(updated, lang)) : null;
    // Même jour : l'heure est déjà le message entier, rien à développer.
    updatedTip = updatedText;
  } else {
    updatedText = labels.updated(formatDay(updated, lang), withTime ? formatTime(updated, lang) : undefined);
    updatedTip = labels.updated(formatFullDay(updated, lang), formatTime(updated, lang));
  }

  const tip = updatedTip ? `${publishedTip}${SEPARATOR}${updatedTip}` : publishedTip;
  return (
    <div style={TEXT_STYLE} title={tip}>
      {updatedText ? `${publishedText}${SEPARATOR}${updatedText}` : publishedText}
    </div>
  );
};
