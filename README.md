# Dr. Navneet Kumar — academic website

A plain HTML/CSS/JS site with no build step, so GitHub Pages serves it as-is.

```
index.html            Home: profile, impact metrics, research themes, most-cited papers,
                      experience, education, projects, patents, honours, service, contact
publications.html     Full searchable list (filter by type, sort by citations, Cite / BibTeX / export .bib)
assets/js/data.js     ALL publications + Google Scholar metrics (the only file to edit for new papers)
assets/js/main.js     Theme toggle, menu, citation/BibTeX helpers
assets/css/style.css  Design (light + dark theme)
assets/img/           Profile photo and favicon
.nojekyll             Tells GitHub Pages to serve files untouched
```

## Deploy on GitHub Pages (about 5 minutes)

1. Sign in to GitHub and create a **new public repository**.
   - For the address `https://<username>.github.io/`, name the repository exactly `<username>.github.io`.
   - Any other name works too; the site will then live at `https://<username>.github.io/<repo-name>/`.
2. In the new repository click **Add file → Upload files**, drag in **everything inside this folder**
   (including the `assets` folder and the hidden `.nojekyll` file), and click **Commit changes**.
   `index.html` must sit at the top level of the repository, not inside a sub-folder.
3. Go to **Settings → Pages**. Under *Build and deployment* choose **Deploy from a branch**,
   branch **main**, folder **/ (root)**, then **Save**.
4. Wait a minute or two and open the URL shown on that page.

All links are relative, so the site works at either kind of address and also when `index.html` is opened directly from disk.

## Keeping it current

- **New paper:** add an entry to `PUBLICATIONS` in `assets/js/data.js` (copy an existing one). Set `selected: true` to also feature it on the home page.
- **New citation numbers:** update `SCHOLAR_METRICS` at the top of the same file (and the `c:` counts if you like). Every number on both pages reads from there.
- **CV download button (optional):** put a PDF named `cv.pdf` in the folder and add
  `<a class="btn" href="cv.pdf"><i class="fa-solid fa-file-pdf"></i> CV</a>` next to the other hero buttons in `index.html`.
- **Custom domain (optional):** Settings → Pages → Custom domain.

Personal details from the CV (personal email, date of birth, family names, blood group, mobile number and referees) are intentionally **not** published.
