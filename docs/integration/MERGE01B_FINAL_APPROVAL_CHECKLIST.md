# MERGE-01B — Checklist phê duyệt cuối

> Bằng chứng lịch sử MERGE-01B. PR đã merge trong MERGE-01C. Theo quyết định Owner, DB staging/production là NOT_APPLICABLE. Dùng [UAT-01 chính thức](MERGE01C_OFFICIAL_UAT01.md) và [chính sách migration local](MERGE01C_LOCAL_DATABASE_POLICY.md) cho thao tác hiện hành.

**PUBLICATION_BLOCKED** tại cổng hiện tại. Git có thể hòa vào develop theo ancestry hiện hành. Còn chờ UAT Owner, inventory DB thật, impact của GitHub Apps/nền tảng ngoài GitHub và quyết định publication riêng. Demo cutover không thuộc checklist này.

| Hạng mục | Trạng thái và người xác nhận |
| --- | --- |
| QA ứng dụng gốc | Đạt 22/22 Backend, 166/166 Vitest, 47/47 mocked, 20/20 live và 5/5 isolation, Fox 32/32. QA xác nhận phạm vi diff UAT cho Friends copy riêng. |
| Lineage | Demo 11 và schema public được xác minh trực tiếp. TV1/DB owner cần inventory staging, production và mọi đích khác có thể tồn tại. Đích UNKNOWN hoặc INCOMPATIBLE giữ chặn. |
| Git push | Đề xuất sẵn. Repo owner xác nhận trigger ngoài GitHub và phê duyệt push đúng SHA. |
| Pull Request | Đề xuất sẵn. Chờ xác nhận trigger PR opened/synchronize và cho phép mở draft. |
| Develop merge | Git base là tổ tiên của candidate gốc. Chờ UAT, DB owner, Platform owner, review và kiểm mergeability ở đúng head. |
| Triển khai runtime | UAT local có cổng riêng. Demo, staging và production giữ chặn rollout độc lập. |
| INT-00R.2b | Đạt synthetic upgrade/restore. Còn xác nhận target lineage và backup thật. 2c–g giữ mở. |
| INT-00R.3 | Kiểm tài liệu version/Java/OCI. Runtime, flow, queue/restart, Outbox, Socket.IO và FCM/APNs còn mở. |

## Sau phê duyệt, theo từng cổng

Các lệnh dưới đây là đề xuất. Thực hiện ở máy maintainer có GitHub CLI đã xác thực và checkout candidate riêng. Giá trị `$reviewSha` phải là SHA ghi trong approval sau khi review cả delta UAT. Checklist ở [preflight](MERGE01B_PUBLICATION_PREFLIGHT.md).

### A. Push nhánh đã duyệt

```powershell
$candidate = 'D:/Development/LifeQuest_Merge01'
$remote = 'https://github.com/PLGHuy3656/Life-Quest.git'
$branch = 'integration/merge01-auth-profile-friends-notifications'
$base = 'e1df29bd10c362074b4b8725c807cf2ad3d4b7ec'
$reviewSha = '90f8cc9432687d91b8fac1e1be60e7f704aacd02'
if ((git -C $candidate rev-parse "refs/heads/$branch").Trim() -ne $reviewSha) { throw 'Reviewed SHA mismatch' }
$remoteBase = (git ls-remote --heads $remote refs/heads/develop) -split '\s+' | Select-Object -First 1
if ($base -ne $remoteBase) { throw 'Develop advanced. Reconcile first.' }
git -C $candidate merge-base --is-ancestor $base $reviewSha
if ($LASTEXITCODE) { throw 'Candidate ancestry differs' }
$refExists = git ls-remote --heads $remote "refs/heads/$branch"
if ($LASTEXITCODE -or $refExists) { throw 'Remote ref check failed or branch already exists' }
git -C $candidate push $remote "${reviewSha}:refs/heads/$branch"
```

Đối chiếu `$reviewSha` với approval và `git ls-remote` của nhánh trước push. Nếu ref đã tồn tại ngoài dự kiến, dừng đối chiếu.

### B. Mở draft PR

```powershell
$repo = 'PLGHuy3656/Life-Quest'
$prBody = Join-Path ([IO.Path]::GetTempPath()) 'lifequest-merge01-approved-pr.md'
Set-Content -Encoding UTF8 $prBody -Value @(
  'Scope: Auth, Profile, Friends and Notification V1 with reviewed dependencies.',
  'Baseline regression: Backend 22/22, Vitest 166/166, mocked 47/47, live 20/20.',
  'Canonical migration: retain November 25 and the repaired November 26 delta.',
  'Use the approved target-lineage and rollout decision. No runtime cutover in this PR.',
  'Contributor source: d21f7b1 and 5e21e2a. Deferred branch ancestry remains intact.'
)
gh pr create --repo $repo --base develop --head $branch --draft --title 'MERGE-01: Auth, Profile, Friends and Notification V1 integration' --body-file $prBody
```

### C. Kiểm CI và mergeability

```powershell
$pr = [int](Read-Host 'Approved PR number')
gh pr view $pr --repo $repo --json baseRefOid,headRefOid,mergeable,mergeStateStatus,isDraft,reviewDecision,statusCheckRollup
gh pr checks $pr --repo $repo
```

Nếu chưa có workflow/check, “no checks reported” chỉ là vắng CI. Maintainer ghi kết quả review thủ công trên đúng SHA, không suy ra CI pass. Owner kiểm UAT và target database trước khi chuyển draft sang ready.

### D. Merge commit thường

```powershell
gh pr ready $pr --repo $repo
gh pr merge $pr --repo $repo --merge --match-head-commit $reviewSha
```

Kiểm lại base SHA, head SHA, approvals và trigger ngay trước merge. Không dùng squash/rebase hoặc xóa nhánh contributor.

### E. Xác nhận sau merge

```powershell
git -C $candidate fetch --no-tags $remote refs/heads/develop
if ($LASTEXITCODE) { throw 'Cannot fetch develop' }
$merged = (gh pr view $pr --repo $repo --json mergeCommit --jq '.mergeCommit.oid').Trim()
git -C $candidate merge-base --is-ancestor $merged FETCH_HEAD
if ($LASTEXITCODE) { throw 'PR merge missing from develop' }
git -C $candidate merge-base --is-ancestor $reviewSha $merged
if ($LASTEXITCODE) { throw 'Reviewed ancestry missing' }
git -C $candidate rev-list --parents -n 1 $merged
```

Kiểm commit có hai cha và cha thứ hai là đúng SHA được review. Các contributor mới chỉ port tiếp tục ghi deferred ancestry.

### F. Đồng bộ baseline đang làm

```powershell
git -C $candidate worktree add -b codex/post-merge01-integration D:/Development/LifeQuest_Integration_PostMerge01 $merged
```

Kiểm path/branch trống trước khi tạo. Tái áp dụng phần WIP đã review theo từng phần vào worktree mới. Dùng snapshot và kiểm staged/unstaged theo hồ sơ phục hồi. Hai checkout bảo vệ tiếp tục giữ nguyên.

## PoC NiFi sau cổng Owner

Đề xuất Compose project riêng, image NiFi 2.13.0 pin digest, HTTPS loopback và volume riêng cho FlowFile, Content và Provenance. Import flow versioned với dữ liệu tổng hợp. Đo queue qua restart, retry có giới hạn, replay và dedupe khi consumer lỗi. Dùng HTTP stub cho Outbox/Socket/FCM/APNs trong PoC đầu và không nối vào demo hay credentials thật. Sau bằng chứng persistence mới review contract thật và kế hoạch INT-01E.1–5.
