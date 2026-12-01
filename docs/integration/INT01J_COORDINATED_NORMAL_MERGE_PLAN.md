# INT01J COORDINATED NORMAL MERGE PLAN

Không merge toàn be_api_social độc lập khi Track Social reconcile schema/Media. Sau khi coordinator xác nhận vùng ownership, review từng hunk migrations, routes, auth, Social, realtime và dependencies; thực hiện normal merge thật, kiểm merge-base/reachability 7cdcc435 và behavior, chạy migration fresh/populated và full regression. Không squash, rebase hoặc ancestry-only merge. Code hiện SOURCE_PORTED_ONLY.
