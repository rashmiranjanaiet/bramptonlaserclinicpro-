# Brampton Laser Clinic

An interactive clinic tour built with React, Three.js, React Three Fiber and Vite. Visitors can enter the 3D hallway, open a treatment guide, and scroll past the footer to return to the tour.

## Run locally

Use Node.js 22.12 or later and npm.

```sh
npm ci
npm run dev -- --host 127.0.0.1 --port 1234
```

Open [the entrance](http://127.0.0.1:1234/), [the treatment gallery](http://127.0.0.1:1234/gallery) or [the treatment guides](http://127.0.0.1:1234/treatments).

## Production preview

```sh
npm run build
npm run preview
```

Serve the contents of `dist/` at the site root. Configure the host to serve `index.html` for client-side routes that do not match a file.

## Editing the clinic

- `src/config/` holds the treatment catalogue, clinic links, published prices and study references.
- `src/components/canvas/` contains the entrance, hallway and rooms.
- `src/components/canvas/rooms/Gallery/rooftop.scss` controls the white fade around the photos. The nine photos share a 3 × 3 image in `public/textures/gallery/rooftop/services.webp`.
- `public/clinic-icon.png` supplies the tab icon. The welcome artwork is in `public/images/clinic/welcome.webp`.

The tour runs without API keys. Analytics is optional and uses `VITE_POSTHOG_KEY` and `VITE_POSTHOG_HOST` when configured.

## Adaptive media

The site chooses one media version per visit. It uses compact files for data saving, 3G or slower links, and speeds up to 5 Mbps. The choice uses browser connection information and the measured transfer time of the initial JavaScript file. With no usable speed information it defaults to compact. No separate speed test runs.

Place a compact image or video in `src/media-lite/` at the same relative path as its counterpart in `public/`. Keep image dimensions and transparency consistent for 3D texture coordinates. Use `mediaUrl('/path/to/file.webp')` from `src/config/media.js` for both preload and display. Files without a compact version use their public URL. Vite bundles both sizes and the browser fetches the selected version on demand.

The entrance loads the surfaces visible through the glass first. Opening the doors starts loading the artwork, side passages and spatial sound effects. Each group loads independently.

Study galleries use full-dimension AVIF photos. Keep their filenames in sync with `src/config/clinicalStudies.json` and `src/config/galleryTreatments.json`. Six studies have compressed embedded images for web viewing. Use the [original PDFs](https://github.com/rashmiranjanaiet/bramptonlaserclinicpro/tree/040c8c7/public/clinical-studies/pdf) for high-resolution print work.

Run `node --test tests/media.test.mjs` to check media references, study photo decoding, image dimensions and network selection. The original source media is available in Git at `e01a52e`.
