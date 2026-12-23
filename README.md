# Lakshya Educational Hub ERP

Private source-only copy of the Lakshya ERP. It includes student management, fee cycles and PNG receipts, attendance and monthly PNG reports, academics and test reports, cash flow, owner-protected record deletion, and two administrator accounts.

## Run or deploy your own instance

1. Install Node.js 24 and run `npm install`.
2. Create a **new, private Vercel Blob store** for this instance. Do not reuse the production Lakshya store or its credentials. Connect the new store to the Vercel project or set `BLOB_READ_WRITE_TOKEN` in your local `.env.local`.
3. Choose a strong private setup code and set its SHA-256 hexadecimal digest as `LAKSHYA_SETUP_HASH` in the server environment. For example, use a local terminal and `node -e 'process.stdout.write(require("node:crypto").createHash("sha256").update(process.argv[1]).digest("hex"))' '<your private setup code>'`.
4. Run `npm run dev` for local development, or import this Git repository into a new Vercel project and use the default Next.js build configuration.
5. Open the app and create your two admin accounts using your setup code.

Optional: `LAKSHYA_SIGNATURE_PNG_BASE64` can contain your own authorized signatory PNG (base64, no data URL prefix). Without this value, reports generate unsigned. Messaging is off unless `LAKSHYA_OPENWA_ENABLED=true`, `OPENWA_API_KEY` and `OPENWA_BASE_URL` are configured. No messaging service or parent contact data is included.

## Privacy

This copy starts with no students, fees, attendance, or other imported records. Production migration files, signatures, passwords, login hashes, credentials, and runtime data are intentionally excluded. Never commit real student data or environment variables. This repository is not connected to the current production deployment.
