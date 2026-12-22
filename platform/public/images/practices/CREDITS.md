# Practice hub imagery — sourcing & license

| File | Source | Used for |
|---|---|---|
| `welcome.webp` | supplied directly by the client (not from Pexels) — `19.10.2026/Pictures/welcome2.jpg` re-encoded as WebP (quality 88); dimensions (896×1200) and image content unchanged — no further editing on our side | "About the practice" section on `/practices`, both locales (the photo carries no text; the quote and the welcome note are page text) |
| `what-to-expect.png` | supplied directly by the client (not from Pexels) — `Pictures_for_site/kakvo-da-ochakvash.png`, copied unchanged (1747×900) | Banner on the Start Here "What to Expect" chapter, Bulgarian locale (finished artwork with embedded text) |
| `what-to-expect-en.png` | derived from the client's Bulgarian banner above (`Pictures_for_site/what-to-expect-en.png`): only the embedded title was replaced (erased and re-set in Montserrat, SIL OFL); artwork, logo and size unchanged | Same banner, English locale |

Provenance of `welcome.webp` (from its embedded C2PA Content Credentials):
an OpenAI `gpt-image` image (2026-07-21), edited with Google Generative AI —
the edits removed the earlier text card and the embedded quote and the
darkening band behind it; the floor and ceiling areas that replaced them are
AI-generated, so this is not a camera original.

The page that shows `welcome.webp` (`app/(app)/practices/page.tsx`) uses the same file for
both languages; replacing it needs no code change as long as the name and the
896×1200 size stay the same.
