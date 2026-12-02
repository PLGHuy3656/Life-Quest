# Group Quest Role-Based Permission Matrix

All permissions are enforced authoritatively on the Backend (`groupQuestRbacService.js`, `goalsService.js`, `milestonesService.js`, `questsService.js`, `executionsService.js`) independently of Messenger group admin roles.

| Capability / Operation | OWNER (Accepted) | MANAGER (Accepted) | MEMBER (Accepted) | PENDING / REMOVED / LEFT / Outsider |
| :--- | :---: | :---: | :---: | :---: |
| View complete shared Quest, all Milestones, all Tasks, assignees & progress | Allow | Allow | Allow | **403 Deny** |
| View other members' private Tasks, Calendar, Coin, Heart, or private proof bytes | **Deny** | **Deny** | **Deny** | **Deny** |
| Create / Edit / Delete / Reorder Milestones | Allow | Allow | **403 Deny** | **403 Deny** |
| Create / Edit / Archive shared Tasks & change Task deadlines | Allow | Allow | **403 Deny** | **403 Deny** |
| Assign / Reassign / Unassign incomplete shared Tasks | Allow | Allow | **403 Deny** | **403 Deny** |
| Reassign an already completed Task | **409 Locked** | **409 Locked** | **403 Deny** | **403 Deny** |
| Execute & complete Task assigned to **self** (with mandatory proof) | Allow | Allow | Allow | **403 Deny** |
| Execute & complete Task assigned to **another member** | **403 Deny** | **403 Deny** | **403 Deny** | **403 Deny** |
| Invite authorized conversation members | Allow | **403 Deny** | **403 Deny** | **403 Deny** |
| Promote `MEMBER -> MANAGER` / Revoke `MANAGER -> MEMBER` | Allow | **403 Deny** | **403 Deny** | **403 Deny** |
| Remove accepted member (returns their incomplete Tasks to Unassigned) | Allow | **403 Deny** | **403 Deny** | **403 Deny** |
| Atomic Ownership Transfer (`OWNER -> MEMBER`, target -> `OWNER`) | Allow | **403 Deny** | **403 Deny** | **403 Deny** |
| Update / Pause / Resume / Complete / Archive Goal | Allow | **403 Deny** | **403 Deny** | **403 Deny** |
| Voluntarily leave Group Quest | **409 Must Transfer First** | Allow | Allow | **404/403** |
