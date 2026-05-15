# GitHub Upload Notes: China Butterfly Observation Platform

## Public Positioning

Recommended repository name:

```text
china-butterfly-observation-platform
```

Suggested description:

```text
Next.js and Prisma platform prototype for China butterfly taxonomy, distributions, and observation records.
```

## Similar-Project Lessons Applied

Public biodiversity-data platforms are strongest when they make four things explicit:

- Data provenance and source licenses.
- A small demo dataset that can run without private/raw bulk files.
- Import scripts that are reproducible and clearly ordered.
- A clean separation between generated reports, raw downloads, and application source.

This candidate keeps the app, schema, import scripts, templates, generated demo CSVs, and data-quality reports. It excludes `.env`, `node_modules`, `.next`, raw GBIF downloads, local databases, uploads, and runtime logs.

## Upload Checklist

- Confirm `.env` is not present.
- Confirm `node_modules/` and `.next/` are not present.
- Keep `data/raw/`, large GBIF exports, and uploaded media out of Git.
- Keep `data/templates/`, `data/generated/`, and lightweight `data/reports/` if you want the repository to demonstrate the pipeline.
- Run `npm install`, `npm run db:generate`, and `npm run build` before tagging a release.

## Suggested First Commit

```powershell
git init
git add .
git commit -m "Package China butterfly observation platform"
```

