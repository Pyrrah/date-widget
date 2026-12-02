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

import { UiSchema } from "@rjsf/utils";
import { JSONSchema7 } from "json-schema";

/** Date et heure de publication saisies manuellement (ISO 8601, ex. 2026-11-30T14:03:00.000Z). */
export const PUBLICATION_DATETIME_ATTR = "publication-datetime";
/** Date et heure de mise à jour saisies manuellement (ISO 8601), à la place de la dernière publication. */
export const UPDATE_DATETIME_ATTR = "update-datetime";
/** Affichage : "date" (date uniquement, défaut) ou "datetime" (date et heure). */
export const DISPLAY_FORMAT_ATTR = "display-format";

/*
 * Pas de langue dans la configuration : elle suit la langue de la page
 * (`resolvePageLanguage`). `content-language` est un attribut de la
 * plateforme : ne pas le déclarer dans WIDGET_ATTRIBUTES, Studio pourrait
 * sinon proposer son propre champ de langue dans les paramètres du bloc.
 */

/**
 * Anciens attributs (versions précédentes du formulaire), plus proposés mais
 * toujours lus pour que les blocs déjà configurés gardent leur rendu :
 * date seule (AAAA-MM-JJ), heure seule (HH:MM), case « Afficher l'heure ».
 * Ils ne sont plus déclarés dans WIDGET_ATTRIBUTES (la doc Staffbase demande
 * que chaque attribut déclaré figure dans le formulaire) : Studio conserve
 * quand même les valeurs enregistrées sur la balise, qui restent lues.
 */
export const LEGACY_PUBLICATION_DATE_ATTR = "publication-date";
export const LEGACY_PUBLICATION_TIME_ATTR = "publication-time";
export const LEGACY_SHOW_TIME_ATTR = "show-time";

/** Attributs déclarés : exactement les champs du formulaire. */
export const WIDGET_ATTRIBUTES = [PUBLICATION_DATETIME_ATTR, UPDATE_DATETIME_ATTR, DISPLAY_FORMAT_ATTR];

/**
 * schema used for generation of the configuration dialog
 * see https://rjsf-team.github.io/react-jsonschema-form/docs/ for documentation
 *
 * Pas de `default` sur les dates : une valeur par défaut serait figée à
 * l'enregistrement du formulaire. Laissées vides, elles sont résolues à
 * l'affichage (création de la page, dernière publication).
 *
 * Pas de `format: "date-time"` : ajv exige alors un fuseau horaire, qu'un
 * sélecteur `datetime-local` ne fournit pas forcément. Le widget accepte les
 * deux formes (avec ou sans fuseau).
 */
export const configurationSchema: JSONSchema7 = {
  type: "object",
  properties: {
    [PUBLICATION_DATETIME_ATTR]: {
      type: "string",
      title: "Date de publication",
      description:
        "Remplace la date affichée dans « Publié le ». Si le champ est vide, la date de création de la page est utilisée.",
    },
    [UPDATE_DATETIME_ATTR]: {
      type: "string",
      title: "Date de mise à jour",
      description:
        "Remplace la date affichée dans « Mis à jour le ». Si le champ est vide, la date de dernière modification de la page est utilisée.",
    },
    [DISPLAY_FORMAT_ATTR]: {
      type: "string",
      title: "Affichage",
      description: "Définit le style d'affichage des dates de publication et de mise à jour.",
      oneOf: [
        { const: "date", title: "Date seule" },
        { const: "datetime", title: "Date et heure" },
      ],
      default: "date",
    },
  },
};

/**
 * schema to add more customization to the form's look and feel
 * @see https://rjsf-team.github.io/react-jsonschema-form/docs/api-reference/uiSchema
 */
export const uiSchema: UiSchema = {
  "ui:order": [PUBLICATION_DATETIME_ATTR, UPDATE_DATETIME_ATTR, DISPLAY_FORMAT_ATTR],
  [PUBLICATION_DATETIME_ATTR]: {
    "ui:widget": "datetime",
  },
  [UPDATE_DATETIME_ATTR]: {
    "ui:widget": "datetime",
  },
};
