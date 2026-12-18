# MVP implementation plan

Each task is its own branch from `develop` and its own pull request.

Task references (`M-xx` for mobile, `BE-xx` for backend, `DS-xx` for design) are draft references from the team roadmap, not Jira keys. The roadmap itself (`FOODLOG-MOBILE-ROADMAP.md`, kept outside this repository) also holds the Figma frame references, QA scenarios and estimates.

The backend contract below is read from the source of `foodlog-backend` `origin/develop` at `a8f75c5` (2026-12-13). Paths are relative to `EXPO_PUBLIC_API_URL`, which includes `/api`. Every endpoint needs `Authorization: Bearer <accessToken>`, except register, login, refresh, logout and the email availability check.

## Status

| Area                                         | Status                                                                                                                                                                                                                                                                                                                                                                           |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Auth: login, registration, session           | Done (PR #4)                                                                                                                                                                                                                                                                                                                                                                     |
| Design system and app shell                  | Done (PR #3); iOS input clipping fix (PR #5)                                                                                                                                                                                                                                                                                                                                     |
| CI                                           | Done (PR #8)                                                                                                                                                                                                                                                                                                                                                                     |
| M-01 Time zone at registration               | Done (PR #9). Android verified on a device; iOS pending QA                                                                                                                                                                                                                                                                                                                       |
| M-02 Time zone sync                          | Done (PR #10). Android checked on a device; iOS pending QA                                                                                                                                                                                                                                                                                                                       |
| M-03 Docs synced with the backend            | Done (PR #11)                                                                                                                                                                                                                                                                                                                                                                    |
| M-14 Photo upload spike                      | Done for Android (see ARCHITECTURE.md, "Photo upload"); iOS pending QA. The spike code isn't merged                                                                                                                                                                                                                                                                              |
| M-05 Nutrition profile data layer            | Done: API functions, query hooks and form validation in `features/profile`; no UI yet, used from M-07                                                                                                                                                                                                                                                                            |
| M-06 Onboarding state and route guards       | Done: onboarding flag in the session, `(onboarding)` group with a temporary entry screen (M-10 replaces it). Android verified on a device; iOS pending QA                                                                                                                                                                                                                        |
| M-07 Birth date, sex and measurements steps  | Built and verified on Android; compared with Figma and aligned (2026-12-17); in release builds since M-10. Pending: device check of the new look, iOS QA                                                                                                                                                                                                                         |
| M-08 Activity level and weight goal steps    | Built and aligned with Figma (2026-12-17, with steps 1 and 2); in release builds since M-10. Card illustrations added from Figma (1x); verified on Android (2026-12-17). Pending: @2x/@3x illustrations, iOS QA                                                                                                                                                                  |
| M-09 Save the onboarding answers             | Built: one `PATCH /nutrition-profile` with all six answers on the last Continue, then `finishOnboarding()`; retry, Skip and field errors mapped to their step. In release builds since M-10. Success path verified on Android (2026-12-18: profile saved, target recalculated, Scan Food opens). Pending: device check of the failure, retry, Skip and field-error paths; iOS QA |
| M-10 "Set up or skip" offer                  | Built: Figma `1536:7155` texts, "Set Goal" opens step 1, "Skip" ends onboarding without a request, plate illustration (3x); the steps now ship in release builds. No back arrow (Figma has one; question for the designer). Verified on Android (2026-12-18). Pending: iOS QA                                                                                                    |
| M-04 Welcome screen                          | Built: Figma `1536:7206` greeting in the H3 style, gaps 48/32/48, plate illustration (3x); "Get started" opens Email; no Skip. Verified on Android (2026-12-18, including the largest system font). Pending: a small (≈320-wide) screen, iOS QA                                                                                                                                  |
| Everything else (M-11 to M-13, M-15 to M-26) | Not started                                                                                                                                                                                                                                                                                                                                                                      |
| Device QA (see "Pending device checks")      | Pending; doesn't block other tasks                                                                                                                                                                                                                                                                                                                                               |

## Phases

| Phase                   | Tasks                        | Main dependencies                                       |
| ----------------------- | ---------------------------- | ------------------------------------------------------- |
| 1. Contract sync        | M-01 ✅, M-02 ✅, M-03 ✅    | None                                                    |
| 2. Upload proof         | M-14 ✅ (Android)            | Local backend with Groq and USDA keys                   |
| 3. Onboarding           | M-05 to M-10; M-04           | DS-01 illustrations for M-04, M-08, M-10                |
| 4. Shared data          | M-12                         | None                                                    |
| 5. Scan and analysis    | M-15 to M-17                 | M-14; BE-10 answer; DS-02                               |
| 6. Home, editing, diary | M-13, M-18 to M-21           | BE-04 for failed items; BE-07 for meal names and photos |
| 7. Profile and goals    | M-24, M-25, M-22, M-23, M-11 | BE-09 for M-22 (b); BE-01 for M-11                      |
| 8. Stabilization        | M-26                         | All features; BE-12                                     |

If phase 5 waits for answers, M-24, M-25, M-22 (a) and M-23 can come first: their backend is ready.

## Tasks

| Task | Summary                                            | Depends on                                                    |
| ---- | -------------------------------------------------- | ------------------------------------------------------------- |
| M-01 | Send the device time zone at registration ✅       | —                                                             |
| M-02 | Keep the account time zone in sync ✅              | M-01                                                          |
| M-03 | Sync the docs with the backend contract ✅         | —                                                             |
| M-04 | Welcome screen with the new illustration           | DS-01                                                         |
| M-05 | Nutrition profile data layer ✅                    | —                                                             |
| M-06 | Onboarding state and route guards ✅               | Refresh cookie device checks (a failure changes session code) |
| M-07 | Birth date, sex and measurements steps             | M-05, M-06                                                    |
| M-08 | Activity level and weight goal steps               | M-06, DS-01                                                   |
| M-09 | Save the answers with one `PATCH`                  | M-07, M-08; BE-03 for extreme profiles (not blocking)         |
| M-10 | "Set up or skip" screen                            | M-06, M-07, DS-01, confirmed texts                            |
| M-11 | Set a goal after skipping                          | **BE-01**; M-09, M-10, M-13, M-24                             |
| M-12 | Nutrition target data layer                        | —                                                             |
| M-13 | Scan Food home screen                              | M-02, M-12; design confirmation                               |
| M-14 | Photo upload spike: two photos → 202 (Android) ✅  | M-01                                                          |
| M-15 | Take or choose two photos, convert HEIC to JPEG    | M-14; BE-10; DS-02                                            |
| M-16 | Choose plate size and type, then upload            | M-15; BE-13 (not blocking)                                    |
| M-17 | Track the analysis and show the result             | M-16; DS-02                                                   |
| M-18 | Edit and delete recognized ingredients             | M-17; DS-03; BE-04 for failed items                           |
| M-19 | Add an ingredient manually                         | M-18; DS-03; BE-04 for failed meals                           |
| M-20 | Food Diary by day                                  | M-02, M-12, M-17; DS-03; BE-07 for names and photos           |
| M-21 | Open, edit and delete a diary meal                 | M-18, M-20                                                    |
| M-22 | Edit the calorie goal: (a) recommended, (b) custom | M-05, M-12, M-24; **BE-09** for (b)                           |
| M-23 | Delete the account                                 | M-24 (the button lives there)                                 |
| M-24 | Profile screen                                     | M-05, M-12; email and initials hidden until BE-06             |
| M-25 | Edit personal information                          | M-07, M-24                                                    |
| M-26 | Stabilize for the MVP release                      | All features; BE-12                                           |

## Onboarding approach (planned, M-05 to M-11)

- Registration creates a default profile (25 years, male, 170 cm, 70 kg, sedentary, maintain weight) and a target calculated from it. So every user has a profile, and its existence says nothing. The app must never compare values with these defaults to guess whether the user set them.
- **Two separate signals:**
  - **"The offer is still open"** is a flag on the device, set at registration and cleared by finishing or skipping. It alone controls the forced "set up or skip" offer right after registration. Login sets it to "no", so onboarding never opens after login.
  - **"The profile is personal"** would come from the backend (BE-01). It only controls the "Set your goal" reminder (M-11), never the route guard: a user who skipped sends no request, so a backend signal would force them back into onboarding.
- The steps collect birth date and sex, measurements, activity level, then weight goal, and save everything with one `PATCH /nutrition-profile` at the end. The backend recalculates the target in RECOMMENDED mode. Skip sends no request.
- Known limit: after a reinstall (Android) or on another phone the offer isn't shown again; the goal can still be edited in Profile.

## Backend contract (`a8f75c5`)

### Auth and time zone

Details in ARCHITECTURE.md, "Authentication" and "Time zone".

| Endpoint                              | Contract                                                                                                                       |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `POST /auth/register`                 | `{ email, password, confirmPassword, timezone }` → 201 `{ accessToken, refreshToken }`. Creates the default profile and target |
| `POST /auth/login`                    | `{ email, password }` → 200 `{ accessToken, refreshToken }`                                                                    |
| `POST /auth/refresh`, `/auth/logout`  | Read the refresh token only from the `HttpOnly` cookie `refresh_token_cookie` (`Path=/api/auth`). Refresh rotates it           |
| `GET /auth/email-availability?email=` | `{ available }`. Doesn't normalize the email; the app does                                                                     |
| `PUT /auth/timezone?timezone=`        | No body → 200, empty. 400 "Invalid timezone" for a zone Java doesn't know. Used by the M-02 sync                               |
| `POST /auth/logout-all`               | Exists; not used                                                                                                               |
| `DELETE /auth/delete-account`         | 204. Planned (M-23)                                                                                                            |

### Nutrition profile and target

| Endpoint                                 | Contract                                                                                                                                                                                                                                                                                                                      |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /nutrition-profile`                 | `{ userId, dateOfBirth, height, weight, sex, activityLevel, weightGoal }`                                                                                                                                                                                                                                                     |
| `PATCH /nutrition-profile`               | Any subset of `dateOfBirth` (18 or older), `height` (whole cm, 120–230), `weight` (kg, 30–300), `sex` (`MALE`, `FEMALE`), `activityLevel` (`SEDENTARY`, `LIGHTLY_ACTIVE`, `MODERATELY_ACTIVE`, `VERY_ACTIVE`), `weightGoal` (`LOSE_WEIGHT`, `MAINTAIN_WEIGHT`, `GAIN_WEIGHT`). In RECOMMENDED mode it recalculates the target |
| No `POST /nutrition-profile`             | Removed: the profile is created at registration                                                                                                                                                                                                                                                                               |
| `GET /nutrition-target`                  | `{ kcal, carbs, protein, fats, targetMode, formulaType, calculationType }`; `targetMode` is `RECOMMENDED` or `CUSTOM`                                                                                                                                                                                                         |
| `POST /nutrition-target/recommendations` | `{ formulaType: "MIFFLIN_ST_JEOR", calculationType: "BASIC" }` → the target; switches back to RECOMMENDED                                                                                                                                                                                                                     |
| `PUT /nutrition-target/custom`           | `{ carbs (1–1000), protein (1–500), fats (1–500) }` in grams → the target; the backend calculates kcal                                                                                                                                                                                                                        |

The target uses `fats`; meals and daily totals use `fat`.

### Meals

| Endpoint                                                        | Contract                                                                                                                                                                                                        |
| --------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /meals` (multipart)                                       | `photo1`, `photo2`, `plateSize` (`SMALL` 22 cm, `MEDIUM` 26 cm, `LARGE` 30 cm) and `plateType` (`DINNER_PLATE`, `SIDE_PLATE`, `DEEP_PLATE`, `BOWL`), **all required** → 202 `{ id, analysisStatus, createdAt }` |
| `GET /meals/{id}`                                               | `{ id, createdAt, status, processingError, grams, aiConfidence, total, items[] }`; each item `{ id, name, grams, total, per100g, status }`; `total` and `per100g` are `{ kcal, carbs, protein, fat }`           |
| `GET /meals?date=YYYY-MM-DD`                                    | The day's meals, same shape as above                                                                                                                                                                            |
| `GET /nutrition/daily?date=YYYY-MM-DD`                          | `{ date, kcal, carbs, protein, fat }`                                                                                                                                                                           |
| `POST /meals/{id}/products`                                     | `{ name, weight }` → 202 `{ id, status }`; nutrition is looked up asynchronously                                                                                                                                |
| `PUT /meals/{id}/products/{productId}/name`                     | `{ name }` → 202 (new lookup) or 204 (same name)                                                                                                                                                                |
| `PUT /meals/{id}/products/{productId}/weight`                   | `{ weight }` (above 0) → the item                                                                                                                                                                               |
| `PATCH /meals/{id}/products/{productId}/nutrition`              | Any of `kcalPer100g`, `carbsPer100g`, `proteinPer100g`, `fatPer100g` (0 or more) → the item                                                                                                                     |
| `DELETE /meals/{id}/products/{productId}`, `DELETE /meals/{id}` | 204. Deleting a meal also deletes its photos                                                                                                                                                                    |

- **Photos:** JPEG, PNG or WEBP, detected from the file content; up to 10 MB each and 21 MB per request. iPhone HEIC photos are rejected, so the app must convert them to JPEG before upload (M-15); renaming isn't enough.
- **Analysis lifecycle:** a meal is saved at upload; there is no confirm step, and discarding means deleting. `status` goes `PENDING` → `PROCESSING` → `COMPLETED` or `FAILED`, so the app polls `GET /meals/{id}`. `processingError` is `RECOGNITION_FAILED`, `NO_FOOD_DETECTED`, `FOOD_NOT_RECOGNIZED` or `NUTRITION_FETCHING_FAILED`. Items are `PENDING`, `COMPLETED` or `FAILED`; a `COMPLETED` meal can still contain `FAILED` items, so its totals are incomplete. The backend marks meals `FAILED` after about 5 minutes in `PENDING` or 1 minute in `PROCESSING`, and items after 1 minute in `PENDING`.
- **Days:** `GET /meals?date=` and `GET /nutrition/daily?date=` compute the day in the account's **stored** time zone, which is why M-02 must land before Home and Diary (M-13, M-20).

### Not in the backend yet

Meal name or type (Breakfast, Lunch…) and meal photo URLs (BE-07); changing plate size, plate type or total weight after upload (BE-08); the signed-in user's email (BE-06); a "personalized profile" marker (BE-01); password reset or change (product decision).

## Known backend issues and open questions

| Ref   | Issue                                                                                                                                                                                                                                                                                                          |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| BE-01 | No field says whether the profile is still the default. Needed for the "Set your goal" reminder (M-11)                                                                                                                                                                                                         |
| BE-02 | Offsets such as `+03:00` pass validation but break the database check (500). The docs offer them. The app never sends them                                                                                                                                                                                     |
| BE-03 | A target outside 800–8000 kcal returns 500, for custom targets and for recommended ones from extreme profiles                                                                                                                                                                                                  |
| BE-04 | Failed items and meals can't be rescued; fixing one of several failed items can leave a meal in `PROCESSING` until it fails                                                                                                                                                                                    |
| BE-05 | `GET /meals?date=` has no guaranteed order. The app sorts by `createdAt`                                                                                                                                                                                                                                       |
| BE-06 | No endpoint returns the user's email                                                                                                                                                                                                                                                                           |
| BE-07 | No meal name, type or photo URLs                                                                                                                                                                                                                                                                               |
| BE-08 | No way to change plate or total weight after upload                                                                                                                                                                                                                                                            |
| BE-09 | The design's custom goal asks only for calories; the backend needs carbs, protein and fats                                                                                                                                                                                                                     |
| BE-10 | Are two photos always required?                                                                                                                                                                                                                                                                                |
| BE-11 | Only if the refresh cookie device checks fail: accept the refresh token outside the cookie                                                                                                                                                                                                                     |
| BE-12 | No shared HTTPS test backend for QA                                                                                                                                                                                                                                                                            |
| BE-13 | No protection against duplicate uploads after a timeout                                                                                                                                                                                                                                                        |
| BE-14 | `statusChangedAt` is set only at insert (`@CreationTimestamp`), so the cleanup counts its 1- and 5-minute limits from creation, not from the last status change. A slow analysis, or an item renamed more than a minute after creation, can be marked `FAILED`. Found during M-14; needs the backend developer |
| —     | Existing migrations are edited in place, so local databases must be recreated after some updates                                                                                                                                                                                                               |

## Open design questions

- The drawer menu shows "Need help?" with the support email. It was in Figma when the menu was built; the current Figma may have dropped it. The app keeps it until the designer confirms.
- The back arrow on the "set up or skip" offer (`1536:7155`): the app omits it, because there is nothing to go back to after registration. What should it do?
- The remaining illustrations (DS-01: goal reminder, @2x/@3x of the M-08 characters), where the second photo is added and the analysis states (DS-02), Home, results and Diary details (DS-03), Profile field errors and the custom goal (DS-04).

## Pending device checks

None of these blocks other tasks.

- **Refresh cookie on iOS** (`SameSite=Strict` cookie sent with native requests). See ARCHITECTURE.md, "Cookies in React Native". Android passed on 2026-12-16 (cookie survives a restart, also right after a refresh).
- **iOS onboarding (M-06):** registration opens onboarding, a restart keeps it, and a token refresh during onboarding keeps it.
- **iOS time zone:** registration saves the iPhone's zone (M-01), and the sync picks up a zone change while the app is in the background (M-02).
- **iOS input clipping:** letters such as g, y and p aren't cut off in the Email and Password fields (PR #5).
- **Saving the onboarding answers (M-09), error paths, Android and iOS:** a failed save shows the message, keeps the answers and retries; "Skip for now" finishes without a request; a backend field error (for example the 18+ date) goes back to its step; taps and Back are ignored while saving; Back after finishing doesn't return to onboarding. The success path passed on Android on 2026-12-18; iOS is pending for all of M-09.
- **iOS photo upload (M-14):** no iOS device or tester is available now, so M-14 is verified on Android only.

## Next tasks

1. **M-12** (phase 4 of the roadmap: shared target data), then scan and analysis (M-15 to M-17).
