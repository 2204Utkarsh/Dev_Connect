# DevConnect v2 – scope and verification

| Area | Added/available | Remaining limitations |
|---|---|---|
| Authentication | Registration/login, expiring JWT, per-device sessions, revoke, global logout, password changes, SMTP-based reset and verification, optional Google/GitHub OAuth | No rotating refresh tokens or mandatory email verification; OAuth-only local-password/account linking workflow not provided |
| Profiles | Avatar/cover links and optional cloud uploads, bio, skills, experience, education, social links, developer activity, followers/following counts and lists | Contribution data is user-entered, not synced from GitHub |
| Feed | Text, links, images, code, edit/delete, likes, nested comments, reply/edit/delete, repost, bookmark, latest/trending/following, page controls | No rich text editor or algorithmic recommendations; trending is basic engagement ranking |
| Network | Request, cancel, accept, reject, remove; name/username/skill search; skills/experience filters, mutual counts, network lists | Suggestions are recent discoverable users, not ML-based |
| Discovery | Global developer/content search, tags, trending tags, projects/discussions | No advanced full-text ranking or external indexing service |
| Collaboration | Project publishing, screenshots, open/closed status, detail views, application/withdrawal, approve/decline, invitations, team membership | No real-time code editor/task management (not part of original checklist) |
| Messaging | Connected-user messaging, history, image/link attachments, per-user conversation clearing, Socket.IO message events, typing, presence, read status | Arbitrary file uploads and synchronized multi-instance presence not provided; no E2E encryption |
| Notifications | In-app notification events and read/unread/clear | No email activity digest delivery or push notifications |
| Community | Questions/answers via discussion threads and replies, up/downvotes, tags/resource links, create/join/leave technology communities, report | Resource links live in posts/discussions; no separate full tutorial editor |
| Dashboard | Post/project totals, engagement counts, follower/connection counts, profile daily unique visits, project view events, recent activity | No date-series charts or bot-resistant analytics |
| Settings | Edit profile/email, change local password, privacy, block/unblock, report, local-password account deletion/deactivation, sessions | Reactivation currently admin-managed; OAuth-only users require admin support for deletion |
| Admin | Admin-only authorization, role/status update, delete accounts and content, review/dismiss/action reports, basic counts | Single admin/user role model, no granular permission editor/audit trail |
| UI | Responsive layout, dark/light persistence, improved landing/feed, skeletons, toasts, confirmations, validation, empty states | No exhaustive accessibility review, custom standalone 404/500 pages, or all-device visual validation |
| Production | bcrypt, validation, API rate limits, Mongoose indexes, optional Cloudinary/SMTP/OAuth, Swagger catalog, environment templates, Vercel/Render config, basic logging | No live deployment, TLS/domain provisioning, automated backup/restore, distributed rate limiting or monitoring, complete security audit, advanced SEO/server-rendered pages |

External providers are disabled until credentials are supplied. Configuration and deployment are not performed on the user's accounts. Original data is intended to remain compatible, but production data should always be backed up before an upgrade.
