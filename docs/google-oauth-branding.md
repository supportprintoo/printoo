# Google sign-in branding

The Printoo frontend now sends users to Google with `prompt=select_account`, shows an immediate loading state, and returns new accounts through the existing `/owner/setup` callback. The title shown inside Google's account chooser is controlled by the Google OAuth consent screen, so it cannot be renamed from React.

To replace the Supabase project reference with `Printoo`:

1. Open the Google Cloud project connected to the OAuth client configured in Supabase.
2. Go to **Google Auth Platform → Branding** (or **APIs & Services → OAuth consent screen** in the older console).
3. Set **App name** to `Printoo` and confirm the support email and developer contact.
4. Save the branding changes and publish the consent screen if Google requests it.
5. Keep the Supabase callback URL configured for the same OAuth client.

Google may take a short time to propagate the new consent-screen name. No frontend secret or service-role credential is required for this change.
