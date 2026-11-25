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
   (including the `assets`, `tools` and `.github` folders and the hidden `.nojekyll` file), and click **Commit changes**.
   `index.html` must sit at the top level of the repository, not inside a sub-folder.
3. Go to **Settings → Pages**. Under *Build and deployment* choose **Source: GitHub Actions**
   (the included `deploy.yml` publishes the site on every push to `main`).
4. Wait a minute or two and open the URL shown on that page.

All links are relative, so the site works at either kind of address and also when `index.html` is opened directly from disk.

## Automatic citation updates

`scholar.json` holds the latest Google Scholar numbers. Both pages read it on load and update every
citation figure from it: totals, h-index, i10-index, the per-year chart and each paper's count.
`assets/js/data.js` stays the fallback, and it is also where the list of publications lives.

`.github/workflows/update-scholar.yml` runs `tools/update_scholar.py` every day at 02:23 UTC (07:53 IST).
When the numbers change, it commits `scholar.json` and redeploys the site with `.github/workflows/deploy.yml`.
You can also run it by hand from the **Actions** tab ("Update Google Scholar metrics" → Run workflow).

One-time setup in the repository:
1. **Settings → Pages → Build and deployment → Source: GitHub Actions.**
2. **Settings → Actions → General → Workflow permissions: Read and write permissions.**
3. **Settings → Secrets and variables → Actions → New repository secret** named `SERPAPI_KEY`, with a free key
   from https://serpapi.com. Google Scholar blocks GitHub's servers, so without this key the job keeps the last numbers.

## Keeping it current

- **New paper:** add an entry to `PUBLICATIONS` in `assets/js/data.js` (copy an existing one). Set `selected: true` to also feature it on the home page.
- **Citation numbers:** updated automatically (see above). To update by hand, run `python3 tools/update_scholar.py`, or edit `SCHOLAR_METRICS` in `assets/js/data.js`.
- **CV download button (optional):** put a PDF named `cv.pdf` in the folder and add
  `<a class="btn" href="cv.pdf"><i class="fa-solid fa-file-pdf"></i> CV</a>` next to the other hero buttons in `index.html`.
- **Custom domain (optional):** Settings → Pages → Custom domain.

Personal details from the CV (personal email, date of birth, family names, blood group, mobile number and referees) are intentionally **not** published.
