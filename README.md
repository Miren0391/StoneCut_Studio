# Stone Designer

A tool for designing rhinestone (hotfix stone) templates for garments. It places every stone at true size and exports a DXF file in millimetres for a cutting plotter. The screen and the guide are available in Gujarati and English.

**ગુજરાતી:** કપડા પર લગાડવાના સ્ટોનની ડિઝાઇન બનાવવાનું ટૂલ. ડિઝાઇન આપો, સ્ટોન આપોઆપ ગોઠવાય અને કટર માટે mm માપમાં DXF ફાઇલ બને.

## Features

- Shapes, text in any installed font (Gujarati included), SVG import, and freehand drawing
- Designs from a photo or logo, matched to 28 stone colours
- Stone sizes SS6 to SS30, with an adjustable gap and hole size
- Join, cut, intersect and exclude shapes
- Warnings for touching stones and stones off the sheet
- Garment preview, stone count, cost estimate and printable work order
- DXF export as one file, or one file per size and colour in a ZIP

## Run it

There is nothing to install for the desktop version. Localhost needs [Node.js](https://nodejs.org).

| Where | How |
| --- | --- |
| Windows desktop | Double-click `Stone Designer.bat`. Works offline. |
| Localhost | `npm run dev`, then open <http://localhost:5178> |
| Website | Import this repository at [vercel.com/new](https://vercel.com/new) and press Deploy. `vercel.json` has the settings. |

On phones and tablets use the website. It needs Chrome 60, Edge 79, Firefox 55, Safari or iOS 11.3, or anything newer.

All three use the same `app/` folder. Designs stay on your computer; nothing is uploaded.

## Use it

1. Add a shape, text or photo.
2. Choose where stones go, their size, colour and gap.
3. Press **Export DXF** and open the file in your cutter software with the unit set to **mm**.

Before real work, cut a test sheet from `test-sheets/` to find the hole size that fits your stones, and enter it under **Hole size**. The full steps are in the PDF from the **Download Guide** button.

## Development

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the local server |
| `npm test` | Runs the tests |
| `npm run check:screens` | Checks 18 screen sizes, touch, and a simulated old browser (needs Edge on Windows) |
| `npm run guide` | Rebuilds the PDF guides (needs Microsoft Edge on Windows) |

| Path | Contents |
| --- | --- |
| `app/engine.js` | Geometry, stone placement, colour matching, DXF and ZIP |
| `app/app.js` | Canvas, editing and panels |
| `app/photo.js`, `app/output.js` | Photo import; export, garment preview, work order |
| `app/compat.js` | Support for older browsers |
| `app/ui.js` | Icons, start card and quick buttons |
| `app/i18n.js` | Gujarati and English text |
| `tools/` | Guide text and PDF builder |
