# Lakshya ERP 2.0 — Development Progress & Audit Checkpoint

- **Business**: Lakshya Educational Hub (Kim, Surat, Gujarat, India)
- **Production branch**: `main` (commit `f2c6747`, tagged locally as `erp-1.0-checkpoint`) — **NOT modified or merged**
- **Development branch**: `lakshya-erp-2.0`
- **Design System**: Single unified **Dusky Glass 2.0** (warm charcoal/espresso/copper + champagne-gold accents). No theme switcher, no Minimal Premium theme.

## Production Environment Variables (Names Only — No Values Stored)
- `BLOB_READ_WRITE_TOKEN` / `BLOB_STORE_ID` — Private Vercel Blob store for production data
- `TURSO_DATABASE_URL` / `TURSO_AUTH_TOKEN` — Legacy guard reference in `lib/record-storage.ts`
- `LAKSHYA_SETUP_HASH` — SHA-256 digest of owner setup code
- `LAKSHYA_SIGNATURE_PNG_BASE64` — Optional authorized signatory PNG (base64)
- `LAKSHYA_OPENWA_ENABLED`, `OPENWA_API_KEY`, `OPENWA_BASE_URL` — Optional WhatsApp sending integration (off by default)
- `NODE_ENV` — Cookie security mode
- New optional ERP 2.0 isolation guards:
  - `LAKSHYA_STORAGE_MODE` (`local` for isolated sandbox/testing; defaults to `blob` only when Blob token is set and not an unapproved preview)
  - `LAKSHYA_ALLOW_PREVIEW_BLOB` (must be `true` to ever let a Vercel Preview write to a Blob store; defaults off so previews cannot touch production data)
  - `LAKSHYA_SEED_DEMO` (`true` seeds synthetic Kim/Surat data into isolated local storage only; never runs against production Blob)
  - `LAKSHYA_DATA_DIR` (optional override for local isolated storage directory, default `.lakshya-local`)

## Phase Checklist
- [x] Phase 1: Repository audit, rollback tag `erp-1.0-checkpoint`, branch `lakshya-erp-2.0`
- [x] Phase 2: Foundation, isolated storage, preview safety guard, reliability fixes, API expansion
- [x] Phase 3: Dusky Glass 2.0 refinement, 7-section nav + mobile bottom nav, PWA manifest, Lakshya Pulse, global search
- [x] Phase 4: Student 360, upgraded Attendance (batch/holiday/unmarked), Advanced Fees & Reconciliation
- [x] Phase 5: Business & Finance module, refined 2× HiDPI PNG + PDF receipts, daily/monthly/academic reports
- [x] Phase 6: Academics analytics, Syllabus tracker, Admissions pipeline + conversion, Communication Centre
- [x] Phase 7: Activity logging, Backup & Restore validator, Academic Year management, performance optimization
- [x] Phase 8: Isolated verification, automated tests (8/8 passing), `tsc --noEmit` (0 errors), production build passing, desktop + iPhone (`390×844`) browser QA, layout polish fixes applied
- [ ] Phase 9: User feedback checkpoint on Vercel preview
- [ ] Phase 10: Production merge/deploy (awaiting explicit owner approval)

## QA Verification Fixes Applied
- Wrapped `By Payment Method` table in `.scroll` and widened `.grid` responsiveness so `Net` column never clips at `1280px`.
- Tightened desktop table padding (`11px 12px`) so `Students` (`Status` / `360` / `Edit`) and `Fees` (`Collect`) fit cleanly at `1280px`.
- Allowed `.quick-strip` and `.pipeline-summary` to wrap cleanly on desktop (`>=971px`) while staying horizontally swipeable on mobile.
- Fixed mobile `Attendance` sticky dock overlap (`390×844`) by making the save bar sticky & opaque *only* when unsaved edits exist, keeping saved-state `Edit`/`Delete` static at bottom, and tightening mobile filters into a compact 2-column grid.
- Added global `Escape` key handler to close modals and search dialog cleanly.
- Fixed singular/plural grammar (`1 day` vs `2 days`) in `Student360`.

## Known External Dependencies / Honest Limitations
- **WhatsApp Cloud API / OpenWA**: Off by default; manual `wa.me` sharing fallback active. Automated monthly sending awaits provider credentials & owner approval.
- **Bank Verification**: Manual reconciliation interface (Cash / UPI / Bank / Other); no automated bank API claim.
- **Production Vercel Preview**: Push `lakshya-erp-2.0` to GitHub (never `main`) to create an isolated Vercel preview without connecting production `BLOB_READ_WRITE_TOKEN`.
