# LifeQuest — Ledger commit contributors

So với origin/develop. Behind/Ahead theo thứ tự target/source. Danh sách commit dưới mỗi ref dùng ancestry thực, có thể trùng nếu nhánh cùng tổ tiên. Tên là tác giả Git, chưa suy ra người phụ trách. SHA gốc của bản port Friends là 5e21e2a và phần backend d21f7b1. Phần port local không làm các commit nguồn reachable.

| Ref | Head | Merge base | Behind / Ahead | Tác giả HEAD |
| --- | --- | --- | --- | --- |
| origin/api_fe_be | 5e21e2aca4227abe97d5e1e0d91f4d23cb8ad6c6 | e1df29bd10c362074b4b8725c807cf2ad3d4b7ec | 0 / 2 | Huynh Van Kha |
| origin/be_api_social | 632a0343ae570e856f6fe8c60bb050a5c829e630 | 4975c85e7da6d32630f6e34c19ce0bcbf4585e2e | 27 / 13 | VKhamNguyen |
| origin/develop | e1df29bd10c362074b4b8725c807cf2ad3d4b7ec | e1df29bd10c362074b4b8725c807cf2ad3d4b7ec | 0 / 0 | Foxber3656 |
| origin/feature/ai-and-smart-engagement | 6f3b7ef22b3a3c36fd90db20dcb0f9d9e5058764 | 4975c85e7da6d32630f6e34c19ce0bcbf4585e2e | 27 / 8 | VKhamNguyen |
| origin/feature/demo-mobile-ui | 3e732317da820ce67a4c9845a2f66ed19ce358f1 | b53da117069941bb4ab75542aca2fded054bbb3e | 78 / 1 | LGH206 |
| origin/feature/friends-and-social | 20a9b595186e5ec0d2f45ac34fe2be66152fbf60 | f7a34387ad6d0895a7b482058a5a28c7638d1036 | 51 / 13 | VKhamNguyen |
| origin/feature/mobile-ui | 6f06cd680a6e2be84151b2d225b131bdd6c11d20 | 4975c85e7da6d32630f6e34c19ce0bcbf4585e2e | 27 / 43 | LGH206 |
| origin/feature/notifications-and-jobs | 1083a09602762aafc2764ae51eb1660c23a0937f | c85d8a4b417faab7f7f59270e771a23a214e76d1 | 37 / 6 | VKhamNguyen |
| origin/feature/streaks-duos-challenges | 2f783858e5f59b12017f45d94e1c57e13cc6753f | bf9b53ff06006446b7daf121b1bb5fefae548092 | 42 / 23 | VKhamNguyen |
| origin/feature/tv4-frontend | 2522672f4d394475c4d04e383e64e2d6b7060804 | 2522672f4d394475c4d04e383e64e2d6b7060804 | 37 / 0 | Foxber3656 |
| origin/feature/tv4-mascot-fox-v2 | ce394a689f94fbe78f180372dfe836b8c510eba1 | 30b681d0edce9d69bfe8782305350c46513a78c8 | 56 / 6 | Foxber3656 |
| origin/fix/FE | ed0ce0233c156608252303951d377cb70666075d | ed0ce0233c156608252303951d377cb70666075d | 16 / 0 | Foxber3656 |
| origin/fix/backend-pr-blockers | bf87e5e10b6aa69c182b7531afef7685a41d06f9 | bf87e5e10b6aa69c182b7531afef7685a41d06f9 | 28 / 0 | Foxber3656 |
| origin/main | eebb91325ea724f458979db9f6618cbe275d1d2f | 4975c85e7da6d32630f6e34c19ce0bcbf4585e2e | 27 / 1 | Phạm Lê Gia Huy |

## origin/api_fe_be

- 5e21e2aca4227abe97d5e1e0d91f4d23cb8ad6c6 Huynh Van Kha — feat(front-end): api BE & FE
- d21f7b11b6048e1c059c845c1d410f1871fd090b Huynh Van Kha — feat(backend): api backend & frontend

## origin/be_api_social

- 632a0343ae570e856f6fe8c60bb050a5c829e630 VKhamNguyen — fix(backend): export questExecutionsRoute in executionsRoute.js
- 9f29c563cfbde46c3748586c5b5ad408ad81e0cb VKhamNguyen — fix(prisma): remove duplicate 20261125054500 migration superseded by 20261126093728
- 06d3caa3f68cf1cbcb73775b6474100ddbd2760b VKhamNguyen — docs: update MERGE_AI_SOCIAL_REALTIME_NOTES for be_api_social
- 6bb3d4b685ef2cc165a6bc1a417cdb674d5c707d VKhamNguyen — feat(frontend): sync live API, Socket.IO, AI Studio, Memories Cinema, and Duo flow onto FE19E
- 7cdcc43512e417b2e5a262852233359d76f67534 VKhamNguyen — feat(backend): sync media, realtime messaging, duo proofs, streak lock, and Docker on develop base
- 6f3b7ef22b3a3c36fd90db20dcb0f9d9e5058764 VKhamNguyen — docs: finalize PR #29 notes and fix backend Dockerfile prisma generate on main
- 80810fc4e7f217544b75831c19188ccfa958b12d VKhamNguyen — feat(frontend): add standalone AI pipeline client, offline fallback, and /ai-api proxy
- da5b7b23db962f883c5e8cf1c9b97518a7d90a31 VKhamNguyen — chore(docker): add 2-step Docker Compose setup for postgres, ai-pipeline, and backend
- ebf137bb65fd8883a53e392f5a04ce0ac323f022 VKhamNguyen — feat(ai-pipeline): finalize smart engagement, social matching, memories collage, and proof review engines
- ae2de545c97ed3170ccabd6e8a6aab21bbc8f1fd VKhamNguyen — test(ai-pipeline): add unit/integration test suites, quality benchmark, and API documentation
- e79d9b694c20e8552ab0f6301844847e8fc6f410 VKhamNguyen — feat(ai-pipeline): implement RESTful AI services for companion chat, proof verification, roadmaps, daily alarms, and smart engagement
- bbff82a2ed365f7a601a86a8a60ce34777661710 VKhamNguyen — feat(ai-pipeline): scaffold core service, AI env config, LLM multimodal/embedding client, and LifeQuest knowledge base
- eebb91325ea724f458979db9f6618cbe275d1d2f Phạm Lê Gia Huy — Merge pull request #22 from PLGHuy3656/fix/FE

## origin/develop

HEAD reachable từ develop.

## origin/feature/ai-and-smart-engagement

- 6f3b7ef22b3a3c36fd90db20dcb0f9d9e5058764 VKhamNguyen — docs: finalize PR #29 notes and fix backend Dockerfile prisma generate on main
- 80810fc4e7f217544b75831c19188ccfa958b12d VKhamNguyen — feat(frontend): add standalone AI pipeline client, offline fallback, and /ai-api proxy
- da5b7b23db962f883c5e8cf1c9b97518a7d90a31 VKhamNguyen — chore(docker): add 2-step Docker Compose setup for postgres, ai-pipeline, and backend
- ebf137bb65fd8883a53e392f5a04ce0ac323f022 VKhamNguyen — feat(ai-pipeline): finalize smart engagement, social matching, memories collage, and proof review engines
- ae2de545c97ed3170ccabd6e8a6aab21bbc8f1fd VKhamNguyen — test(ai-pipeline): add unit/integration test suites, quality benchmark, and API documentation
- e79d9b694c20e8552ab0f6301844847e8fc6f410 VKhamNguyen — feat(ai-pipeline): implement RESTful AI services for companion chat, proof verification, roadmaps, daily alarms, and smart engagement
- bbff82a2ed365f7a601a86a8a60ce34777661710 VKhamNguyen — feat(ai-pipeline): scaffold core service, AI env config, LLM multimodal/embedding client, and LifeQuest knowledge base
- eebb91325ea724f458979db9f6618cbe275d1d2f Phạm Lê Gia Huy — Merge pull request #22 from PLGHuy3656/fix/FE

## origin/feature/demo-mobile-ui

- 3e732317da820ce67a4c9845a2f66ed19ce358f1 LGH206 — feat(mobile): demo giao dien mobile Life-Quest RPG Goal Tracker

## origin/feature/friends-and-social

- 20a9b595186e5ec0d2f45ac34fe2be66152fbf60 VKhamNguyen — chore: ignore package-lock.json across project
- 5cf26a55159150da3c8e825992dcea460042b3bb VKhamNguyen — chore: update build distribution and frontend dependencies
- 1d01df9f13c0e8a1bb6532ddec5414048488c3f6 VKhamNguyen — feat(api): integrate friends/social/mascot routes with discovery endpoint and api documentation
- 8d6fe53af7a3335cbbf0baa828ca5c8396c37aea VKhamNguyen — feat(mascot): implement mascot behavior, cosmetics, actions, placement dialogs, and tier entitlement
- ae429e78f6b9fd2586d436dba8843935307e59b2 VKhamNguyen — feat(social): implement modular monolith for friends and social feed modules
- 5d341f29d823669815bbf0f77299bfdf785f8736 VKhamNguyen — feat(backend): setup db schema, migrations, events, entitlement utils and express 5 validation
- 57beb3ae30911de418c90083fc1f85dc79b5b12b VKhamNguyen — docs: add comprehensive Life-Quest project description and system documentation
- 49ea59eff994c2898b528546c054c5d906007e19 VKhamNguyen — Merge branch 'feature/tv4-mascot-fox-v2' of https://github.com/PLGHuy3656/Life-Quest into feature/friends-and-social
- b78e90fb57427a6cd83ccf0b87d1075f6265cb85 Foxber3656 — docs(mascot): add Gate F/G1 validation reports, scripts, and runtime contracts
- c26afcdfc50b6dc4590221a5f30b1d98182dfbc8 Foxber3656 — feat(mascot): add G1 quest reward/streak animation module and test harness
- 436bbd2d8dd0a705c0e75568e3396d23de2c1cbe Foxber3656 — feat(mascot): add Gate F companion sandbox runtime and web previews
- 21eef9a22735a4759cc6e997bcac87a3d6d5dba4 Foxber3656 — feat(mascot): add core E1/E2 animations and exported GLBs
- b217d4577d7e91e7ec4d802e835e54193690910f Foxber3656 — feat(mascot): add Fox V2 model, D1.1 rig, and Blender asset pipeline

## origin/feature/mobile-ui

- 6f06cd680a6e2be84151b2d225b131bdd6c11d20 LGH206 — style(nav): hide center Fox-eared (+) orb on Dashboard only
- 67803a7025cf526dc46c308c496494da400e4ef3 LGH206 — style(nav): keep center Fox-eared (+) orb always visible on Trang chu
- cb681bc94d9b53d4c0d981e99a023e02f3a9e1d6 LGH206 — style(topbar): sync cute Fox avatar + username + star XP pill across all pages
- bc4d7411ad0fd1719cfc92a1badfb271d7f90f15 LGH206 — style(dashboard): redesign Level badge into cute Fox avatar + username + star XP progress pill
- 53f2ba767ff7b8fcd420edb7304d92a65da12532 LGH206 — feat(dashboard): add upward popover menu for Task/Habit/Quest selector
- 7f57052e6204d8ec8fecfba1ea406a9155275650 LGH206 — feat(nav,dashboard): hide center Fox (+) orb on Dashboard and restore official Web SVG room backdrop
- 200c56cbded268ac92f359df615ba132b27b9cd6 LGH206 — style(dashboard): split Home screen into two distinct Web-matched cards (Fox Room card + Quick Composer card)
- cc975115b4e599d02e47a4ae8f28216a0f4730b1 LGH206 — style(dashboard): upgrade Home screen background to bespoke 3D LifeQuest warm study room
- e4a2eca02cf142a03ede9f42cbaa6a528e071095 LGH206 — feat(dashboard): add Web-style soft stat pills and quick task composer card below Fox
- b64fa45fba2b831b3865bffd1f279a3984a4e324 LGH206 — style(dashboard): use official LifeQuest Web cozy study-room SVG backdrop on Home screen
- a3935585eab7a283a7928d0e90cdc5f1269389e6 LGH206 — style(calendar): tighten layout so calendar fits cleanly in one viewport with zero vertical scrolling
- 8e90808c906c98312050c4260ff5599d73897fb8 LGH206 — fix(dashboard): tighten Fox 3D touch hitbox and elevate room prop hotspots above canvas
- 71b2455ee87980cee7d9a946558f779ee31ed75a LGH206 — feat(wardrobe): upgrade to true 360-degree 3D WebGL Fox with real GLB cosmetic binding
- 0abe44132054e8478254e1b75af680a0d9bb63d4 LGH206 — feat(dashboard): render real 3D GLB Fox with natural skeletal touch animations and remove reward effects
- b6cf0a4fa186ec118a3b004064ebb8691d5e03ed LGH206 — feat(dashboard): remove bottom circles, face-to-face Fox mascot, and add multi-zone touch interactions
- 8928295edf69d178424b844a7e5c9b126767d4bd LGH206 — chore(mascot): remove FoxCompanionDrawer modal and route paw button directly to Wardrobe
- 11fee6ab7ea62e25ce486143f47ed83ed369ed3d LGH206 — feat(dashboard): transform Home screen into full-bleed 3D Talking-Tom-style Fox Room with interactive HUD & care meters
- a105082ea7592e0219959fcb68dae63ebc8c90ae LGH206 — style(topbar): upgrade Fox Paw trigger button to tactile 3D squircle with custom paw SVG
- dd3b5f17584f7629bfccefba8504b8d3f19ac88b LGH206 — style(topbar): upgrade header with Gen Z 3D Fox avatar, gradient wordmark, status pill, and 3D streak badge
- 5301f96b6b931e5001cd3cc8e975b78c885f61cc LGH206 — feat(messages): update tabs to Tat ca/Ban be/Nhom/Loi moi and add interactive (+) modal
- 4cc7dcc75ce66a0688fe756c0bec220f5a7e2fae LGH206 — fix(fox-drawer): remove outfit label text below mascot
- 10b41d0929bffbd6b0ecee5700a11eb73131b584 LGH206 — fix(mascot): replace broken static overlay MascotVisual with official animated Fox webp
- d2ecb58f19811886531e460958bd24b76c9c4353 LGH206 — feat(nav): add unified horizontal swipe across Camera <-> Trang chủ <-> Tin nhắn <-> Lịch <-> Công việc
- bdbab15c076f1e4659e1886f3137fbf926713241 LGH206 — ux(gestures): shorten swipe distance threshold to 40-45px for effortless camera and feed transitions
- 917515e746082c0b8009938733be7411714542f2 LGH206 — feat(camera): add vertical snap-scroll Locket photo feed with real webcam capture and pull-down return to camera
- 3218e3258e60fb5aacd875e0cc042a6e13a0a094 LGH206 — style(camera): perch Fox above viewfinder, boost 3D Fox-eared shutter, and craft jewel side buttons
- 9af4e3b0061b034623f527b61b625f6c1e7203e3 LGH206 — feat(camera): add left-to-right swipe gesture from Dashboard to Locket-style Fox Snap camera
- 6ebfd5738e49beba96c6302aeecbbb10c158fb22 LGH206 — feat(calendar): show red task count badges on days and open popup modal on tap
- a19f9c81674b7f62cf26b09b7dc422039f0f8970 LGH206 — feat(dashboard): redesign XP, Streak, and Coins stat cards with tactile Fox mascot badges
- c51b68e9f0dc98651e405cb73cd78bd243f2132f LGH206 — style(nav): match floating Fox-dock palette with web desktop cream-white and soft peach active pill
- 36547659c34f06d24b7085e8c8c5a0348efcf978 LGH206 — feat(auth): add full registration screen with validation, password strength, and onboarding step
- 6ad67c1c60a24e5040cd6212f777778a369e55c7 LGH206 — feat(nav): redesign bottom navigation into signature floating navy Fox-dock with 3D Fox-eared orb
- 9c46256afa97db42432d20f6aafede3b3010ed34 LGH206 — feat(wardrobe): replace static camera buttons with natural touch 360 swipe rotation and pinch-to-zoom gestures
- 7a266416f4a09ef1a48d3d87f1f44f2d09c6d4b8 LGH206 — fix(mobile-ui): remove floating duplicate plus button, update animated fox mascot and professional outfit system in wardrobe
- bc56843e8a4db8a8433927215765fdecbd5eb5fd LGH206 — feat(mobile-ui): remove figma button from topbar and studio header
- f093d3b251543a94e20e320b5d7ba9307af80481 LGH206 — feat(mobile-ui): complete 18-screen mobile experience with interactive navigation and animated mascot assets
- 440be4cfd6d39788c5a00e0bf966da8ac6b68699 LGH206 — feat(mobile-ui): dedicated smartphone frame view, mobile topbar and bottom navigation
- 07fd29600e4ce48ca1d4daa01968d38544fc181d LGH206 — feat(mobile-ui): match desktop wardrobe UI, 3D mascot stage and figma integration
- 2c1eea629c0f932f9d1c90a6afbc88838ff47607 LGH206 — feat(mobile-demo): sync 100% exact wardrobe catalog and outfit presets from desktop web
- e3d0b571eb0fe66770ebda46f43b4477ea209af1 LGH206 — feat(mobile-demo): integrate official 3D fox mascot and figma design modal
- 5a9281977dd884d30d003b9236958559ea1d134e LGH206 — feat(mobile-demo): add full-featured mobile UI demo matching desktop web
- d4e2f137befc291abf947bbcd6944fb4a347b745 LGH206 — feat(mobile): implement gamified mobile UI for LifeQuest
- eebb91325ea724f458979db9f6618cbe275d1d2f Phạm Lê Gia Huy — Merge pull request #22 from PLGHuy3656/fix/FE

## origin/feature/notifications-and-jobs

- 1083a09602762aafc2764ae51eb1660c23a0937f VKhamNguyen — merge: sync feature/notifications-and-jobs with origin/develop (preserve develop notifications API, keep EventBus and cron jobs)
- aeb1dae11898da3241130fddf587f6d205c357de VKhamNguyen — docs(notifications): add api docs and verification script for events and cron jobs
- 63ef728709c3c2a3a79a176f44e6790275b0cbdd VKhamNguyen — fix(auth): align user registration and session creation with prisma schema
- 82d5012588370ef00f466d972e827a93990ecee6 VKhamNguyen — feat(jobs): add scheduled cron jobs for streaks, duos, and idempotent challenges
- a8ffb9dd0e6bf849b19cb0e16af1e7ce41d9b5a4 VKhamNguyen — feat(notifications): implement notifications module, settings api, and event listeners
- af8fa27ac9910fb941cf891d671f243acc9a0a47 VKhamNguyen — feat(db): add notification model, migration, and node-cron dependency

## origin/feature/streaks-duos-challenges

- 2f783858e5f59b12017f45d94e1c57e13cc6753f VKhamNguyen — chore: stop tracking backend build artifacts
- 25d07ce370afbc7a662ad081eef93f23e9407c57 VKhamNguyen — docs: add streaks duos challenges api specification
- 68746d4e8db5c39a9bd2b8db6dfa5805c1c229f7 VKhamNguyen — fix(auth): align user session with schema and fix bearer token resolution
- 2e3194c8fa26f6bc3b441e96e8a385850c8571c0 VKhamNguyen — feat(today-mascot): sync real streak to today stats and fox visual state
- 5582494a3be85a2a6a1741e74e39d07b6c14354b VKhamNguyen — feat(streaks-duos-challenges): implement modules and quest completion listeners
- ceacafddbb5ce620a7245a2162bf4b124e100194 VKhamNguyen — feat(db): add streaks, duos, challenges schema and seed
- 2ddc63102cd8f7a0b05513e0a5e5443225eaf001 VKhamNguyen — merge: resolve frontend package conflicts from feature/tv4-frontend
- 8104cb05ea1219f60561c9f37137e7bce9579050 VKhamNguyen — Merge branch 'feature/tv4-mascot-fox-v2' of https://github.com/PLGHuy3656/Life-Quest into feature/streaks-duos-challenges
- cffcdccdfc8126011bfea936f3565f0dfb84dd5d VKhamNguyen — merge: resolve conflicts with origin/develop, sync schema, routes and yarn lock
- ce394a689f94fbe78f180372dfe836b8c510eba1 Foxber3656 — chore(mascot): checkpoint Fox V2 Gate I production baseline
- 20a9b595186e5ec0d2f45ac34fe2be66152fbf60 VKhamNguyen — chore: ignore package-lock.json across project
- 5cf26a55159150da3c8e825992dcea460042b3bb VKhamNguyen — chore: update build distribution and frontend dependencies
- 1d01df9f13c0e8a1bb6532ddec5414048488c3f6 VKhamNguyen — feat(api): integrate friends/social/mascot routes with discovery endpoint and api documentation
- 8d6fe53af7a3335cbbf0baa828ca5c8396c37aea VKhamNguyen — feat(mascot): implement mascot behavior, cosmetics, actions, placement dialogs, and tier entitlement
- ae429e78f6b9fd2586d436dba8843935307e59b2 VKhamNguyen — feat(social): implement modular monolith for friends and social feed modules
- 5d341f29d823669815bbf0f77299bfdf785f8736 VKhamNguyen — feat(backend): setup db schema, migrations, events, entitlement utils and express 5 validation
- 57beb3ae30911de418c90083fc1f85dc79b5b12b VKhamNguyen — docs: add comprehensive Life-Quest project description and system documentation
- 49ea59eff994c2898b528546c054c5d906007e19 VKhamNguyen — Merge branch 'feature/tv4-mascot-fox-v2' of https://github.com/PLGHuy3656/Life-Quest into feature/friends-and-social
- b78e90fb57427a6cd83ccf0b87d1075f6265cb85 Foxber3656 — docs(mascot): add Gate F/G1 validation reports, scripts, and runtime contracts
- c26afcdfc50b6dc4590221a5f30b1d98182dfbc8 Foxber3656 — feat(mascot): add G1 quest reward/streak animation module and test harness
- 436bbd2d8dd0a705c0e75568e3396d23de2c1cbe Foxber3656 — feat(mascot): add Gate F companion sandbox runtime and web previews
- 21eef9a22735a4759cc6e997bcac87a3d6d5dba4 Foxber3656 — feat(mascot): add core E1/E2 animations and exported GLBs
- b217d4577d7e91e7ec4d802e835e54193690910f Foxber3656 — feat(mascot): add Fox V2 model, D1.1 rig, and Blender asset pipeline

## origin/feature/tv4-frontend

HEAD reachable từ develop.

## origin/feature/tv4-mascot-fox-v2

- ce394a689f94fbe78f180372dfe836b8c510eba1 Foxber3656 — chore(mascot): checkpoint Fox V2 Gate I production baseline
- b78e90fb57427a6cd83ccf0b87d1075f6265cb85 Foxber3656 — docs(mascot): add Gate F/G1 validation reports, scripts, and runtime contracts
- c26afcdfc50b6dc4590221a5f30b1d98182dfbc8 Foxber3656 — feat(mascot): add G1 quest reward/streak animation module and test harness
- 436bbd2d8dd0a705c0e75568e3396d23de2c1cbe Foxber3656 — feat(mascot): add Gate F companion sandbox runtime and web previews
- 21eef9a22735a4759cc6e997bcac87a3d6d5dba4 Foxber3656 — feat(mascot): add core E1/E2 animations and exported GLBs
- b217d4577d7e91e7ec4d802e835e54193690910f Foxber3656 — feat(mascot): add Fox V2 model, D1.1 rig, and Blender asset pipeline

## origin/fix/FE

HEAD reachable từ develop.

## origin/fix/backend-pr-blockers

HEAD reachable từ develop.

## origin/main

- eebb91325ea724f458979db9f6618cbe275d1d2f Phạm Lê Gia Huy — Merge pull request #22 from PLGHuy3656/fix/FE

## WHAT LIFEQUEST HAS NOW — HIỆN TẠI LIFEQUEST ĐÃ CÓ GÌ

[Xem trạng thái tích lũy](LIFEQUEST_CURRENT_SYSTEM_STATUS.md).

## MERGE-01 — Kiểm ref ngày 30/11/2026

`git ls-remote --heads origin` khớp 14 SHA trong bảng. Điểm kiểm mới dựa trên ref, không cập nhật remote, không nhập Social hoặc Mobile. `fix/FE` và `feature/tv4-frontend` đã reachable từ develop. `api_fe_be`, `be_api_social`, `feature/mobile-ui` và `feature/notifications-and-jobs` chưa reachable từ develop. Code Friends port d21f7b1/5e21e2a ghi attribution cho Huynh Van Kha. Cả hai ref nguồn được giữ. [Kiểm lịch sử MERGE-01](MERGE01_CONTRIBUTOR_HISTORY_VERIFICATION.md).

INT-00R.2 mở đến khi xong 2b–2g; 2a có bằng chứng đã đạt. INT-00R.3 mở, có kiến trúc V2. Chưa có NiFi LifeQuest verified running. Xem [roadmap](LIFEQUEST_PROGRESSIVE_INTEGRATION_POLICY.md).

## MERGE-01C — reachability sau publication

Develop `36117e8a570e2b142d8fd5abbb4df89be3b4ac8b` chứa nguyên lịch sử của `e83bf2b`, `0d4b8c9`, `90f8cc9` qua normal merge [PR #31](https://github.com/PLGHuy3656/Life-Quest/pull/31). Integration local `6c80b532` giữ cả nhánh develop mới và lịch sử `73f947e`. Friends port giữ d21f7b1/5e21e2a và tác giả Huynh Van Kha trong commit message. api_fe_be, be_api_social và Mobile vẫn deferred ancestry. Source và ảnh review giữ tại [đối chiếu UI](LIFEQUEST_SOCIAL_UI_COMPARISON.md). Không squash, rebase, xóa nhánh hay nhập nhóm Social/Media/Messenger/AI ngoài phạm vi.

## INT-00R.2c — Port Media local | 01/12/2026

- Source-Commit `7cdcc43512e417b2e5a262852233359d76f67534`, VKhamNguyen. Đối chiếu `backend/src/modules/media/mediaStorageAdapter.js`, `mediaRepository.js`, pattern Auth → Upload → metadata. Port key UUID, local file adapter/phân thư mục và create metadata có transaction. Scope xóa Cloud/public URL trên bản port, thêm quyền, server-side decode, rollback và proof theo execution.
- Source-Commit `6bb3d4b685ef2cc165a6bc1a417cdb674d5c707d`, VKhamNguyen. Review `front-end/src/services/api/mediaApi.ts` và ProofCompletionModal. Dùng lại luồng UX trên Task/Profile/Habit baseline. Client lấy blob qua Authorization.
- `5e21e2aca4227abe97d5e1e0d91f4d23cb8ad6c6`, Huynh Van Kha, đối chiếu raw proof route. `9f29c563cfbde46c3748586c5b5ad408ad81e0cb` và tip `632a0343ae570e856f6fe8c60bb050a5c829e630` giữ làm nguồn audit. Chưa merge ancestry. Các thay đổi giữ local chuẩn bị MERGE-02. [Audit](INT00R2C_CONTRIBUTOR_MEDIA_AUDIT.md)

## INT-01C — Đối chiếu ref ngày 01/12/2026

| Ref | SHA | Tác giả | Dấu vết sử dụng |
| --- | --- | --- | --- |
| `origin/develop` | `36117e8a570e2b142d8fd5abbb4df89be3b4ac8b` | Phạm Lê Gia Huy | MERGE-01 PR #31. Nền Work, Friends và Notification V1. |
| `origin/api_fe_be` | `5e21e2aca4227abe97d5e1e0d91f4d23cb8ad6c6` | Huynh Van Kha | Đối chiếu contract Goals, Milestones, executions và proof. Giữ attribution Friends đã port ở MERGE-01 và audit raw proof trong 2c. |
| `origin/be_api_social` | `632a0343ae570e856f6fe8c60bb050a5c829e630` | VKhamNguyen | Route executions ở tip. Tái sử dụng lớp Media local đã port có ghi nguồn `7cdcc43` và `6bb3d4b` trong 2c. |
| `origin/feat/duo-social-audio` | `35f0210aabdbdbec1d8a2a1deb5de128ee1fa8b6` | VKhamNguyen | Mở rộng Duo Wager, Social image layout, chime và voice/alarm. Phần Task/Evidence thay đổi nhỏ, ngoài nhu cầu tái sử dụng cho INT-01C. |
| `origin/feature/mobile-ui` | `6f06cd680a6e2be84151b2d225b131bdd6c11d20` | LGH206 | UI mobile dùng làm tham chiếu lịch sử. |
| `origin/feature/ui-mobile-demo-apk` | `1d4f697d67af8ddd3fcb93b179e77188dd10fce0` | LGH206 | Demo Android/Capacitor, các màn Task/Quest/Profile/Social và chỉnh Wardrobe. Giữ riêng với Web Primary. |

Audit bằng `git ls-remote --heads origin`, cập nhật đúng hai ref local còn thiếu rồi đọc diff. Hồ sơ INT-00R.2c đã đối chiếu Social, API, Friends và `feature/mobile-ui`, chưa có bằng chứng audit riêng hai ref `feat/duo-social-audio` và `feature/ui-mobile-demo-apk`. INT-01C giữ các commit gốc và lớp Media đã port có attribution. HEAD local `6c80b532a48311a1c8bf40ad4d7782dbcd64bba3` gồm develop và có hai commit local phía trước. Git index khớp snapshot từng byte. Các sửa đổi INT-01C nằm trong worktree để owner review cho MERGE-02.


## INT-01C.1 — Photo Proof Integrity & Perceptual Similarity Attribution (2026-12-01)
- **Adapted Contributor Concept:** `VKhamNguyen` (`ebf137bb65fd8883a53e392f5a04ce0ac323f022` on `origin/be_api_social@632a0343ae570e856f6fe8c60bb050a5c829e630`, `origin/feat/duo-social-audio@35f0210aabdbdbec1d8a2a1deb5de128ee1fa8b6`, `origin/feature/ai-and-smart-engagement@6f3b7ef22b3a3c36fd90db20dcb0f9d9e5058764`) — per-user SHA-256 anti-duplicate concept from `ai-pipeline/src/engines/proofVerificationService.ts` upgraded to persistent PostgreSQL `ProofConsumption`, raw + normalized SHA-256, `PHASH_DCT_64_V1`, and transactional locks in `backend/src/modules/media/proofIntegrityService.js`.
- **Newly Implemented Integration Code:** Migration `20261201150000_add_proof_integrity_and_consumption`, `proofIntegrityService.js`, `backfillProofIntegrity.js`, completion-boundary guards, and Frontend duplicate/similarity UI in `ProofPhotoForm.tsx`, `TaskDetailPage.tsx`, `HabitsPage.tsx`.
- **Git Ancestry:** Source-level reuse only; contributor branch histories remain untouched and unmerged for future `MERGE-02`.


## INT-01D — Habit Calendar, Per-Habit Streak, Historical Media & Heart System (2026-12-01)
- **Reused Infrastructure:** `Quest`, `QuestSchedule`, `QuestExecution`, `occurrencePolicy.js`, `habitHistory.js`, `jobs/index.js` (`runWithGuard`), `notificationsService.notifyUser`, `LOCAL_PRIVATE_V1` media retrieval, and `ProofConsumption` (INT-01C.1).
- **Newly Implemented Integration Code:** Migration `20261201163000_add_heart_system_and_daily_evaluation` (`HeartAccount`, `HeartDailyEvaluation`, `HeartLedger`), `computeHabitStreaks` + expanded `getHabitHistory`, `heartService.js`, `heartJobs.js`, `EVENT_TYPES.HEART_LOST`, and Frontend integration (`HabitDetailModal.tsx`, `CalendarDayProofs.tsx`, `PlayerStatsRail.tsx`).
- **Git Ancestry:** Original contributor branches preserved untouched without squash/rebase/force-push; `MERGE-02` readiness documented in `INT01D_MERGE02_READINESS.md`.
