# MVP implementation plan

Each step is its own branch from `develop` and its own pull request. The order follows the dependencies between features.

Endpoints are from `foodlog-backend` `origin/develop` at commit `62de283` (2026-12-06, read from the source). They're relative to `EXPO_PUBLIC_API_URL`, which includes `/api`. All of them need `Authorization: Bearer <accessToken>`, except register, login, refresh, logout and the email availability check.

## Status

| Step                     | Status                                                         |
| ------------------------ | -------------------------------------------------------------- |
| 1. Auth                  | Done (PR #4); refresh cookie checks on devices are still open  |
| 2. Design system         | Done (PR #3)                                                   |
| 3. Profile onboarding    | Not started; blocked by the missing `GET /nutrition-profile`   |
| 4. Nutrition goals       | Not started; depends on step 3                                 |
| 5. Meal analysis         | **Next**                                                       |
| 6. Meals                 | Not started; depends on step 5                                 |
| 7. Dashboard, 8. History | Not started; blocked by missing endpoints (see Backend status) |
| 9. MVP hardening         | Not started                                                    |

## Backend status

| Needed by the app                                                               | Backend today                                                                                                                                                                                                 |
| ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Register, login                                                                 | `POST /auth/register`, `POST /auth/login` → `{ accessToken, refreshToken }` ✅ (the app uses only `accessToken`); `GET /auth/email-availability` → `{ available }` ✅ (does not normalize the email)          |
| Refresh session                                                                 | `POST /auth/refresh` ⚠️ returns both tokens but reads the refresh token only from the `HttpOnly` cookie; used through the native cookie store, device checks pending (see ARCHITECTURE.md)                    |
| Logout                                                                          | `POST /auth/logout` ✅; `POST /auth/logout-all` and `DELETE /auth/delete-account` also exist, not used by the app                                                                                             |
| Create / update nutrition profile                                               | `POST /nutrition-profile`, `PATCH /nutrition-profile` ✅                                                                                                                                                      |
| Read nutrition profile (to know if onboarding is done, prefill profile editing) | ❌ no `GET` endpoint                                                                                                                                                                                          |
| Target recommendations, current target, custom target                           | `POST /nutrition-target/recommendations`, `GET /nutrition-target`, `PUT /nutrition-target/custom` ✅ (custom kcal is derived from macros)                                                                     |
| Upload meal photos for analysis                                                 | `POST /meals` (multipart `photo1` and `photo2`, **both required**; JPEG, PNG or WEBP, up to 10 MB each; optional `plateSize` SMALL/MEDIUM/LARGE, default MEDIUM) → 202 `{ id, analysisStatus, createdAt }` ✅ |
| Read analysis result                                                            | `GET /meals/{id}` → `{ id, status, processingError, grams, aiConfidence, total, items[] }` ✅. Asynchronous: `status` is PENDING or PROCESSING until it becomes COMPLETED or FAILED, so poll                  |
| Edit detected items                                                             | add `POST /meals/{id}/products`, rename `PUT …/products/{pid}/name`, weight `PUT …/products/{pid}/weight`, nutrition `PATCH …/products/{pid}/nutrition`, delete `DELETE …/products/{pid}` ✅                  |
| Delete a meal                                                                   | `DELETE /meals/{id}` ✅                                                                                                                                                                                       |
| List meals for a day, daily totals (diary, dashboard, history)                  | ❌                                                                                                                                                                                                            |
| Meal name / meal type (Breakfast, Lunch…), plate type, meal photo URLs          | ❌ not in the API (all shown in Figma)                                                                                                                                                                        |
| Activity levels                                                                 | ✅ 4 values (`SEDENTARY`, `LIGHTLY_ACTIVE`, `MODERATELY_ACTIVE`, `VERY_ACTIVE`), as many as the Figma cards                                                                                                   |

The ❌ rows block the diary, dashboard, history and the onboarding gate. Agree on their request and response formats with the backend team before building those screens. Don't build against guessed endpoints.

## Steps

### 1. Auth: login, registration, session (done: PR #4)

- Done: the Figma email-first flow (Welcome → email → availability check → login or create password), the "Log out?" confirmation opened from Profile, SecureStore session, `Stack.Protected` guards, single-flight token refresh with one retry, and tests (client refresh rules, API request shapes, validation, session provider, screens, route guards).
- Open: device checks of the refresh cookie on Android and iOS (see ARCHITECTURE.md, "Cookies in React Native").
- Open: confirm on an iPhone that the Email and Password fields no longer clip letters such as g, y and p while typing (fix merged in PR #5, no device result recorded yet).
- After registration the user lands on the app home; the onboarding gate comes with step 3.

### 2. Design system pass (done: PR #3)

- Done: Figma tokens (colors, type scale, radii, sizes), fonts, icons, the `src/shared/ui` kit and the dev-only `/ui-kit` gallery. See ARCHITECTURE.md, "Theme and design tokens".
- Done: the app shell. That's the drawer navigation (`src/features/app-shell`, a full-screen menu with Scan food, Food Diary and Profile, plus the support email; no language switch) and `AppHeader` (logo + burger, or back + close). The three destinations are placeholders until their features are built.
- Open with the designer: the values tagged [U] in `src/shared/theme/tokens.js`.

### 3. Profile onboarding

Depends on step 1, and on a `GET /nutrition-profile` endpoint (or another agreed way to know whether a profile exists).

- Form for the profile fields from `CreateUserNutritionProfileRequestDto`, plus editing via `PATCH`.
- After registration, send users without a profile to onboarding.

### 4. Nutrition goals

Depends on step 3.

- Show recommendations, choose the target mode, enter a custom target, show the current target.

### 5. Meal analysis: photo to detected items (next)

Depends on step 1 and the analysis read endpoint. Both are ready.

Settle these before building the upload:

- **File parts in `FormData`.** The usual React Native form, `formData.append("photo1", { uri, name, type })`, does **not** work in this project. Expo SDK 58 replaces the global `fetch` with its own, which throws `Unsupported FormDataPart implementation` for such a part. `apiRequest` reports that as a network error, so the user would see "Can't reach the server" although nothing was sent.
  - Expo's `fetch` accepts a `Blob` or an object with a `bytes()` method. `File` from `expo-file-system` should fit, but that package is only installed through `expo`, so it would have to be added as a direct dependency.
  - No upload has been tried yet. Verify the chosen approach with a real photo against the running backend, on Android and iOS, with this project's SDK version and settings (`EXPO_PUBLIC_USE_RN_FETCH`, which switches back to React Native's `fetch`, is not set).
  - Passing Jest tests don't prove it: they mock `fetch`, and `jest-expo` replaces Expo's `FormData` patch.
- **Two photos.** The backend requires both `photo1` and `photo2`. Check that the Figma flow collects two photos, or agree on a change with the backend team.

Then build:

- Pick or take photos (`expo-image-picker`, which works in Expo Go; confirm the version with `npx expo install`).
- Choose the plate size and upload as multipart.
- Poll the analysis status with TanStack Query `refetchInterval` until it is COMPLETED or FAILED, with a cancel option.
- Review screen for the detected items.

### 6. Meals: edit, save, delete

Depends on step 5. The meal edit and delete endpoints exist.

- Edit detected items and weights. Nutrition values come from the backend's recalculation, never from the client.
- Save, edit and delete, invalidating the meals, dashboard and history queries.

### 7. Dashboard

Depends on steps 4 and 6, and on the daily totals endpoint.

- Today's calories and macros against the target, today's meals, loading, empty and error states.

### 8. History

Depends on step 6 and the meal list endpoint.

- Browse past days, see a day's meals, open a meal for editing.

### 9. MVP hardening

- Error and empty states reviewed on every screen.
- Accessibility pass (labels, touch targets, dynamic font size).
- Testing on a physical Android and iOS device.
- App icon and splash screen from the design.
- EAS Build configuration for internal distribution (a separate decision: it needs an Expo account).

## Recommended next task

Step 5 (meal analysis). It needs only auth, which is done, and endpoints that exist. Start with the two open questions listed there, because they decide how photos are picked and sent.

Meanwhile, ask the backend team for `GET /nutrition-profile` (step 3) and for the meal list and daily totals (steps 7 and 8), and run the open device checks from step 1.
