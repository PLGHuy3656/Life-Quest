# INT-01E — Runtime Resource Report

## QA Real-NiFi Runtime Measurement (`verify_runtime_e2e.py`)
- `lifequest-int01e-qa-nifi-1` (`apache/nifi:2.13.0`, `mem_limit: 2g`, JVM Heap `512m–1g`):
  - **CPU:** `6.02%`
  - **RAM:** `1.038 GiB / 2 GiB` (`51.90%`)

## Live Primary MERGE-04 Measurement (`docker stats --no-stream`)
| Container | Status | CPU | Memory Usage / Limit | Memory % |
| :--- | :---: | :---: | :---: | :---: |
| `lifequest-primary-postgres-1` | `healthy` | `7.76%` | `37.21 MiB / 6.674 GiB` | `0.54%` |
| `lifequest-primary-backend-1` | `healthy` | `0.45%` | `149.1 MiB / 6.674 GiB` | `2.18%` |
| `lifequest-primary-frontend-1` | `healthy` | `0.00%` | `19.19 MiB / 6.674 GiB` | `0.28%` |
| `lifequest-primary-pgadmin-1` | `running` | `0.08%` | `266.0 MiB / 6.674 GiB` | `3.89%` |
| `lifequest-primary-nifi-1` | `healthy` | `12.41%` | `1.085 GiB / 2.000 GiB` | `54.27%` |
| **Total Primary Stack** | **5/5 Active** | — | **~1.55 GiB** | **Well within host RAM budget** |

## Isolation Verification
- QA PostgreSQL (`lifequest-codex-qa-postgres-1`) and QA NiFi (`lifequest-int01e-qa-nifi-1`) are **STOPPED**.
- Legacy PoC volumes (`lifequest-anti-nifi_*`) are **preserved untouched**; Primary uses dedicated `primary_nifi_*` volumes.
