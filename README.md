Pyrrah/date-widget 📅
=====================

[![Software License][ico-license]](LICENSE)
[![Total Contributors][ico-contributors]][link-contributors]

This Staffbase widget displays the publication date and the last update date of a page.

Requirements
------------

* A [Staffbase][link-staffbase] instance with Staffbase Studio
* Permission to install a custom widget in Studio

Installation
------------

  1. In Staffbase Studio, install a custom widget with the following URL:

  ```
  https://pyrrah.github.io/date-widget/staffbase.date-widget.js
  ```

  2. Open a Page in the editor, insert the **Date Widget** block, then publish the Page.

> [!NOTE]
> In the editor, Studio shows a generic illustration for all custom widgets.
> The widget is displayed on the published Page.

Configuration
-------------

To configure the widget, select it in the editor and click **Edit**:

- `Date de publication` (publication date): replaces the date shown in "Published". If empty, the Page's creation date (`createdAt` in the Pages API) is used.
- `Date de mise à jour` (update date): replaces the date shown in "Updated". If empty, the Page's last publication (`publishedAt` in the Pages API) is used. An entered date stays fixed, even if the Page is published again.
- `Affichage` (display): *Date seule* (date only, default) or *Date et heure* (date and time).

The language is not configurable: the text is in French if the Page is in French, in English otherwise.

> [!NOTE]
> "Updated" only appears if its date is at least one minute after the date shown in "Published".
>
> If the Pages API fails and no date is entered, the widget shows nothing rather than a wrong date. If both dates are entered, the widget does not call the Pages API.

Appearance
----------

The widget uses the **Paragraph** typography of your Staffbase theme: font, size, weight and line height. It is displayed without border or shadow, like any text of the Page.

To change its appearance, edit the **Paragraph** typography in the Staffbase typography settings. The change also applies to every paragraph of the app.

Development
-----------

This section is only for the person who maintains the widget. It requires Node.js 22 (Staffbase requires Node.js 20 or higher and npm 9 or higher).

  1. Install the dependencies, then run the tests:

  ```
  cd date-widget
  npm install
  npm test
  ```

  2. Build the widget, then copy the files to the root of the repository:

  ```
  npm run build
  cd ..
  cp date-widget/dist/staffbase.date-widget.js* .
  cp date-widget/resources/date-widget.svg .
  ```

  3. Push to `main`: GitHub Pages publishes the new version at the same URL within about a minute.

> [!IMPORTANT]
> Browsers keep the previous version for up to 10 minutes. If the configuration form or the icon changed, reinstall the widget in Studio.

For more information, see the [Staffbase custom widget documentation][link-staffbase-docs].

Credits
-------

- [Pierre-Yves Dick][link-author]
- [All Contributors][link-contributors]

License
-------

Apache License 2.0. Please see the [License File](LICENSE) and the [NOTICE](NOTICE) file for more information.

[ico-license]: https://img.shields.io/badge/license-Apache%202.0-blue.svg?style=flat-square
[ico-contributors]: https://img.shields.io/github/contributors/Pyrrah/date-widget?style=flat-square

[link-author]: https://github.com/Pyrrah
[link-contributors]: ../../graphs/contributors?all=1
[link-staffbase]: https://staffbase.com
[link-staffbase-docs]: https://developers.staffbase.com/frameworks/customwidget-development
