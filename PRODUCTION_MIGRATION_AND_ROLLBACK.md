# Lakshya ERP 2.0 — Production Migration, Deployment & Rollback Plan

> **Safety status**: `main` branch (`f2c6747`, tagged `erp-1.0-checkpoint`) and the live production website (`https://lakshya-erp.vercel.app`) are **completely untouched**. Do NOT merge or deploy `lakshya-erp-2.0` to production until explicitly approved by the owner after testing the isolated preview.

## 1. Backward Compatibility Guarantee
- **Zero destructive schema migrations**: Existing Drizzle/SQLite tables (`access`, `sessions`, `monthly`, `events`) and private Vercel Blob paths (`lakshya-db-v1/*.json`, `lakshya-register-v1/<sha256(owner)>/*.json`) remain **100% unchanged**.
- **Existing events preserved verbatim**: Every ERP 1.0 `Student`, `RosterImport`, `ReservedId`, `Batch`, `Attendance`, `Payment`, `Expense`, `Exam`, `Homework`, `Void`, `Delete`, and `Edit` record reads identically in ERP 2.0.
- **New ERP 2.0 event kinds** (`Holiday`, `Reconcile`, `Syllabus`, `Enquiry`, `StudentNote`, `CommLog`, `Settings`, `Promotion`) are purely additive append-only journal events — ERP 1.0 safely ignores unknown kinds if a rollback is ever needed.
- **All existing student IDs (`SBxxxx`), joining dates, opening balances, historical fees, receipts, attendance, and academic scores are preserved without mutation.**

## 2. Isolated Preview Deployment (Vercel)
When deploying `lakshya-erp-2.0` as a preview:
1. Create a **separate preview Vercel project** (or deploy a preview branch of this repo).
2. **Do NOT connect the production `BLOB_READ_WRITE_TOKEN` or `BLOB_STORE_ID`** to the preview project.
   - Code-level safeguard: when `VERCEL_ENV === "preview"` and `LAKSHYA_ALLOW_PREVIEW_BLOB !== "true"`, the app automatically forces isolated local sandbox storage and refuses to touch production Blob!
3. If testing persistent preview storage on Vercel, attach a **brand-new private Vercel Blob store** dedicated solely to ERP 2.0 testing, and set:
   - `LAKSHYA_ALLOW_PREVIEW_BLOB=true` (only with the NEW test store token!)
   - `LAKSHYA_SETUP_HASH=<sha256 of preview setup code>`
   - Optional: leave `LAKSHYA_SIGNATURE_PNG_BASE64` unset on preview.
4. For local/staging sandbox preview with synthetic Kim/Surat data:
   - `LAKSHYA_STORAGE_MODE=local`
   - `LAKSHYA_SEED_DEMO=true`
   - `LAKSHYA_INSECURE_LOCAL_COOKIE=1` (local HTTP only; never set on HTTPS production!)

## 3. Pre-Production Migration Checklist (After Owner Approval)
1. Sign in as **Owner** on ERP 1.0 production → download a full JSON backup and store offline.
2. Record current production commit hash (`f2c6747` / latest `main`) and verify Vercel rollback deployment is ready.
3. Verify production environment variables remain set (`BLOB_READ_WRITE_TOKEN`, `LAKSHYA_SETUP_HASH`, `LAKSHYA_SIGNATURE_PNG_BASE64`, optional `OPENWA_*`).
4. Ensure `LAKSHYA_SEED_DEMO` is **NOT** set in production.
5. Merge `lakshya-erp-2.0` into `main` only after explicit owner sign-off.
6. Verify post-deploy smoke test:
   - Owner login & second admin login both succeed.
   - Student count, IDs, joining dates, and fee totals match pre-upgrade backup.
   - Sample receipt PNG/PDF export renders Lakshya logo & authorized signature sharply.
   - Daily attendance register saves cleanly on iPhone Safari without `Load failed`.
   - Download post-upgrade backup from **More → Backup & Protection** and validate checksum.

## 4. Rollback Plan (Zero Data Loss)
If any issue occurs after deploying ERP 2.0:
1. **Instant Vercel Rollback**: Promote the previous ERP 1.0 deployment (`f2c6747` / `erp-1.0-checkpoint`) in Vercel → Deployments → **Promote to Production** (~15 seconds).
2. Because all ERP 2.0 events are additive and existing `lakshya-db-v1` / `lakshya-register-v1` structures are unchanged, ERP 1.0 immediately reads all pre-existing student, attendance, and fee records cleanly.
3. If restoring from backup is ever required, validate the JSON backup via `/api/backup` first and restore to a clean Blob store prefix before switching traffic.

## 5. External Integrations (Not Enabled / Manual Fallback)
- **WhatsApp Cloud API / OpenWA**: Automated sending remains OFF unless explicitly configured and approved by the owner. All message templates provide clean manual `wa.me` sharing fallbacks with honest statuses (`Ready to share`, never fake `Delivered`).
- **Automatic Bank Reconciliation**: Manual verification interface only (Cash, UPI, Bank, Other).
- **Scheduled 1st-of-Month Report Generation**: UI & generator ready; automated background delivery requires WhatsApp Cloud API integration.
