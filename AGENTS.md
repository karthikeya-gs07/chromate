# Chromate

Mobile-first Progressive Web App (PWA). Phone only for now, not tablet or desktop yet. Runs on iOS Safari and Android Chrome, and can be installed to the home screen.

Also read before any work:
- `RULES.md`: coding, performance and responsive rules
- `DESIGN.md`: design and Figma workflow

## What the app does

A personal tool for Karthikeya to make Instagram stories from their own photos.

**Flow:** Landing → Story → **Templates** → the template's editor → **Buffer** → Download all
**Postcard flow:** Landing → Postcard → postcard editor → Download PDF

1. **Landing:** a full-width Postcard card on top, then Story (1080×1920) or Post. Post is on hold and shows a "Posts are coming soon" message.
2. **Templates page:** the story templates, listed in `STORY_TEMPLATES` in `src/lib/templates.ts`. Plain previews with just the name.
   - **Polaroid** (Figma node 1:9542): one photo and text below it.
   - **Focus** (Figma file bqGw6NCdpGJz9h6xe5MK29, node 14:2): full-width photo at the bottom, and the same photo 1.5× closer in the top box. Moving the bottom moves both; dragging or pinching the top fine-tunes only the top. Double-tap the top to make it follow the bottom again. The double text layout isn't in Figma: two columns lined up with the top box.
   - Editor: tap the gray box to pick a photo, small single/double pill, type straight into the template, drag/pinch/double-tap the photo, ↻ to change it, then **Download** or **Add to buffer**. The editor stays open after adding.
   - Batch (multi-photo grid) was removed by decision.
3. **Buffer:** a cart of finished stories, at most 10. The panel slides in from the right, and the button for it is at the top right of every screen.
   - Tap a story to re-open it ("Update buffer"). Tap ✕ to delete it.
   - **Download all** downloads every story at once, then empties the buffer. **Empty** clears it after a confirm.
   - It's stored in the app's private IndexedDB, only for the session. It's never sent anywhere, survives iOS killing the app in the background, and expires after 12h.
4. **Postcard** (Figma: portrait node 42:18522, landscape node 44:18557), for print. Layouts live in `LAYOUTS` in `src/lib/postcard.ts`. Code: `src/lib/postcard.ts`, `src/screens/PostcardEditor.tsx`, `src/lib/exportPostcard.ts`.
   - Portrait 4×6 in or landscape 6×4 in (switch at the top right of the editor), at 300 DPI, plus 2.5 mm bleed on every side. Background #F2F1D8. Switching keeps the photos and text and resets positions.
   - Colour photo size: Photo → Size slider (40% up to as big as the background allows), always centred on the background. The icon and the landscape place chip follow it.
   - Two photos: the background is black and white by default, with a Black & white / Colour switch in Adjust. Adjust also has exposure, shadows and highlights, which only change the background (in colour they keep the hues). The colour photo sits on top. Both photos move freely (gaps show the paper or the background, as in the PDF), with pinch and double-tap. Drag, pinch and double-tap both.
   - Text is always Nohemi (`public/fonts/Nohemi-Medium/Bold`). Title is white and bold, can be dragged anywhere, with size and left/centre/right (icons). Place chip (pin + white text) sits bottom-left or bottom-right of the background (portrait) or of the colour photo (landscape). Year is left-aligned on the left, city is uppercase and right-aligned on the right.
   - Icon: Figma's icon for each layout by default (portrait wave, landscape sea-and-sun), centred on any of the colour photo's four corners (Icon panel: four corner icons in a row; top right by default). Paste an Iconoir SVG link (e.g. jsDelivr or raw GitHub) or the SVG code, and it's recoloured white. It's kept for the session.
   - One postcard at a time, no buffer. **Download PDF** gives one page with Trim and Bleed boxes, RGB, made by our own PDF writer (`src/lib/pdf.ts`, no library).
5. **Coming later:** templates with several photo boxes (gray boxes = photo slots). The user gives the specs for each template.

**Rules:**
- **Font:** Google Sans, self-hosted (`public/fonts/GoogleSans-latin.woff2`), for the app and the story text. Postcards use Nohemi.
- **Wording:** always "Download", never "Save".
- **No server:** no accounts, no backend. Everything runs on the phone, and only the buffer is kept temporarily, in the app's IndexedDB.
- **Leave warning:** warn before you leave or refresh if there's work that hasn't been downloaded.
- **Templates are data:** so new ones can be added without rewriting the app.

## How we talk

- Keep answers short, clear and crisp. Use simple language.
- No long explanations unless asked.
- Use bullet points over paragraphs.
- Only ask what's necessary.

## How we work (every request)

1. **Read first.** Go through everything the user shares (text, Figma, files) in detail before doing anything.
2. **Ask, then build.** Before executing, reply with a short list of:
   - Questions: only what's unclear or blocking
   - Suggestions: improvements to the request, if any
3. **Wait** for the user's answers, then execute.
4. **Verify.** Check the result in the browser at phone sizes before saying it's done.
5. **Report briefly.** Say what changed, in 2–4 lines.

Skip step 2 only for tiny, unambiguous changes (typo, color tweak).

## Pushing and deploying

- **Never `git push` or deploy unless the user asks in that message.** A push to `main` goes live on Vercel automatically.
- Committing locally is fine. When work is ready, say "Ready to push" and wait.

## Stack and hosting

- Repo: Git on GitHub
- Hosting: Vercel (auto-deploy from `main`, preview deploys for branches)
- App stack: see `RULES.md`

## Models and dependencies

When the user describes a feature that needs an extra library or model, list what to install and why before installing it. Keep the bundle small.

## Project status

- [x] Project brief from the user
- [x] Stack set up: React, Vite, TypeScript, Tailwind v4, vite-plugin-pwa
- [x] Phone-only gate, with QR code and Copy link
- [x] Google Sans font in `public/fonts` (replaced Nohemi)
- [x] Local Git repo
- [x] Live at https://chromate-five.vercel.app, from the private repo github.com/karthikeya-gs07/chromate
- [x] Vercel auto-deploy from GitHub. Pushing to `main` deploys to production.
- [x] Figma MCP connected
- [x] Landing screen from Figma, node 1:2
- [x] Grid screen from Figma, node 1:2131, with Add more
- [x] Story template from Figma, node 1:9542, lives in `src/lib/templates.ts`
- [ ] Post template, on hold for v1. The Post card shows a "Posts are coming soon" message.
- [x] Delete (✕ on each tile). No reorder, by decision.
- [x] Expanded view from Figma, node 1:5852: single/double toggle, typing straight into the text area with zoom
- [ ] Swipe between photos in the expanded view
- [x] Templates page, single-photo editor and buffer side panel (branch `templates-and-buffer`)
- [x] Double layout from Figma, node 1:9537
- [x] Close-up template from Figma, node 14:2 (branch `closeup-template`)
- [x] Postcard (portrait, print PDF) from Figma, node 42:18522 (branch `postcard`)
- [x] Postcard, landscape, from Figma node 44:18557

Dev server: `npx vite --port 5173 --host`
