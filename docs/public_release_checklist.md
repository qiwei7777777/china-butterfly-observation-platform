# Public Release Checklist

## Must Not Be Included

- `.env`, `.env.local`, local database files, logs, and cache folders.
- `node_modules/`, `.next/`, `dist/`, coverage output.
- Raw GBIF downloads and unreviewed bulk source exports.
- Uploaded media and private observation attachments.

## Should Be Included

- `prisma/schema.prisma` and migrations.
- `data/templates/` CSV examples.
- Small generated/demo CSVs if their source and license are documented.
- Import scripts and pipeline docs.
- README sections for local PostgreSQL setup and data provenance.

## Quick Scan

```powershell
Get-ChildItem -Recurse -Force |
  Where-Object {
    $_.FullName -match '\\(node_modules|\.next|data\\raw|uploads)\\' -or
    $_.Name -match '^\.env$|\.sqlite$|\.db$|\.log$'
  } |
  Select-Object FullName,Length
```

