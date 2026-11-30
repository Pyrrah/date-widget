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

/**
 * Appels à l'API Pages Staffbase (beta), même origine que l'app, authentifiés
 * par les cookies de session du lecteur (`credentials: "include"`).
 *
 * - `GET {base}/api/pages/{pageId}` : page courante (`createdAt`, `publishedAt`
 *   = DERNIÈRE publication, absent si jamais publiée). Obligatoire.
 * - `GET {base}/api/pages/{pageId}/versions` : historique des versions (celui
 *   de la vue « Historique des versions » de Studio), non documenté. Sert à
 *   trouver la PREMIÈRE publication. Facultatif : en cas d'échec ou de format
 *   inattendu, `firstPublishedAt` vaut null et le widget se replie sur
 *   `createdAt`.
 */

export interface PageDates {
  /** Création de la page (brouillon) — null si absente ou invalide. */
  createdAt: string | null;
  /** Dernière publication — null si la page n'a jamais été publiée. */
  publishedAt: string | null;
  /** Première publication (historique des versions) — null si indisponible. */
  firstPublishedAt: string | null;
}

/**
 * Les dates proviennent d'un JSON non typé : n'accepter qu'une chaîne
 * parseable en date, sinon null (le widget n'affichera jamais « Invalid Date »).
 */
const isoDateOrNull = (value: unknown): string | null =>
  typeof value === "string" && !Number.isNaN(Date.parse(value)) ? value : null;

const fetchJson = async (url: string, signal?: AbortSignal): Promise<unknown> => {
  const res = await fetch(url, {
    credentials: "include",
    headers: { Accept: "application/json" },
    signal,
  });
  if (!res.ok) {
    throw new Error(`API Pages : HTTP ${res.status} pour ${url}`);
  }
  return res.json();
};

/** Liste des versions, quel que soit l'emballage (tableau nu, `data`, `versions`, `items`). */
const asVersionList = (data: unknown): unknown[] => {
  if (Array.isArray(data)) {
    return data;
  }
  if (data && typeof data === "object") {
    for (const key of ["data", "versions", "items"]) {
      const list = (data as Record<string, unknown>)[key];
      if (Array.isArray(list)) {
        return list;
      }
    }
  }
  return [];
};

/**
 * Première publication : la plus ancienne date parmi les versions publiées.
 * Le brouillon (`isDraft: true`, version virtuelle) est écarté. Pour chaque
 * version, `publishedAt` est préféré à `createdAt`.
 */
export const firstPublicationFrom = (data: unknown): string | null => {
  let first: string | null = null;
  for (const version of asVersionList(data)) {
    if (!version || typeof version !== "object") {
      continue;
    }
    const v = version as Record<string, unknown>;
    if (v.isDraft === true) {
      continue;
    }
    const date = isoDateOrNull(v.publishedAt) ?? isoDateOrNull(v.createdAt);
    if (date && (first === null || Date.parse(date) < Date.parse(first))) {
      first = date;
    }
  }
  return first;
};

export interface PageDatesOptions {
  /**
   * Lire aussi l'historique des versions (première publication). Inutile
   * quand une date de publication est saisie : un appel en moins.
   */
  withFirstPublication?: boolean;
  /** Annule les appels en cours (démontage du widget, changement de page). */
  signal?: AbortSignal;
}

export async function getPageDates(
  webUrl: string,
  pageId: string,
  { withFirstPublication = true, signal }: PageDatesOptions = {},
): Promise<PageDates> {
  // encodeURIComponent : défense en profondeur, l'ID ne peut pas sortir du chemin prévu
  const base = `${webUrl.replace(/\/+$/, "")}/api/pages/${encodeURIComponent(pageId)}`;
  const [page, versions] = await Promise.all([
    fetchJson(base, signal),
    // Facultatif : jamais bloquant
    withFirstPublication ? fetchJson(`${base}/versions`, signal).catch(() => null) : Promise.resolve(null),
  ]);
  const p = (page ?? {}) as Record<string, unknown>;
  const publishedAt = isoDateOrNull(p.publishedAt);
  return {
    createdAt: isoDateOrNull(p.createdAt),
    publishedAt,
    // Sans aucune publication, il n'y a pas de première publication non plus
    firstPublishedAt: publishedAt ? firstPublicationFrom(versions) : null,
  };
}
