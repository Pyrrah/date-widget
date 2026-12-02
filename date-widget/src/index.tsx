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

import React from "react";
import ReactDOM from "react-dom/client";

import { BlockFactory, BlockDefinition, ExternalBlockDefinition, BaseBlock } from "widget-sdk";
import { DateWidgetProps, DateWidget } from "./date-widget";
import { EditorPreview } from "./editor-preview";
import { applyThemeTypography, stripBlockDecoration } from "./platform-style";
import { resolvePageId, resolvePageLanguage } from "./installation-id";
import {
  configurationSchema,
  uiSchema,
  DISPLAY_FORMAT_ATTR,
  LEGACY_PUBLICATION_DATE_ATTR,
  LEGACY_PUBLICATION_TIME_ATTR,
  LEGACY_SHOW_TIME_ATTR,
  PUBLICATION_DATETIME_ATTR,
  UPDATE_DATETIME_ATTR,
  WIDGET_ATTRIBUTES,
} from "./configuration-schema";
import icon from "../resources/date-widget.svg";
import pkg from '../package.json'

/**
 * Define which attributes are handled by the widget. This should be also reflected in configuration schema
 */
const widgetAttributes: string[] = WIDGET_ATTRIBUTES;

/**
 * This factory creates the class which is registered with the tagname in the `custom element registry`
 * Gets the parental class and a set of helper utilities provided by the hosting application.
 */
const factory: BlockFactory = (BaseBlockClass, widgetApi) => {
  /**
   * Base de l'API : l'origine de la page affichée en priorité. L'appel part
   * avec les cookies de session, qui ne sont envoyés sans blocage CORS
   * qu'en même origine ; or `webUrl` du SDK peut désigner un autre domaine
   * que celui où l'app est servie (ex. *.staffbase.com vs *.staffbase.rocks).
   * `webUrl` ne sert que de repli.
   */
  const resolveApiBaseUrl = (): string | undefined => {
    if (window.location.origin && window.location.origin !== "null") {
      return window.location.origin;
    }
    try {
      return widgetApi.getBranchInformation().webUrl;
    } catch {
      return undefined;
    }
  };

  /**
   *  <date-widget message="world!"></date-widget>
   */
  return class DateWidgetBlock extends BaseBlockClass implements BaseBlock {
    private _root: ReactDOM.Root | null = null;
    private _container: HTMLElement | null = null;

    public constructor() {
      super();
    }

    private get props(): DateWidgetProps {
      return {
        pageId: resolvePageId(this),
        webUrl: resolveApiBaseUrl(),
        publicationDateTime: this.getAttribute(PUBLICATION_DATETIME_ATTR) ?? undefined,
        updateDateTime: this.getAttribute(UPDATE_DATETIME_ATTR) ?? undefined,
        pageLanguage: resolvePageLanguage(this),
        displayFormat: this.getAttribute(DISPLAY_FORMAT_ATTR) ?? undefined,
        // Blocs configurés avec les versions précédentes du formulaire
        publicationDate: this.getAttribute(LEGACY_PUBLICATION_DATE_ATTR) ?? undefined,
        publicationTime: this.getAttribute(LEGACY_PUBLICATION_TIME_ATTR) ?? undefined,
        showTime: this.getAttribute(LEGACY_SHOW_TIME_ATTR) ?? undefined,
      };
    }

    public renderBlock(container: HTMLElement): void {
      this.rootFor(container).render(<DateWidget {...this.props} />);
      this.applyPlatformStyle(container);
    }

    /**
     * Typographie et couleur du thème (variables CSS Staffbase), sans
     * bordure ni ombre. Le retrait de la décoration est réappliqué un peu
     * plus tard : la plateforme peut re-rendre le wrapper du bloc.
     */
    private applyPlatformStyle(container: HTMLElement): void {
      applyThemeTypography(container);
      const apply = (): void => {
        this.removeCardDecoration();
        stripBlockDecoration(this);
      };
      apply();
      for (const delay of [300, 1500]) {
        window.setTimeout(apply, delay);
      }
    }

    /**
     * Dans l'éditeur Studio : aperçu du rendu + invitation à ouvrir les
     * paramètres du bloc, à la place du bloc générique « Date Widget ».
     */
    public renderBlockInEditor(container: HTMLElement): void {
      this.rootFor(container).render(<EditorPreview {...this.props} />);
    }

    /** Racine React liée au conteneur fourni (recréée si la plateforme en change). */
    private rootFor(container: HTMLElement): ReactDOM.Root {
      if (!this._root || this._container !== container) {
        this._root?.unmount();
        this._root = ReactDOM.createRoot(container);
        this._container = container;
      }
      return this._root;
    }

    /**
     * La plateforme enveloppe le contenu de tout widget custom dans une carte
     * (div.widget-card : ombré, arrondis, fond, padding). Ce widget n'affiche
     * que des dates : on retire l'habillage de la carte qui nous entoure.
     * Override inline scopé à notre propre élément — si la plateforme change
     * sa structure, la carte réapparaît simplement (pas d'erreur).
     */
    private removeCardDecoration(): void {
      const card =
        this.querySelector<HTMLElement>(".widget-card") ?? this.shadowRoot?.querySelector<HTMLElement>(".widget-card") ?? null;
      if (!card) {
        return;
      }
      // !important : bat aussi une décoration posée en !important par la plateforme
      card.style.cssText =
        "box-shadow: none !important; border-width: 0 !important; outline: none !important; background-color: transparent !important; border-radius: 0px !important; padding: 0px !important; margin: 0px !important;";
    }

    /**
     * The observed attributes, where the widgets reacts on.
     */
    public static get observedAttributes(): string[] {
      return widgetAttributes;
    }

    /**
     * Callback invoked on every change of an observed attribute. Call the parental method before
     * applying own logic.
     */
    public attributeChangedCallback(...args: [string, string | undefined, string | undefined]): void {
      super.attributeChangedCallback.apply(this, args);
    }
  };
};

/** Nom du fichier d'icône publié à côté du bundle (racine du dépôt / GitHub Pages). */
export const ICON_FILE = "date-widget.svg";
/** URL publique de repli si l'URL du bundle n'est pas connue au chargement. */
export const DEFAULT_ICON_URL = `https://pyrrah.github.io/date-widget/${ICON_FILE}`;

/**
 * URL de l'icône donnée à Studio. Studio affiche son icône générique avec
 * l'image intégrée (data:…base64) : on lui donne une URL publique HTTPS,
 * seconde forme documentée par Staffbase (« iconUrl: 'https://…' »).
 * - bundle servi en HTTPS : l'icône publiée à côté du bundle (suit
 *   l'hébergement : GitHub Pages aujourd'hui, CDN demain) ;
 * - bundle en local (http://localhost, `npm start`) : l'image intégrée ;
 * - URL du bundle inconnue : l'URL publique par défaut.
 */
export const resolveIconUrl = (scriptSrc: string | null | undefined, embedded: string = icon): string => {
  if (scriptSrc) {
    try {
      const url = new URL(scriptSrc);
      if (url.protocol === "https:") {
        return new URL(ICON_FILE, url).href;
      }
      return embedded;
    } catch {
      // URL invalide : repli ci-dessous
    }
  }
  return DEFAULT_ICON_URL;
};

/**
 * The definition of the block, to let it successful register to the hosting application
 */
const blockDefinition: BlockDefinition = {
    name: "date-widget",
    factory: factory,
    attributes: widgetAttributes,
    blockLevel: 'block',
    configurationSchema: configurationSchema,
    uiSchema: uiSchema,
    label: 'Date Widget',
    // document.currentScript n'est connu que pendant l'exécution synchrone du bundle
    iconUrl: resolveIconUrl((document.currentScript as HTMLScriptElement | null)?.src)
};

/**
 * Wrapping definition, which defines meta informations about the block.
 */
const externalBlockDefinition: ExternalBlockDefinition = {
  blockDefinition,
  author: pkg.author,
  version: pkg.version
};

/**
 * This call is mandatory to register the block in the hosting application.
 */
window.defineBlock(externalBlockDefinition);
