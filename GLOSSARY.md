# Glossary

Domain terms used in code, issues and reviews.

**Channel meta**: what streamwatch knows about one Twitch channel at a moment: live or not, title, game, viewers, avatar, last broadcast. The backend serves it at `/meta/{channel}`, cached for 30 seconds. In the frontend, `lib/meta.ts` owns fetching it and what a failed fetch means: *invalid* (the backend rejected the name) or *transient* (worth retrying; the last known meta stays on screen).

**Follows & labels**: the channels a signed-in user follows, and the coloured labels they sort them with. A follow can carry several labels. Both live in PocketBase, where the access rules keep each user's records to themselves. In the frontend, `lib/follows.ts` is the only code that reads or writes them; pages keep their own optimistic updates and roll back when it throws.
