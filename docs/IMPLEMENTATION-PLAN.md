# MVP implementation plan

Each step is its own branch from `develop` and its own pull request. The order follows the dependencies between features.

Endpoints are from `foodlog-backend` `origin/develop` at commit `5a69a33` (read-only audit, 2026-12-01). They're relative to `EXPO_PUBLIC_API_URL`, which includes `/api`. All endpoints except `/auth/*` need `Authorization: Bearer <accessToken>`.

## Backend status

| Needed by the app                                                               | Backend today                                                                                                                                                                                |
| ------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Register, login                                                                 | `POST /auth/register`, `POST /auth/login` → `{ accessToken }` ✅                                                                                                                             |
| Refresh session                                                                 | `POST /auth/refresh` ⚠️ refresh token only via `HttpOnly` cookie (see ARCHITECTURE.md)                                                                                                       |
| Logout                                                                          | `POST /auth/logout`, `POST /auth/logout-all` ✅                                                                                                                                              |
| Create / update nutrition profile                                               | `POST /nutrition-profile`, `PATCH /nutrition-profile` ✅                                                                                                                                     |
| Read nutrition profile (to know if onboarding is done, prefill profile editing) | ❌ no `GET` endpoint                                                                                                                                                                         |
| Target recommendations, current target, custom target                           | `POST /nutrition-target/recommendations`, `GET /nutrition-target`, `PUT /nutrition-target/custom` ✅ (custom kcal is derived from macros)                                                    |
| Upload meal photos for analysis                                                 | `POST /meals` (multipart `photo1`, optional `photo2`, `plateSize` SMALL/MEDIUM/LARGE) → 202 `{ id, analysisStatus, createdAt }` ✅                                                           |
| Read analysis result                                                            | `GET /meals/{id}` → `{ id, status, processingError, grams, aiConfidence, total, items[] }` ✅. Asynchronous, so poll until COMPLETED or FAILED                                               |
| Edit detected items                                                             | add `POST /meals/{id}/products`, rename `PUT …/products/{pid}/name`, weight `PUT …/products/{pid}/weight`, nutrition `PATCH …/products/{pid}/nutrition`, delete `DELETE …/products/{pid}` ✅ |
| Delete a meal                                                                   | `DELETE /meals/{id}` ✅                                                                                                                                                                      |
| List meals for a day, daily totals (diary, dashboard, history)                  | ❌                                                                                                                                                                                           |
| Meal name / meal type (Breakfast, Lunch…), plate type, meal photo URLs          | ❌ not in the API (all shown in Figma)                                                                                                                                                       |
| Activity levels                                                                 | ⚠️ backend has 5 (`SEDENTARY` … `EXTRA_ACTIVE`), Figma shows 4 cards                                                                                                                         |

The ❌ rows block the diary, dashboard, history and the onboarding gate. Agree on their request and response formats with the backend team before building those screens. Don't build against guessed endpoints.

## Steps

### 1. Auth: login, registration, session

Depends on the foundation (done) and a decision on the refresh-token transport.

- Install React Hook Form and Zod (`npx expo install react-hook-form zod @hookform/resolvers`).
- `features/auth`: API functions, a session context, login and register screens, and `setAccessTokenProvider` wiring.
- Route groups `(auth)` and `(app)` with `Stack.Protected`.
- Sign-out, plus handling a 401 (refresh once, then sign out).
- Shared UI components the forms need: text field, button, form error.
- Tests: API functions, form validation, protected-route redirect.

### 2. Design system pass (in progress: `feature/design-system`)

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

### 5. Meal analysis: photo to detected items

Depends on step 1 and the analysis read endpoint.

- Pick or take photos (`expo-image-picker`, which works in Expo Go; confirm the version with `npx expo install`).
- Choose the plate size and upload as multipart.
- Poll the analysis status with TanStack Query `refetchInterval` until it is COMPLETED or FAILED, with a cancel option.
- Review screen for the detected items.

### 6. Meals: edit, save, delete

Depends on step 5 and the meal edit and delete endpoints.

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

Step 1 (auth). First, resolve the refresh-token transport with the backend team, because it decides how the session is stored. Step 2 can start at the same time if the Figma file is available.
