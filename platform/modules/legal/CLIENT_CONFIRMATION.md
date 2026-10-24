# Legal documents: open items before publication

> INTERNAL. Not for publication. Never served by the website (files in
> `modules/` are not public), never part of a document, never translated for
> the site.

## Latest status (24.10.2026, supersedes the rows below where they differ)

**Published.** Client decision (24.10.2026): publish the shortened BG and
EN texts now, on the non-launched progress site, and refine them in later
versions. All three documents are `status: 'published'`, version `1.0`,
effective 24.10.2026. They are served once `LEGAL_DOCUMENTS_PUBLISHED=true`
is set in the deployment. A changed text needs a new version.

What the published texts say, matching production (`c25d9f2` / `e37e850`):

- No contact email: the six clauses that referred to one (Terms 3.3, 5.4,
  5.5; Privacy §4, §8, §10) say "the contact details in clause/section 1"
  (address and phone).
- Privacy §2/§4 describe the optional before/after check-ins and personal
  notes as they exist today: stored for signed-in users, visible only to the
  author. There is no consent mechanism, so the texts make no consent or
  withdrawal claim. §3 has no separate line for them; they fall under the
  existing "saving progress" line (Art. 6(1)(b)).
- Privacy §9: check-ins and notes are kept with the account data, "as long
  as the account exists". Nothing is deleted automatically.

Open, for later versions (known limitations of version 1.0):

1. **Legal basis for check-ins and notes (lawyer).** They may reveal health
   information. The lawyer's source (`02_Politika_poveritelnost.docx` §3)
   says such data needs an Art. 9 exception, e.g. explicit consent, or the
   feature should not collect it. Version 1.0 does not settle Art. 9. Terms
   2.3 ("not consent to the processing of health data") belongs in the same
   review. If the labels or notes are removed from the product, update §2,
   §4 and §9.
2. **Contact email** (ЗЕТ чл. 4, Directive 2000/31 Art. 5(1)(c), DSA
   Art. 12): required before public launch. Set it in `company.ts`, add it
   to the provider clauses and point the six clauses back to it (new
   version).
3. **Manual processes** the texts promise (section C below): account
   deletion on request, access/portability requests, report decisions,
   notice of changes.
4. **Not verifiable without production access:** whether `STRIPE_SECRET_KEY`
   is set in production (B, donation test checkout vs. Terms 6 and Privacy 7).
5. The check-in consent feature, its three migrations and its rollout
   runbook were abandoned and removed (24.10.2026). One product decision
   from that work stays: "Skip" after a practice saves only the completion,
   with no check-in data.

## Earlier notes

Status 24.10.2026: an earlier note here recorded that the lawyer had
approved all six texts in `content/` (BG and EN). That approval is **not
independently confirmed**, and the English files were marked "not yet
legally reviewed" at the time. Reconfirm it in writing before publication.
Two changes were made after that note, so any earlier approval does not
cover them:

- **Privacy §9:** the check-ins and notes retention line is now a placeholder
  in both languages (A4).
- **Terms 3.2 (EN only):** "available on all your devices" became "on
  different devices", to match the Bulgarian „от различни устройства“.

The texts contain public wording only: no team notes or draft status lines.
The English versions are connected to the registry (`documents.ts`).

The documents remain `draft` and unpublished. Activation is refused by
`legal.service.ts` for three reasons: the draft status, the unset
`{contactEmail}` and the bracketed §9 field. That guard is intentional and
must not be bypassed.

Confirmed, do not ask again: provider „3Д ЛУК ООД“, UIC 175172901, VAT
number BG175172901, address „ж.к. Хр. Смирненски, блок 31б, вх. Б, ет. 2“,
phone 0895720370. Everything the lawyer approved as written: the controller
named as 3Д ЛУК ООД, "3DLOOK LTD" in EN, minimum age 18, reCAPTCHA as
necessary, recipients by category, the general transfer clause, retention by
criteria, the BG-prevails clause and „медицинско изделие“.

## A. Still blocks publication

| # | Item | Why it blocks | Ways forward (needs a decision) |
|---|---|---|---|
| A1 | **Contact email.** `info@kukoway.com` is not available yet. **Status 24.10.2026:** the client has not provided a valid address. The `{contactEmail}` placeholder stays and `COMPANY_INFO.contactEmail` stays unset. No address may be invented. | The approved texts include an email (Terms 1, Privacy 1, Cookies 2), and other clauses refer to it: account deletion, reports, rights requests, consent withdrawal. The guard keeps every document inactive while `COMPANY_INFO.contactEmail` is unset. Publishing without a working address would make those clauses unusable. | (a) Wait until the mailbox works, then set `contactEmail`. (b) The client names another address that already works today. It drops into the approved wording unchanged. (c) Remove the email from the texts: this changes approved content and needs the lawyer. |
| A4 | **Privacy §9: retention of check-ins and notes. PLACEHOLDER in both languages. PROPOSED 12 months from each record's creation, NOT APPROVED.** | At the client's request (24.10.2026), the §9 line "until you withdraw your consent or your account is deleted" was replaced by `[СРОК НА СЪХРАНЕНИЕ – ПРЕДСТОИ ПОТВЪРЖДЕНИЕ]` / `[RETENTION PERIOD – TO BE CONFIRMED]`. The rest of §9 is unchanged. The bracketed field blocks activation of the Privacy Policy. A published privacy policy must state the period or the criteria for it (GDPR Art. 13(2)(a)), so it can't go live with the placeholder. | Client and lawyer confirm: (a) the period; (b) whether it runs from creation (as proposed) or from the last edit, which matters for editable program reflections; (c) the final §9 wording in BG and EN, which replaces the placeholder. |
| A6 | **Text vs. app, for the lawyer.** | Terms §6 and Privacy §7 depend on whether production exposes the Stripe *test* checkout (section B). | Check the production environment for the Stripe question. |

## B. Not blocking, but check before or at publication

- **Town and postcode** are missing from the address. The lawyer approved it
  as written. Adding them is recommended (the e-commerce law's provider
  details) and is a factual addition, not a wording change.
- **Donation test checkout.** Terms 6 ("no payments or donations are
  accepted") holds for real money: `lib/stripe.ts` refuses a non-test key in
  production. But `/account/donation` lets a signed-in user open a Stripe
  *test* checkout whenever `STRIPE_SECRET_KEY` is set in production, and
  Stripe would then receive what they type in. Someone with Vercel access
  must check the production environment. If the key is set, disable the
  page, or have the lawyer add Stripe to Privacy 7.
- **Production database:** `.env.example` documents Neon (pooled URL in
  Vercel, direct URL as the GitHub secret for migrations). Privacy 7 names
  database providers only as a category, so this is for the records (Art. 28
  agreement, location, any transfer).
- **Records only, not text changes:** the actual transfer mechanism for
  Vercel and Google (DPF or SCCs), the production database and email
  providers with their Art. 28 agreements, and the real backup and log
  periods.
- **At activation:** version `1.0` and the actual publication date as
  `effectiveDate`. The new Cookie Policy version asks visitors for their
  cookie choice again.

## C. Commitments in the texts that need a manual process on day one

No tool in the app covers these. Someone must actually do them:

- Delete an account and all its data on request (Terms 3.3, Privacy 9–10).
  Only direct database access can do this today.
- Answer access and portability requests with the user's data (Privacy 10).
  There is no export.
- Handle reports sent by email, tell the person who reported the decision,
  and give authors the reasons and a way to contest (Terms 5.4–5.5, DSA
  Arts. 16–17). The app sends no such notifications.
- Notify registered users of material changes (Terms 8.1, Privacy 14).

## D. Optional (would shorten the texts or reduce risk)

- Host the YouTube thumbnails locally. The YouTube sentences in Privacy 7 and
  Cookies 4 would then go.
- Allow uploaded avatars only, with no external URLs (`lib/validations/users.ts`).
- An admin tool to delete, anonymise and export a user (covers section C).

## E. Activation steps (once section A is resolved)

1. Set `company.ts` `contactEmail` to the working address. Replace the §9
   placeholder in `content/privacy.{bg,en}.ts` with the approved wording (A4).
2. ~~Connect the English texts~~: done 24.10.2026 (`documents.ts`
   `content: { bg, en }`).
3. `documents.ts`: `status: 'published'`, `version: '1.0'`, `effectiveDate`.
4. Update the tests that pin the unpublished state (`legal-documents`,
   `legal-document-page`, `legal-translations`, `e2e/legal.spec.ts`). Run the
   unit tests, typecheck, lint, E2E and a production build. For E2E, use a
   server started with `RECAPTCHA_SECRET_KEY=""` and `SMTP_HOST=""`: a
   reused dev server with the real secret fails the registration test.
5. Commit only the legal files (not the PDFs or DOCX). Push to `main`; Vercel
   deploys production. Then set `LEGAL_DOCUMENTS_PUBLISHED=true` in Vercel
   (Production) and redeploy. Setting it back to `false` unpublishes.
6. On the live site, check all three routes in BG and EN. Also check that the
   `20261002180000_add_legal_agreements` migration is applied in production
   (`.github/workflows/migrate-production.yml`).
7. `kukoway.com` currently resolves to non-Vercel addresses and does not
   serve this app (checked 24.10.2026). Verify it again after the move. The
   texts use relative links only.
