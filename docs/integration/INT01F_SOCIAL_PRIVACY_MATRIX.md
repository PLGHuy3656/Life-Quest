# INT-01F — Social & Profile Privacy Authorization Matrix

| Action / Resource | Post Owner | Accepted Friend | Non-Friend / Pending | Blocked (Either Direction) |
| --- | --- | --- | --- | --- |
| View `PUBLIC` post & its media | `200` | `200` | `200` | **`403`** |
| View `FRIENDS` post & its media | `200` | `200` | **`403`** | **`403`** |
| View `PRIVATE` post & its media | `200` | **`403`** | **`403`** | **`403`** |
| Like / Comment / Save `FRIENDS` post | `200/201` | `200/201` | **`403`** | **`403`** |
| Share `FRIENDS` post (re-shared as `PUBLIC`) | Sees original | Sees original (if friend of original author) | Sees wrapper with **`sharedPost: null, sharedPostUnavailable: true`**; media **`403`** | **`403`** |
| Share `PRIVATE` post of another user | Allowed for own | **`403`** | **`403`** | **`403`** |
| Direct `GET /api/v1/media/:id` on `social/` photo | `200` (composer preview) | **`404`** (must use `/posts/:postId/media/:mediaId/content`) | **`404`** | **`404`** |
| Direct `GET /api/v1/media/:id` on `proofs/` photo | `200` | **`404`** | **`404`** | **`404`** |
| `GET /api/v1/friends/:id/profile` | `200` (all own posts) | `200` (`PUBLIC` + `FRIENDS` posts, allowlisted fields) | `200` (`PUBLIC` only, avatar masked if `privacyMode != PUBLIC`) | **`403`** |
| Edit / Delete post | `200` | **`403`** | **`403`** | **`403`** |
| Delete comment | `200` (post owner or comment author) | `200` (own comment only) / **`403`** | **`403`** | **`403`** |
