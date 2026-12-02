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
 * Appel à l'API Pages Staffbase (beta, documentée :
 * https://developers.staffbase.com/api/api-pages/), même origine que l'app,
 * authentifié par les cookies de session du lecteur (`credentials: "include"`).
 *
 * `GET {base}/api/pages/{pageId}` renvoie la page courante :
 * - `createdAt` : création de la page sur la plateforme (avant publication).
 *   Date stable, utilisée pour « Publié le ».
 * - `publishedAt` : DERNIÈRE publication (change à chaque republication),
 *   utilisée pour « Mis à jour le ». Absent si la page n'a jamais été publiée.
 * - `updatedAt` n'est pas utilisé : il bouge aussi avec les brouillons.
 */

export interface PageDates {
  /** Création de la page — null si absente ou invalide. */
  createdAt: string | null;
  /** Dernière publication — null si la page n'a jamais été publiée. */
  publishedAt: string | null;
}

/**
 * Les dates proviennent d'un JSON non typé : n'accepter qu'une chaîne
 * parseable en date, sinon null (le widget n'affichera jamais « Invalid Date »).
 */
const isoDateOrNull = (value: unknown): string | null =>
  typeof value === "string" && !Number.isNaN(Date.parse(value)) ? value : null;

export interface PageDatesOptions {
  /** Annule l'appel en cours (démontage du widget, changement de page). */
  signal?: AbortSignal;
}

export async function getPageDates(webUrl: string, pageId: string, { signal }: PageDatesOptions = {}): Promise<PageDates> {
  // encodeURIComponent : défense en profondeur, l'ID ne peut pas sortir du chemin prévu
  const url = `${webUrl.replace(/\/+$/, "")}/api/pages/${encodeURIComponent(pageId)}`;
  const res = await fetch(url, {
    credentials: "include",
    headers: { Accept: "application/json" },
    signal,
  });
  if (!res.ok) {
    throw new Error(`API Pages : HTTP ${res.status} pour ${url}`);
  }
  const p = ((await res.json()) ?? {}) as Record<string, unknown>;
  return {
    createdAt: isoDateOrNull(p.createdAt),
    publishedAt: isoDateOrNull(p.publishedAt),
  };
}
