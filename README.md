# Only Bridges

A map and directory of every bridge in the United States, with historic bridges highlighted, featured American bridges, and a world catalogue of bridges outside the U.S.

Live at https://onlybridges.tenshisystems.com/, published by the Tenshi CMS (cms.tenshisystems.com). This repository holds the site's logo, the template add-on files (`cms/bridges.css`, `cms/bridges.js`) and the script that installs the logo in the CMS.

The live site is already published from the CMS. The original full site-builder script was not in a public repository; `cms/bridges.css` and `cms/bridges.js` were taken from the live template and updated so a later rebuild that concatenates them after the Atlas template will keep the logo.

## Logo

The header logo is a white "ONLY BRIDGES" wordmark beside a cable-stayed bridge badge. It is meant for a dark header. Files are in `img/brand/`.

- Header and mobile menu background: `#1E2430` (white on that colour is 15.55:1 contrast).
- Alt text: "Only Bridges".
- The tab icon is `img/brand/icon-512.png`, stored for the template as `img/brand/favicon.svg`.

To set it on the live CMS site, sign in at https://cms.tenshisystems.com, open the browser console (not a server terminal), and paste:

    window.OBL = { raw: "https://raw.githubusercontent.com/jcali0351/onlybridges/<commit>/", deploy: true };
    eval(await (await fetch(OBL.raw + "tools/cms_logo.js")).text());

It is done when `OBL_DONE` is `true`. Omit `deploy: true` to write the CMS without publishing. The installer finds the site by the `onlybridges` subdomain and will not create a site. It is safe to run twice.

A later full rebuild should keep using `cms/bridges.css` and `cms/bridges.js` from this branch so the logo, the dark header and the favicon are not reverted.
