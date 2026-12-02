# INT-00R.3 — Ancestry contributor

Baseline `1d44c48bc82b5ac8850b2d7b6b3dfc8ee58e619e`. `origin/feature/notifications-and-jobs` tip `1083a09602762aafc2764ae51eb1660c23a0937f`, VKhamNguyen, merge-base `c85d8a4b417faab7f7f59270e771a23a214e76d1`. Tip chưa reachable từ baseline. Sáu commit chưa reachable gồm `af8fa27`, `a8ffb9d`, `82d5012`, `63ef728`, `aeb1dae`, `1083a09`.

Diff từ merge-base chạm Auth, Friends, Social, Duo, Challenge, cron, bootstrap, dependencies và EventBus. Do đó hoãn normal merge đến INT-01E, khi các hunk và hành vi được đối chiếu với baseline 15 migrations cùng Track Social. Khi merge, dùng merge commit thông thường, reconcile từng file chức năng và chạy đầy đủ regression. Không coi các phần đã port tương đương ancestry.

Các tip remote đọc ngày 01/12/2026 gồm `api_fe_be 5e21e2aca4227abe97d5e1e0d91f4d23cb8ad6c6`, `be_api_social 632a0343ae570e856f6fe8c60bb050a5c829e630`, `feature/ai-and-smart-engagement 6f3b7ef22b3a3c36fd90db20dcb0f9d9e5058764`, `feat/duo-social-audio 57a72e3525c08ae8b62f8e8e1088d83e6785291b`. Merge-base tương ứng với baseline là `e1df29bd10c362074b4b8725c807cf2ad3d4b7ec` cho api_fe_be và `4975c85e7da6d32630f6e34c19ce0bcbf4585e2e` cho ba ref còn lại. api_fe_be, be_api_social và duo có phần giao với Track Social.
