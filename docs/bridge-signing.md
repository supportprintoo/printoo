# Printoo Bridge release signing

macOS downloaded applications must be signed with an Apple Developer ID Application certificate and notarized by Apple. The release workflow intentionally fails when these credentials are missing so an ad-hoc package is never published to shop owners.

## Required GitHub repository secrets

Add these under **Repository → Settings → Secrets and variables → Actions → New repository secret**:

- `PRINTOO_MAC_CERTIFICATE_BASE64`: base64 of the exported Developer ID Application `.p12` certificate.
- `PRINTOO_MAC_CERTIFICATE_PASSWORD`: password used when exporting the `.p12` file.
- `PRINTOO_APPLE_API_KEY_BASE64`: base64 of the App Store Connect API `.p8` private key.
- `PRINTOO_APPLE_API_KEY_ID`: App Store Connect key ID.
- `PRINTOO_APPLE_API_ISSUER`: App Store Connect issuer ID.

The certificate must be **Developer ID Application**, not Mac App Store or Apple Development. The App Store Connect key should have the Developer role. Do not commit certificate files or private keys to the repository.

The release workflow uses electron-builder to sign the app with hardened runtime, submit it to Apple's notary service, wait for approval, staple the ticket, and only then publish the DMG/ZIP. Apple documents that Developer ID signing plus notarization is required for downloaded macOS software distributed outside the Mac App Store.
