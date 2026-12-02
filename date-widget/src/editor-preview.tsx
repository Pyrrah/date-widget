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

import React, { ReactElement } from "react";

import { DateWidget, DateWidgetProps, parseManualDate, parseManualDateTime } from "./date-widget";

const CalendarIcon = (): ReactElement => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <rect x="3" y="5" width="18" height="16" rx="2" />
    <path d="M3 10h18M8 3v4M16 3v4" strokeLinecap="round" />
  </svg>
);

/**
 * Aperçu affiché dans l'éditeur Studio (`renderBlockInEditor`) à la place du
 * bloc générique « Date Widget » : le rendu réel du widget, l'origine de la
 * date affichée, et une invitation à ouvrir les paramètres du bloc.
 * Visible uniquement par les éditeurs, jamais par les lecteurs.
 */
export const EditorPreview = (props: DateWidgetProps): ReactElement => {
  const manual = parseManualDateTime(props.publicationDateTime) !== null || parseManualDate(props.publicationDate) !== null;
  const manualUpdate = parseManualDateTime(props.updateDateTime) !== null;
  return (
    <div
      data-testid="date-widget-editor-preview"
      style={{
        display: "flex",
        gap: "10px",
        alignItems: "flex-start",
        padding: "10px 12px",
        border: "1px dashed currentColor",
        borderRadius: "6px",
      }}
    >
      <span style={{ opacity: 0.6, lineHeight: 0, paddingTop: "1px" }}>
        <CalendarIcon />
      </span>
      <div>
        <DateWidget {...props} />
        <div style={{ fontSize: "0.85em", opacity: 0.65, marginTop: "4px" }}>
          {manual ? "Date saisie manuellement." : "Date automatique : création de la page."}{" "}
          {manualUpdate
            ? "Mise à jour saisie manuellement."
            : "Mise à jour automatique : dernière publication de la page."}{" "}
          Pour configurer le widget, sélectionnez-le et cliquez sur Modifier.
        </div>
      </div>
    </div>
  );
};
