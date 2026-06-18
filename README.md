# Anshul Angira — personal website (ready to deploy)

This folder is a complete, self-contained website. Every page is a single HTML
file with all fonts, styles, and scripts baked in — no build step, no
dependencies. Just upload it.

## Files
- `index.html` — Home
- `about.html` — About + skills
- `research.html` — Publications & ongoing work
- `projects.html` — Projects (with category filter)
- `experience.html` — Experience & education
- `contact.html` — Contact + message form
- `files/cv.pdf` — your CV (linked from the "Download CV" button)

Keep the `files/` folder next to the HTML files.

---

## Deploy on GitHub Pages (free)

1. Create a free account at github.com.
2. Make a new repository named **`anshulangira.github.io`**
   (use your exact GitHub username — this gives you the clean address
   `https://anshulangira.github.io`).
3. On the repo page: **Add file → Upload files**. Drag in everything from this
   folder, including the `files` folder. Commit.
4. Go to **Settings → Pages**. Under "Build and deployment", set
   **Source = Deploy from a branch**, **Branch = main**, **Folder = / (root)**.
   Save.
5. Wait ~1 minute, then open **https://anshulangira.github.io**. Done.

(Alternatives that work the same way with drag-and-drop: Netlify Drop —
app.netlify.com/drop — or Cloudflare Pages.)

---

## Editing later

- **Contact form:** make a free account at formspree.io and, in `contact.html`,
  replace `YOUR_FORM_ID` in the form's `action` with your form code.
- **GitHub / Google Scholar links & your photo:** these are marked as
  placeholders. The bundled HTML is minified and awkward to hand-edit, so the
  easiest path is to send me the links/photo and I'll regenerate the files for
  you. The editable source lives in the `.dc.html` files one level up.
