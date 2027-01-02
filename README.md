# Nodeveil

![Python](https://img.shields.io/badge/Python-3776AB?style=flat-square&logo=python&logoColor=white) ![React](https://img.shields.io/badge/React-20232A?style=flat-square&logo=react&logoColor=white) ![Vite](https://img.shields.io/badge/Vite-646CFF?style=flat-square&logo=vite&logoColor=white)

## Overview

A defensive offline IoT-security observation workbench with local event analysis, traceable evidence and synthetic replay.

## Key components

- Device, finding, import and case-review pages.
- Dataset card, architecture and release-evidence documents.

## Project structure and technical reference

- [`package.json`](package.json)
- [`pyproject.toml`](pyproject.toml)
- [`apps/web/package.json`](apps/web/package.json)
- [`.github/workflows/ci.yml`](.github/workflows/ci.yml)
- [`apps/web/index.html`](apps/web/index.html)
- [`services/api/main.py`](services/api/main.py)
- [`docs/architecture.md`](docs/architecture.md)
- [`docs/dataset_card.md`](docs/dataset_card.md)
- [`docs/release_evidence.md`](docs/release_evidence.md)

## Local development

Use a development environment and review the repository's configuration templates before running the application. Configure only your own local values; never commit credentials or use production records.

```bash
npm install
npm run dev
```

## Validation commands

The following scripts are declared in the project manifests; this documentation review did not execute them or establish passing results.

- `package.json`: `build`, `typecheck`, `lint`
- `apps/web/package.json`: `build`, `typecheck`, `test`

## Scope and limitations

The hosted demo was retired on Vercel. Defensive simulation and observation only; do not scan or access networks without authorization.

## License

See the tracked [LICENSE](LICENSE) for terms.
