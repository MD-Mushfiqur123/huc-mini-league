# Admin Portal

_Started 2026-05-15 07:34 UTC_

---

## User

Using the same design system we're building for the mini leauge, we need to add an Admin portal.

This is where admin uploads game results and manage game schedules

## Assistant

_[tool: list_files]_

_[tool: read_file]_

_[tool: read_file]_

_[tool: read_file]_

_[tool: list_files]_

_[tool: list_files]_

_[tool: list_files]_

_[tool: list_files]_

_[tool: read_file]_

_[tool: read_file]_

_[tool: read_file]_

_[tool: read_file]_

_[tool: read_file]_

_[tool: read_file]_

_[tool: read_file]_

_[tool: questions_v2]_

I've absorbed the system — pitch green, 2px ink borders, flat offset shadows, italic stat numerals, Be Vietnam Pro, Vietnamese UI copy. Before designing, let me confirm scope and a few decisions.

## User

Questions answered:
- scope: Schedule manager (create / edit / cancel upcoming matchdays), Game result entry (full per-player stat form: G/A/B/D/T/STL/PP), Player roster (add / edit / archive players), Season manager (start new season, archive old ones)
- primary_focus: Equal weight, design them all as peers
- stat_entry_flow: File upload, likely to be csv file
- auth: Yes — include a login screen (email + password, or magic link)
- variations: Just one solid design per screen
- form_density: Spacious / friendly — one thing at a time, breathing room
- tone_admin: Keep the voice — Vietnamese sideline chatter even in admin ("Ghi nhận trận xong!")
- device: Mobile — pitch-side, entering stats as they happen

## Assistant

_[tool: update_todos]_

_[tool: copy_starter_component]_

_[tool: copy_starter_component]_

_[tool: grep]_

_[tool: grep]_

_[tool: grep]_

_[tool: grep]_

_[tool: write_file]_

Now let me build. I'll start with the shared admin atoms and then each screen.

_[tool: write_file]_

_[tool: write_file]_

_[tool: show_html]_

_[tool: done]_

_[tool: update_todos]_

_[tool: fork_verifier_agent]_

Admin portal is up — 8 mobile screens on a design canvas, all using the established HUC visual language (2px ink borders, flat offset shadows, italic stat numerals, pitch green + yellow + red, Vietnamese sideline-chatter voice).

**What's in it**
- **1 · Đăng nhập** — login with brand mark
- **2 · Lịch trận** — schedule list (sắp tới hero card + past matchdays) and a "Vòng mới" form
- **3 · Ghi kết quả · CSV** — empty drop zone and the parsed preview (score banner, MVP star, 10-row table) before saving
- **4 · Cầu thủ** — roster with status chips and an Add player form (avatar picker, segmented status)
- **5 · Mùa giải** — current season hero with progress bar, "Bắt đầu mùa 4?" yellow callout, archived seasons

**Files added**
- `ui_kits/admin/index.html` — design canvas entry
- `ui_kits/admin/_admin.jsx` — shared shell (top bar, bottom nav, fields, buttons, chips)
- `ui_kits/admin/screens.jsx` — all 8 screen components

**Caveats / next steps**
- All screens are static mockups — interactivity (file upload handler, form state, navigation) is for a follow-up pass.
- Tone is intentionally on the warmer "sideline chatter" side per your pick (e.g. "Đăng nhập để ghi trận", "Bắt đầu mùa 4?"). Easy to dial down if it reads too casual for an admin tool.
- CSV schema in the upload screen is a placeholder (`name, team, g, a, b, d, t, stl, pp, mvp`) — happy to adjust once the actual export shape is locked.

## User

Verifier agent check completed

## Assistant

_[tool: str_replace_edit]_

_[tool: done]_

_[tool: fork_verifier_agent]_

Fixed — `DesignCanvas` checks `child.type === DCArtboard` literally, so the wrapper component was being skipped. Inlined `DCArtboard` directly with a `Phone` render helper for the device-frame chrome. All 8 artboards should now render across the 5 sections.

## User

Let's replace "score" with "Điểm" to stay consistent with the Vietnamese language. It's not a frisbee specific term

## Assistant

_[tool: grep]_

_[tool: str_replace_edit]_

_[tool: str_replace_edit]_

_[tool: str_replace_edit]_

_[tool: str_replace_edit]_

_[tool: read_file]_

Replacing user-facing "Score" labels with "Điểm" across the leaderboard kit and preview cards. Code identifiers (`computeScore`, `sortKey === 'score'`, data field names) stay — they're not surfaced.

_[tool: str_replace_edit]_

_[tool: done]_

Replaced "SCORE" → "ĐIỂM" in all user-facing places:
- Leaderboard column header
- Player profile season hero ("ĐIỂM · MÙA") and per-game card
- Formula tooltip header ("CÔNG THỨC TÍNH ĐIỂM")
- Design system `player-row.html` preview card

Code identifiers (`computeScore`, `sortKey === 'score'`, data field names like `g.score: '13–8'`) stay as-is — those aren't surfaced.

## User

We probably should have a component showing season #0 
Keeping it open to future seasons

## Assistant

_[tool: read_file]_

_[tool: str_replace_edit]_

_[tool: str_replace_edit]_

_[tool: str_replace_edit]_

_[tool: done]_

Added **Mùa 0 · trước khi khởi động** — the first-run state of the seasons manager, placed as artboard H, before the "đang diễn ra" view.

The design language treats it as a real season card, just neutralised:
- A big italic **0** styled like a season hero, but in muted ink — with the line "Chưa khởi động · sẽ thành Mùa 1 khi bạn bắt đầu" anchoring it
- Faint vertical ticker on the side (`1 · 2 · 3 · 4 · 5 · 6 · …`) hinting at the open-ended future
- Stat grid (vòng / cầu thủ / bắt đầu) present but greyed, hollow dashed progress bar
- Green CTA card "Khởi động Mùa 1" with a play glyph
- 3-step roadmap (Roster → Lịch → Kết quả) so the empty state still teaches the flow
- Empty archive panel ("Mùa đầu tiên của bạn sẽ xuất hiện ở đây")

This keeps the seasons screen open-ended — same component renders for season 0, 1, 4, 12, anything in the future.

## User

"Cầu Thủ" → "Đĩa Thủ"

## Assistant

_[tool: grep]_

_[tool: run_script]_

_[tool: done]_

Replaced **Cầu thủ → Đĩa thủ** across the whole project (all case variants preserved):

- Admin: bottom nav, screen titles, form labels, CSV preview header, Mùa 0 stat grid + roadmap
- Leaderboard: column header, count chip, footer hint, "Points Played" tooltip
- Player profile: eyebrow ("HỒ SƠ ĐĨA THỦ")
- Preview cards: stat-row tooltip
- README translation table

Reflects the Ultimate-specific term ("disc-handler") rather than the generic football "ball-handler" — keeping with the system's rule that Ultimate vocabulary leans into the sport.

