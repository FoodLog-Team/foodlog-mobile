# Architecture

This document records how FoodLog Mobile is structured and why. Update it when a decision changes.

## Goals

- Ship the MVP with as little code and as few dependencies as possible.
- Keep UI, data access and business rules apart, so features can be built and tested one at a time.
- Treat the backend as the source of truth. The app shows and edits backend data; it doesn't duplicate backend logic.
- Reuse before writing something new, and don't build for a possible future. The rules are in `CLAUDE.md`, "Engineering principles"; what to reuse for the planned screens is in "Reuse in the planned features" below.
- Keep the non-UI code (API types, request functions, error handling) portable to the future Next.js web app.

## Feature-based structure

```
src/
  app/                     Expo Router routes (thin)
  features/
    app-shell/             Root navigator and route guards, drawer menu, placeholder screens
    auth/                  Login, registration, session, token refresh, logout
    dev/                   UI kit gallery (development only)
    edit-goal/             Edit goal screen: Personalized and Custom goal
    onboarding/            "Set up or skip" offer and the four steps after registration
    profile/               Profile screen, user nutrition profile (age, sex, weight, activity…): data layer, validation and options
    nutrition-goals/       Daily calorie and macro target: data layer, validation and the "Daily calories" row on Profile
    dashboard/             Planned: today's totals compared to targets
    meal-analysis/         Planned: photo selection, upload to Cloudinary, AI recognition, scan results
    meals/                 Planned: editing ingredients, deleting meals
    history/               Planned: past days and meals
  shared/
    api/                   HTTP client, ApiError, QueryClient, query keys used by several features
    config/                Public env config, support contact
    hooks/                 Hooks used by 2+ features (useConfirmLeave)
    providers/             App-wide providers
    storage/               Secure token storage
    theme/                 Design tokens, fonts, theme hooks
    ui/                    Reusable presentational components
```

Feature folders are created when the feature is implemented, not in advance. Only `app-shell`, `auth`, `dev`, `edit-goal`, `onboarding`, `profile` and `nutrition-goals` exist so far.

### Feature module responsibilities

| Feature           | Owns                                                                                                                      | Depends on               |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| `app-shell`       | The root navigator with its route guards, the drawer and its menu, placeholders for screens not built yet                 | auth                     |
| `dev`             | The `/ui-kit` gallery, including the session debug panel from `auth/dev`                                                  | auth                     |
| `auth`            | Login/register screens, the session context (is the user signed in?), storing and refreshing tokens, sign-out             | shared                   |
| `onboarding`      | The offer after registration, and the four steps (also opened by Set Goal), saving all answers with one request           | auth, profile            |
| `profile`         | The Profile screen, reading and updating the nutrition profile (the backend creates it at registration), the user's email | auth                     |
| `nutrition-goals` | Calculated recommendations, choosing a target mode, custom targets                                                        | shared                   |
| `edit-goal`       | The screen that changes the goal: activity level and weight goal, or custom macros                                        | profile, nutrition-goals |
| `dashboard`       | Today's calories and macros against the target                                                                            | nutrition-goals, meals   |
| `meal-analysis`   | Picking or taking photos, uploading them to Cloudinary, creating the meal, tracking the analysis, showing the result      | auth                     |
| `meals`           | Editing the ingredients of a meal and deleting it                                                                         | meal-analysis            |
| `history`         | Listing past days and their meals                                                                                         | meals                    |

Inside a feature:

```
features/meals/
  api/          meals-api.ts: request functions and response types, using apiRequest
  hooks/        use-meals.ts: TanStack Query hooks and query keys
  components/   UI only this feature uses
  screens/      Screen components that routes render
```

A feature adds other folders when it needs them. `auth` also has `session/` (provider, store and time zone sync), `lib/` (validation, email normalization, device time zone) and `dev/` (debug tools). `profile` has `api/`, `hooks/` and `lib/validation.ts` (M-05): form rules for the birth date, height, weight and options. They are early validation only; the backend validates again and stays the source of truth. The 18+ check uses the device's local date while the backend uses its own, so on the day a user turns 18, or around midnight, the backend can still reject a date the app accepted.

### Dependency rules

- `src/app` → `features` → `shared`. Never the other way around.
- `src/shared` must not import from `features` or `app`. ESLint enforces this (`no-restricted-imports` in `eslint.config.js`).
- A feature may use another feature's public hooks, e.g. the dashboard reads meals through `meals/hooks`. It must not reach into another feature's components or API internals.
- Code moves to `shared/` only when a second feature needs it. This includes query keys: `NUTRITION_TARGET_QUERY_KEY` is in `src/shared/api/query-keys.ts`, because `nutrition-goals` reads and saves the target and `profile` invalidates it. Neither feature imports the other for that.

## Routing

Expo Router with file-based routes in `src/app/`. Route files only connect a URL to a feature screen:

```tsx
// src/app/(auth)/login.tsx
export { LoginScreen as default } from "@/features/auth/screens/login-screen";
```

Navigation structure, with the routes that don't exist yet marked as planned. It follows the Figma design, which uses a **full-screen drawer menu** (logo + close, then Scan food, Food Diary and Profile), not tabs. The app still shows "Need help?", which the final design no longer has; M-27 removes it and applies the new card look:

```
src/app/
  _layout.tsx               Root: fonts, theme variables, providers, error boundary, RootNavigator
  (auth)/                   Signed-out routes
    _layout.tsx             Stack
    index.tsx               Welcome
    email.tsx
    login.tsx
    create-password.tsx
  (app)/                    Signed-in routes
    _layout.tsx             Stack
    (drawer)/               Scan food and Food Diary are placeholders until their features are built
      _layout.tsx           Drawer
      index.tsx             Scan food (home)
      diary.tsx             Food Diary
      profile.tsx           Profile: saved data, or "Set Goal" for a default profile (M-24)
    log-out.tsx             "Log out?" confirmation, opened from Profile
    edit-goal.tsx           Edit the goal: Personalized or Custom, opened from Profile (M-22)
    personal-information.tsx  Edit birth date, sex, weight and height, opened from Profile (M-25)
    set-goal/               The onboarding steps, opened with Set Goal on Profile (M-24)
      _layout.tsx           Stack with its own form draft
      basics.tsx, measurements.tsx, activity.tsx, weight-goal.tsx
    scan/…                  Planned: photo → plate size → result → edit (modal stack, back + close)
    meals/[id]…             Planned: meal details and editing
  (onboarding)/             Right after registration only (M-06)
    _layout.tsx             Stack
    index.tsx               "Set up or skip" offer: Set Goal or Skip (M-10)
    basics.tsx              Step 1: date of birth and sex (M-07)
    measurements.tsx        Step 2: weight and height (M-07)
    activity.tsx            Step 3: activity level (M-08)
    weight-goal.tsx         Step 4: weight goal, saves the answers (M-08, M-09)
  (dev)/ui-kit.tsx          Design-system gallery, reachable only in development (__DEV__)
```

The `(onboarding)` group has its own guard: it opens only right after registration, never after login (see "Onboarding state" below and IMPLEMENTATION-PLAN.md, "Onboarding approach"). Its screens live in `features/onboarding`.

The drawer uses Expo Router's `Drawer` (`expo-router/drawer`). Expo Router 58 bundles its own copy of the React Navigation drawer, so `@react-navigation/drawer` isn't installed. The drawer does need `react-native-gesture-handler` and `react-native-reanimated`, which are in `package.json`. It's configured with `drawerStyle.width: "100%"` and custom content built from `DrawerItem`. The shell lives in `src/features/app-shell`: `RootNavigator` (route guards, see "Authentication"), `AppDrawer` (navigator options and the connection to the menu), `DrawerMenu` (presentational, tested) and placeholder screens for destinations not built yet. The root layout wraps the app in `GestureHandlerRootView` for the drawer's gestures. Screens draw their own `AppHeader` (from `src/shared/ui`), so navigator headers are off. Out of MVP scope: Apple/Google sign-in and guest mode (both gone from the current Figma), and the Language (EN/UA) switch (still in Figma).

Access control uses Expo Router's protected routes (`Stack.Protected`) with the session state from `auth`, instead of redirecting inside each screen. Typed routes (`experiments.typedRoutes`) are enabled, so `href` values are type-checked.

## API layer

`src/shared/api/client.ts` wraps the platform `fetch`. I chose plain `fetch` over Axios because:

- It needs no dependency, and React Native and Next.js both provide it.
- The backend's requests use JSON or have no body and don't need anything Axios adds.
- Interceptor-like behavior (attaching the token, refreshing it) fits in one small function.

The client:

- builds URLs from `EXPO_PUBLIC_API_URL` (which includes the backend's `/api` context path);
- sends JSON bodies. It also accepts `FormData`, which nothing uses now that photos go to Cloudinary;
- adds `Authorization: Bearer <token>` from the session handlers that the auth feature registers (`setSessionHandlers`), and on a 401 refreshes the token once and retries once (see "Authentication");
- sends `credentials: "include"`, so the native cookie store handles the refresh cookie;
- applies a timeout to each attempt (30 seconds by default, until the response arrives) and supports cancellation through `AbortSignal`;
- turns every failed request into an `ApiError`. The one exception is a missing `EXPO_PUBLIC_API_URL`, which throws a `ConfigError` before anything is sent; `getErrorMessage` shows it as the generic "Something went wrong" text.

On iOS and Android the global `fetch` is Expo's (`expo/fetch`), not React Native's: `expo/src/winter/runtime.native.ts` replaces it unless `EXPO_PUBLIC_USE_RN_FETCH` is set, and this project doesn't set it.

**One exception:** the photo upload to Cloudinary doesn't go through `apiRequest`, because it is another company's server. It must never get our access token. See the next section.

### Photo upload

Backend contract `ab596c5`, read from code (unchanged since `137c737`). **Not tested on a phone yet:** M-16 (a) proves it. The endpoints and fields are in IMPLEMENTATION-PLAN.md, "Meals".

1. `POST /photos/upload-signatures` (our API, through `apiRequest`) returns the Cloudinary account and two signed parameter sets.
2. Each photo goes straight to Cloudinary.
3. `POST /meals` (our API, JSON) sends `publicId`, `version` and `signature` from Cloudinary's answers, with the slot, plate size and plate type.
4. `GET /meals/{id}` is polled for the result. It also returns the photo URLs.

An expired access token is refreshed in step 1, before any photo is sent.

**Upload method: `File.upload(url, options)`** from `expo-file-system`. Checked in the installed 58.0.14: type definitions, JavaScript and native code for both platforms. It sends from disk, reports progress (`onProgress`) and can be cancelled (`signal`). `File.createUploadTask` exists too, but adds only manual control we don't need. The package isn't a direct dependency yet; M-16 (a) adds it with `npx expo install`.

| Option        | Value                                                                               | Why                                                                                                                       |
| ------------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `uploadType`  | `UploadType.MULTIPART`                                                              | The default sends the raw file                                                                                            |
| `fieldName`   | `"file"`, always explicit                                                           | The type comment calls it the default, but both native versions fall back to the **file's name**. Cloudinary needs `file` |
| `mimeType`    | `"image/jpeg"`                                                                      | Photos are converted first (M-15)                                                                                         |
| `parameters`  | `api_key`, `public_id`, `timestamp`, `signature`, `overwrite: "false"`, all as text | `overwrite=false` is part of the signature, but isn't in the backend's answer                                             |
| `sessionType` | `"foreground"`                                                                      | iOS defaults to a background session, which the system may continue or repeat on its own                                  |
| `signal`      | Our own time limit and Cancel                                                       | There is no timeout option                                                                                                |

The result is `{ status, body, headers }`, with `body` as text. **Non-2xx answers don't throw,** so check `status`. It throws when the file can't be read, the request fails or it is cancelled. Turn failures into `ApiError` in `features/meal-analysis/api`, so screens keep using `getErrorMessage`. Cloudinary's errors look like `{ "error": { "message": "…" } }`.

#### When an upload fails

First decide whether the result is known:

- **Confirmed failure:** Cloudinary answered with a 4xx code. The photo was not accepted.
- **Unknown result:** no usable answer arrived, so the photo may or may not be stored. The upload throws the same kind of error when the phone was offline and when the connection broke after sending.

| Upload result                                                         | Type                         | What the app does                                                                                                      |
| --------------------------------------------------------------------- | ---------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| 200 with `public_id`, `version` and `signature`                       | Success                      | Keeps all three for `POST /meals`                                                                                      |
| 400: bad file or parameters                                           | Confirmed, permanent         | Doesn't repeat this photo; asks for another one                                                                        |
| 401, 403, 404: keys, signature or account setup                       | Confirmed, permanent         | Shows a general error. A new signature from the same wrong setup won't help, unless the old one had expired (next row) |
| Signature received more than one hour ago                             | Confirmed, fixable           | Gets a new signature, then uploads. Decided by its age, not by the error code, and checked before each upload          |
| 420: too many requests                                                | Confirmed, temporary         | Asks the user to try again later. The same signature works while it is valid                                           |
| Offline, connection lost, our time limit                              | **Unknown**, temporary       | When the user taps retry: new signature, then this photo again                                                         |
| 5xx                                                                   | **Unknown**, temporary       | Same                                                                                                                   |
| 200 without the three values, for example only `{ "existing": true }` | Stored, but not usable by us | Same. Never guess the values                                                                                           |

A new signature brings a new `publicId`. That matters after an unknown result: with `overwrite=false`, Cloudinary skips an upload to an existing `publicId`, and documents only `{ "existing": true }` as the answer. If the first upload did succeed, that copy stays unused. A photo that already uploaded is kept, and photos from different signature requests can be combined. A 401 from Cloudinary says nothing about our session, so it must not refresh our token or sign the user out.

| `POST /meals` result                          | Type                               | What the app does                                                                                                                                                             |
| --------------------------------------------- | ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 202                                           | Success                            | Opens the meal                                                                                                                                                                |
| 400 "Invalid photo"                           | Confirmed, permanent for this body | Doesn't resend it. The backend gives no reason, so the user starts again with the photos                                                                                      |
| Offline, connection lost, our time limit, 5xx | **Unknown:** the meal may exist    | Loads the day's meals and looks for a photo URL that contains our `publicId`. Found: opens it. Not found: offers a retry with the same body, which can't create a second meal |

Nothing is retried automatically, and photos and plate choices are kept after every failure.

**Unresolved:**

| Question                                                                                                                                     | Answered by                     |
| -------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- |
| Does the answer for an existing photo also contain `version` and `signature`? The docs show only `existing`                                  | Phone test, M-16 (a)            |
| Which codes do an expired signature, a wrong signature and a damaged file really return? If they overlap, 400 and 401 get one shared message | Phone test, M-16 (a)            |
| Does our backend accept a real Cloudinary answer?                                                                                            | Phone test, M-16 (a)            |
| Can a photo be stored although Cloudinary answered 5xx?                                                                                      | Not documented; stays "unknown" |
| The same photos sent to `POST /meals` twice should give a 500. Can it return the saved meal?                                                 | Backend developer (BE-13)       |
| Who deletes unused uploads?                                                                                                                  | Backend developer (BE-17)       |

#### What still counts from the M-14 spike

M-14 (2026-12-15, Android, Expo Go) proved the **old contract**, where both photos went to our API in one multipart request. That method no longer works. Still useful: two photos of 1.07 MB together took 1331 ms over a phone hotspot, and Android's picker can return `content://` files without an extension. Compression was never tested. Starting point for M-15: a long edge of about 1600–2048 px and JPEG quality of about 0.7–0.8. The backend accepts only JPEG, PNG and WEBP, so HEIC must be converted; renaming the file isn't enough.

### Saving ingredient changes

The design has one "Save change" button, but every change is its own request, and some of them interfere (BE-16, read from code): a rename that finishes after a weight change restores the old weight, and adding a product while the meal is processing returns 409. With two renames at once, the first to finish marks the meal `COMPLETED` too early. So the app sends them in this order:

1. deletes;
2. weights;
3. renames and added products, **one at a time**, polling the meal after each until it is `COMPLETED` or `FAILED`.

If one fails, stop, keep what the user typed and say what wasn't saved.

### Meal names

The AI creates the name during the analysis, and the user can change it with `PUT /meals/{id}?name=` (since `e0ccb33`). The backend's rules are in IMPLEMENTATION-PLAN.md, "Meals". In the app:

- **Showing it:** the scan screen shows its progress view until the first analysis ends, not the name. Everywhere else, show `name` as returned. Don't compare it with "Not available" or "Not recognized"; use the meal's status for decisions.
- **Renaming:** offer it only after the first analysis has ended, because the AI's answer replaces a name typed before that.
- **Checking it:** trim it and allow 1 to 255 characters. The backend checks only for a blank name, and a longer one should give a 500.
- **After saving:** the answer is the whole meal. Put it in the meal's query and refresh the day's list.

### Reuse in the planned features

| Need                                  | Reuse                                                                                                       | Change, made in that task                                                                                                   |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Dates in Home and Diary               | `localToday`, `daysInMonth`, `compareCalendarDates`, `formatIsoDate` (`features/profile/lib/validation.ts`) | Move to `shared/lib` at the second use. Own month grid, no calendar library                                                 |
| Delete profile                        | The `LogOutScreen` layout                                                                                   | One shared confirmation layout                                                                                              |
| Plate screen, header of the scan flow | `SelectableCard`, `AppHeader` with `onClosePress`                                                           | None                                                                                                                        |
| Email on the Profile screen (M-24)    | The existing profile query and the target query from M-12                                                   | From `GET /users/me`, use only `email`. Edits already update the other two queries, and a second cached copy could disagree |
| Upload errors                         | `ApiError`, `getErrorMessage`                                                                               | None                                                                                                                        |
| Set Goal card on Home (M-11)          | The `(app)/set-goal` routes and `isDefault` in the profile query (M-24)                                     | Where the flow returns after saving, if not to Profile                                                                      |

Response bodies aren't validated at runtime. Feature API modules declare TypeScript types that mirror the backend DTOs. If a response turns out to be unreliable, add a Zod schema in that feature's `api/` file.

### Errors

`ApiError.kind` is one of `http`, `network`, `timeout`, `aborted` or `invalid-response`. For `http` errors, `status` holds the status code and `fieldErrors` holds the validation messages.

The parser handles the backend's actual formats, from `GlobalExceptionHandler`:

- `{ status, message, timestamp }`
- `{ status, message, errors: { field: string[] }, timestamp }` for validation errors
- Spring's `ProblemDetail` (`title`, `detail`) for Spring MVC's own exceptions, e.g. the 401 for a missing refresh cookie
- empty bodies, e.g. a 401 from the security filter

`getErrorMessage(error)` returns user-facing English text. It shows the backend message for 4xx errors, a generic message for 5xx, and fixed messages for network failures and timeouts. The root `ErrorBoundary` catches render errors.

## Authentication

Built in `src/features/auth`, following the Figma email-first flow: Welcome → email → `GET /auth/email-availability` → "Welcome back" (login) for a registered email or "Create a password" (registration) for a new one. Apple/Google sign-in and guest mode ("Skip") are out of the MVP.

**Welcome (M-04, Figma `1536:7206`):** the logo, the greeting in the H3 style, "Get started" (opens Email) and the plate picture, Figma's bitmap exported at 3x (`assets/illustrations/plate_on_welcome_screen.png`, 837×690) and shown at 279×230; it is decorative. Gaps of 48, 32 and 48 were read from the rendered frame and are approximate. The screen scrolls, so small phones and large system text don't overlap. The Registration copy of the frame (`362:1329`) is the same apart from a few pixels.

- Android device check (M-04, 2026-12-18, by the developer): passed. Signed out, Welcome matches Figma `1536:7206`; "Get started" opens Email; with the largest system font size the greeting wraps and the screen scrolls with nothing overlapping. A small (about 320 wide) screen was not reported separately. iOS is pending QA.

The forms use React Hook Form with the Zod schemas in `lib/validation.ts`. The password rule is the same regular expression as the backend's `StrongPasswordValidator`. Login and registration both store the returned access token through `signIn`, and the route guard then opens the app.

### Backend contract (read from `foodlog-backend` `origin/develop` `ab596c5`, 2026-12-24)

- `POST /auth/register` `{ email, password, confirmPassword, timezone }` → 201 `{ accessToken, refreshToken }`. `confirmPassword` is required; Figma has one password field, so the app sends the same value in both. `timezone` is required (see "Time zone"). 409 when the email is taken. Registration also creates a default nutrition profile and a recommended target (see IMPLEMENTATION-PLAN.md).
- `POST /auth/login` `{ email, password }` → 200 `{ accessToken, refreshToken }`, 401 for wrong credentials. The password is also checked against the strength rule, so a weak password gets a 400 (the app shows the same "Incorrect password" text).
- `GET /auth/email-availability?email=` → `{ available }`. It does **not** normalize the email, while the database stores emails trimmed and lower-cased. The app always sends `email.trim().toLowerCase()` (`normalizeEmail`).
- The access token is a JWT valid for 15 minutes, and the refresh token is valid for 30 days. Both lifetimes and the cookie path are backend environment settings; the values here are from its `.env.example`.
- The refresh token is set as an `HttpOnly`, `SameSite=Strict` cookie `refresh_token_cookie` on `Path=/api/auth`. Since `e8f7a0b` (2026-12-06) it's also in the response body of register, login and refresh. The app ignores that field: its `AccessTokenResponse` type declares only `accessToken`. `Secure` is configurable and defaults to on, so local HTTP development needs `REFRESH_TOKEN_COOKIE_SECURE=false` in the backend `.env`. `POST /auth/refresh` still reads the token **only from the cookie**, and rotates it. Reusing an already rotated token revokes all of the user's sessions. Refresh errors: 401 (missing, expired, revoked) or 404 (unknown).
- `POST /auth/logout` also reads only the cookie. It revokes the refresh token and always clears the cookie (204, also without a cookie; 401/404 for an invalid token). An issued access token stays valid until it expires.
- `PUT /users/me/timezone?timezone=` changes the stored time zone. It needs the access token, has no body and answers 200 with an empty body. Until `137c737` the path was `PUT /auth/timezone`; the app uses the new one since M-28 (see "Time zone").
- `POST /auth/logout-all` and `DELETE /users/me/delete-account` (204, before `e0ccb33` under `/auth`) exist, but the app doesn't use them yet. Account deletion is planned (M-23).
- `GET /users/me` returns `{ email, userNutritionProfile, nutritionTarget }`. The app uses only `email` from it, on Profile (M-24). The profile also contains `isDefault` (see "Onboarding state" in this file and IMPLEMENTATION-PLAN.md).

### Session

- `sessionStore` keeps the access token in memory and in SecureStore (`tokenStorage`). The app never reads or stores the refresh token itself; it relies on the native cookie store.
- `AuthProvider` (mounted in the root layout under the QueryClientProvider) restores the session at startup while the splash screen stays up. A stored access token means signed in. It isn't checked with the backend at startup, so an expired one is refreshed on the first 401. A SecureStore read error counts as signed out.
- `AuthProvider` also exposes `{ status, signIn, signOut }` through `useAuth()`, and registers the session handlers with the API client. `signIn(accessToken, { acceptedTimeZone })` takes an optional zone the backend already stored (see "Time zone").
- The root `RootNavigator` (`features/app-shell`) guards three groups with `Stack.Protected`: `(auth)` when signed out, `(onboarding)` when signed in with the onboarding flag, `(app)` when signed in without it; `(dev)/ui-kit` only with `__DEV__`. It renders nothing until the session is restored. Each guard has an explicit `redirectTo` with the entry for the current session: `/(auth)` when signed out, `/(onboarding)` with the onboarding flag, `/(app)/(drawer)` otherwise. So when the guards switch while a now-guarded screen is shown (registration, onboarding finished, logout, a lost session), the stack goes to that entry instead of Expo Router's implicit fallback, which picks the first unguarded route in its own sort order: in development `(dev)/ui-kit` tied with `(onboarding)` there and opened after registration. Each entry must stay its group's `index`, because the redirect resolves to the group's `index` (an `initialRouteName` or a top-level route ends on "Unmatched route"). `root-navigator-test.tsx` covers this, including the routes in Metro's alphabetical order.

### Onboarding offer and steps (M-07 to M-10)

- One React Hook Form draft for the whole wizard (`features/onboarding/components/onboarding-form-provider.tsx`), mounted by the layout around the steps, so answers survive Back and Continue. The layout also tells the provider what differs between registration and Set Goal: the steps' addresses, what happens after saving, and whether the user can skip (`OnboardingFlow`). It uses `nutritionProfileFormSchema` from `features/profile` (M-05); each step checks its own fields with that schema's field rules (`hooks/use-onboarding-step.ts`) and enables Continue only when they pass. The steps send nothing; step 4 saves all answers at once (below). Killing the app drops the draft on purpose.
- The four steps' order, routes, fields and the indicator's total live in `features/onboarding/lib/steps.ts`.
- **Birth date fields:** DD / MM / YYYY in the whole app (team decision, 2026-12-28), although the onboarding frames in Figma still show MM / DD / YYYY. The parts are stored by name, so the order on screen never affects the value; the API gets `YYYY-MM-DD`. `BirthDateInput` and `SexOptions` live in `features/profile/components`, next to their rules and options, and know nothing about the form that uses them.
- **Offer (M-10, `screens/onboarding-offer-screen.tsx`, Figma `1536:7155`).** The onboarding entry right after registration: "Your Profile Is Ready!", one line of explanation, "Set Goal" (opens step 1) and a text-only "Skip", which only calls `finishOnboarding()` and sends no request; a ref ignores a second tap. The texts are Figma's, confirmed by the developer on 2026-12-18. The plate picture is Figma's bitmap, exported at 3x (`assets/illustrations/plate_on_set_up_or_skip_screen.png`, 693×690) and shown at 231×230; it is decorative. Gaps were read from the rendered frame and are approximate.
  - **No back arrow, unlike Figma:** after registration there is nothing to go back to, so the screen has none and Android Back leaves the app, as on Welcome (`root-navigator-test` checks that nothing is left to go back to). What Figma's arrow should do is an open designer question.
- Android device check of the offer (M-10, 2026-12-18, by the developer): passed. Registration opens the offer with no Scan Food flash and the screen matches Figma `1536:7155`; Set Goal opens step 1, Back from step 1 returns to the offer, and finishing all four steps opens Scan Food; Skip opens Scan Food and it stays after killing and reopening the app; Android Back on the offer closes the app instead of showing registration. iOS is pending QA.
- The whole flow ships: the steps are no longer development-only (they were behind `Stack.Protected guard={__DEV__}` until M-10). Back on step 1 returns to the offer.
- **Saving (M-09, `hooks/use-submit-onboarding.ts`).** Continue on step 4 sends exactly one `PATCH /nutrition-profile` with all six fields (`toUpdateRequest` from M-05), and only after it succeeds calls the flow's `onFinish`. After registration that is `finishOnboarding()`; the route guards then swap onboarding for Scan Food, so Back can't return. After Set Goal it returns to Profile. The backend recalculates the target in the same transaction; the app calls nothing else and computes nothing. The mutation hook stores the returned profile and refetches the target without waiting for it.
  - One action at a time: a ref ignores further taps on Continue or Skip until a failure releases it. While saving, Continue shows a spinner and Back is blocked (header arrow, Android back, iOS swipe).
  - A 400 with field errors sets each message on its field (error type `server`) and goes back (`router.dismissTo`) to the first step that owns one, where it shows right away and keeps Continue disabled until the field changes (`useOnboardingStep` clears it).
  - Any other failure (5xx, network, timeout) keeps the user and every answer on step 4 with the message above Continue; Continue retries, and "Skip for now" finishes onboarding without a request. A 500 from an extreme profile (BE-03) saves nothing, because profile and target are updated in one transaction, so retrying the same answers is safe. These error texts and the Skip button aren't designed in Figma `[U]`.
- Screens use `FormScreenLayout` (`shared/ui`, moved from `auth` because two features need it) with its step indicator. The date has three equal number fields (MM, DD, YYYY as in Figma) that move the focus forward when a part is full; messages appear once the date is complete or after the user leaves a field, so a disabled Continue always comes with a reason.

- Steps 3 and 4 (M-08) show one full-width selectable card per option, as a radio group, with Continue pinned to the bottom (`FormScreenLayout` `footer`, 16 above the safe area). The options and their Figma titles and descriptions live in `features/profile/lib/options.ts`, because Edit goal (M-22) uses them too; "Highly active" stores `VERY_ACTIVE` (Figma's "Highly activeely active" is a typo, DS-05). **Illustrations:** each card shows its Figma bitmap (the `image 3` layer inside the `Imagen/activity` / `Imagen/calorie target` instances), exported at 1x into `assets/illustrations/` and listed per option in `options.ts`. `OptionIllustrationSlot` (`src/shared/ui`) puts it in a 62×79 slot, centered and not clipped, left of the text; `SelectableCard` with `mediaPosition="start"` then uses Figma's 12 left padding and 11 to the text (text at 85). The same picture in both states; it is decorative for screen readers. Only 1x files exist so far: adding `name@2x.png` / `name@3x.png` next to them sharpens them on dense screens without code changes.
- Android device check of saving (M-09, 2026-12-18, by the developer, local backend): the success path passed. After all four steps, Continue finished onboarding and opened Scan Food. `GET /nutrition-profile` returned all six answers as entered (`2000-01-01`, `FEMALE`, 199, 60, `VERY_ACTIVE`, `GAIN_WEIGHT`), and `GET /nutrition-target` returned recalculated `RECOMMENDED` values (3081 kcal, 424 g carbs, 154 g protein, 86 g fat; `MIFFLIN_ST_JEOR`, `BASIC`). **Not yet checked on a device** (only covered by the screen tests): the failure message with retry and "Skip for now", a backend field error going back to its step, taps and Back while saving, and Back after finishing. iOS is pending QA.
- Android device check of steps 3 and 4 (2026-12-17, by the developer): the activity level and weight goal screens with the Figma look show all 7 illustrations correctly and the layout looks right. Steps 1 and 2 in their new look were checked the same day. iOS is still to check.
- Android device check (2026-12-16, Expo Go): steps 1 and 2 open from "Start setup (dev)"; date entry with the forward focus move, validation, sex selection, weight and height work; Back and Continue keep every answer, also after returning to the entry. iOS is pending QA.
- Figma comparison (2026-12-17, design row on the "Design and prototype" page: `551:1608`, `561:1909`, `589:2203` and its filled copy, `610:2522`, `684:1454`, `688:1558`, `688:1619`; read from the rendered canvas in view-only mode because the Figma MCP call limit was reached). The code follows them for texts, colors, sizes and spacing; see "Onboarding visual spec" below. Known differences: the height placeholder ("170" instead of Figma's "60", which is below the backend minimum); the sex cards are equal (Figma: 165 and 162 wide); Figma colors step 1's typed date #2F3232 but step 2's typed values #171717, and the app uses #171717 for both. The "Prototype for Mobile" copies of these frames (`1358:*`, `1369:*`) are older: the same illustration on every card and other goal texts.

#### Onboarding visual spec (measured from Figma)

| Element                  | Figma                                                                                                                                                                                                                                  |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Header                   | Back 44×44 at 16; indicator at y 68 (8×8 dots #CDD5D5, 20×8 pill #77A6AC, 8 apart); logo at y 108; title H2 at y 196, centered                                                                                                         |
| Content                  | 24 below the title                                                                                                                                                                                                                     |
| Step 1                   | "Let's start with the basics"; label "Enter your date of birth" (body, #2F3232), 8 above three equal 48-tall fields ~9 apart; 16; "What is your sex?", 10 above Female and Male cards (48 tall, 16 apart); Continue 24 below the cards |
| Step 2                   | "Your current measurements"; "Enter your weight" / "Enter your height" fields, 24 apart; Continue 24 below                                                                                                                             |
| Steps 3 and 4            | "What's your activity level?" / "Choose your goal to set your daily calorie target."; cards 343×108, 16 apart; Continue pinned 16 above the bottom                                                                                     |
| Input                    | 48 tall, radius 8, text 8 from the left; outline #5D6060 empty or focused, #171717 filled; placeholder #868D8D; unit suffix #2F3232                                                                                                    |
| Selectable card          | Fill #F5F4EB, 1px #868D8D outline; selected fill #CDD5D5, outline #77A6AC; radius 8; padding 16; title H4 (Nunito SemiBold 18) #171717, description body #2F3232, 8 apart                                                              |
| Primary button, disabled | Fill #77A6AC, text #CDD5D5 (also the kit's Button 394:1440)                                                                                                                                                                            |

### Profile and Set Goal (M-24)

- **Two designs, chosen by the backend's `isDefault`:** `false` shows the cards "Your goal" and "Personal information" (Figma `992:2312`); `true` shows "Set your personal calorie goal" with "Set Goal" and a picture instead (`1832:5844`), so default values never look like the user's own. Header, avatar, email and "Log out" are the same in both. While the profile loads or fails, neither design is shown; Log out still works.
- **Data:** three independent queries: profile, email and target. A failed email or target affects only its own line. Loaded data stays visible when a refresh fails; "Daily calories" then shows the last value with a retry below it.
- **Features stay independent:** `profile` doesn't import `nutrition-goals`. The route `(app)/(drawer)/profile.tsx` passes `DailyCalories` into `ProfileScreen`.
- **Avatar:** the first letter of the email (`getProfileInitials`), confirmed by the designer. The app has no user name.
- **Set Goal reuses the onboarding steps** under `(app)/set-goal`. The `(onboarding)` group can't be opened from Profile, because its guard is closed after onboarding, and reopening it would send the user back there after a restart. Set Goal never touches `needsOnboarding`. It starts empty, has no skip button, and Back on step 1 returns to Profile.
- **Lost answers (Set Goal only).** The backend commits before it writes its answer, so a network error, a timeout, an unreadable answer or a 500 doesn't prove that nothing was saved (`isSaveUncertain`; only 400, 401 and 404 do). The app then loads the profile once, for at most 10 seconds (`useCheckProfileSaved`). If `isDefault` is `false` and all six values equal the sent ones (`isProfileSaved`), the save counts as done. Otherwise the user stays on step 4 with the answers, and Continue saves again. The check never repeats by itself.
- **Known limit:** a timeout doesn't stop the request on the backend. If the user changes an answer after an uncertain save, a very late first request could overwrite the newer answers. Since `b0f83d8` the backend's profile has a version, so of two saves that overlap the second one fails; but the API doesn't return the version, so an old save that starts after the newer one has finished still wins. Sending the same answers again is always safe. Registration and Personal information have the same limit. The fix belongs in the backend.
- **Not built yet:** "Delete Account" (M-23).
- **Design source:** `992:2312` was read from Figma on 2026-12-26. For `1832:5844` the texts, sizes and gaps come from layout data of 2026-12-14, because the Figma MCP call limit was reached; its text colors aren't confirmed yet `[U]`.

### Personal information (M-25)

- **One form** (`features/profile/screens/edit-personal-info-screen.tsx`, Figma `1030:2825` and `1036:2950`), opened with the pencil on Profile, for birth date, sex, weight and height. Activity level and weight goal aren't part of the form, so it can't change them. A default profile goes back to Profile, which offers Set Goal.
- **Only changed fields are sent.** `usePersonalInfoForm` compares the converted values with the profile as it was when the screen opened. A refetch changes neither the fields nor this comparison, so a value that another device changed meanwhile is never written back. "070.5" isn't a change of 70.5.
- **Lost answers** are checked as in Set Goal, but only for the sent fields. If the check doesn't confirm the save, nobody knows which value the backend has. The sent fields then count as changed until a save succeeds, so the user can also save the old value again.
- **Leaving with changes** asks "Discard changes?" (texts approved by the team, native dialog, not designed in Figma `[U]`). `useConfirmLeave` (`src/shared/hooks`), built on Expo Router's `usePreventRemove`, covers the header arrow, Android Back, the iOS swipe and navigation from code. The route guards are exempt from it: a session that ends opens Welcome without asking. After a save, the protection is lifted before the screen closes. While saving, the form can't be edited or left.
- **Calories:** the backend recalculates a recommended target in the same transaction, and the app reloads it. A birth date changes it only when the age in years changes. A custom target stays as it is.
- **Design source:** `1036:2950` was read from Figma on 2026-12-29 (labels H4 in #2F3232; sex options 44 tall with button text). `1030:2825`, the same screen with a disabled button, was read only as layer data. Not compared on a device yet. Known differences: input text is 16 as in all our fields, Figma shows 15; the date fields are 9 apart instead of 8.

### Edit goal (M-22)

- **Own feature.** The screen needs the profile and the target. `features/edit-goal` uses both `profile` and `nutrition-goals`, so these two stay independent. It opens with the pencil on "Your goal", on the tab of the active goal. A default profile goes back to Profile.
- **One stored goal, two drafts.** The backend stores one target per user. Both tabs keep what the user entered while the screen is open, but a save covers only the shown tab. If the other tab has a draft, the app asks "Save this goal only?" first. Leaving asks "Discard changes?" when either tab has a draft (`useConfirmLeave`). Changing the tab sends nothing.

  | Active goal           | Save on      | Requests                                                                                                     |
  | --------------------- | ------------ | ------------------------------------------------------------------------------------------------------------ |
  | Recommended           | Personalized | `PATCH /nutrition-profile` with the changed fields; the backend recalculates, and the app reloads the target |
  | Custom                | Personalized | The `PATCH` if something changed, then `POST /nutrition-target/recommendations`                              |
  | Recommended or custom | Custom       | `PUT /nutrition-target/custom`; the profile stays as it is                                                   |

- **`PATCH` before `POST`:** a failure in between leaves the custom goal complete. The message says what was saved, and the next save sends only the `POST`.
- **Custom** starts with the custom grams or, without a custom goal, with the recommended ones. Drafts are compared as numbers ("0100" isn't a change of 100); invalid text always is one and stays as typed. The app calculates the total itself (`getCustomKcal`, the backend's formula), because the user needs it before saving. This is the only exception to "don't recompute calories". It can differ by a few kcal from the recommended calories, whose grams are rounded. Outside 800–8000 kcal, Save is disabled: the backend would answer with a 500 (BE-03).
- **Lost answers** are checked once per request, as in Set Goal. A custom goal counts as saved only if the mode is `CUSTOM` and all three grams match; a recalculation if the mode is `RECOMMENDED`. Without a confirmation nobody knows which goal is active, so both tabs can be saved again, and Personalized then always sends the `POST`. No save is repeated without a tap; only a request refused with a 401 is sent again after the token refresh. After 10 seconds a line explains the wait.
- **Known limit:** the last save wins, also over a newer one from another device, and a very late old request can win over a newer one. The API doesn't return the version, so the fix belongs in the backend (see "Profile and Set Goal").
- **Design source:** PNG exports of `2039:5715` and `2066:5887` from 2026-12-30, and values of `2066:5887` read from Figma on the same day. The second heading is "Goal", because Figma repeats "Activity level". Errors, dialogs, the wait and all captions but "Your daily calorie target" aren't designed `[U]`. Known differences on Custom: input text 16 and labels 8 above the fields, as in all our fields; Figma has 15 and 4.

### Onboarding state (M-06)

- `AuthProvider` also holds `needsOnboarding`, "the set-up offer after registration is still open", and `finishOnboarding()`. It keeps the flag in the same state value as `status`, so the guards switch in one render and Scan Food never flashes before the offer.
- The flag is stored on the device next to the access token (SecureStore key `foodlog.onboardingPending`, see `session-store.ts`). Every sign-in writes it **before** the token: registration "yes", login "no", so a leftover flag never sends an existing user into onboarding. A token refresh doesn't touch it. `finishOnboarding()`, logout, a rejected refresh and (later) account deletion remove it.
- At startup the flag is read only together with a token; a flag without a token is removed. A failure reading it counts as "no onboarding", so storage problems never lock the user out of the app.
- Finishing or skipping sends no request. The backend has no onboarding state: registration creates a default profile and returns only tokens, and the profile's `isDefault` field (BE-01, in the backend since `ab596c5`) only decides which Profile design is shown and later the reminder on Home (M-11), never this guard: it stays `true` for users who skipped, so they would be sent back to onboarding at every start.
- Android device check (2026-12-16, Expo Go): registration opens the onboarding entry, killing and reopening the app keeps it, "Continue to the app" opens Home and doesn't come back after a restart, logout and login open Home, and two token refreshes during onboarding kept the user in onboarding. iOS is pending QA.
- Known limits: after an Android reinstall, on another phone, or when the registration response is lost, the offer doesn't come back. On iOS a reinstall may keep the SecureStore session and flag. While the profile is still the default, the user can set a goal with "Set Goal" on Profile (M-24); a saved goal is changed with the pencil on "Your goal" (M-22).

### Refresh rules (`src/shared/api/client.ts`)

- There is no refresh ahead of expiry. Only a request that carried a token and got a 401 triggers a refresh. Auth endpoints use `authenticated: false`, so a refresh never triggers another refresh.
- One refresh at a time: concurrent 401s share one in-flight refresh, and a request whose token was already replaced meanwhile just retries with the new one. This matters because a second parallel refresh would reuse a rotated token and revoke every session.
- After a successful refresh the request is retried once. A 401 on the retry is returned as is.
- A rejected refresh (401/404) ends the session: token and query cache cleared, back to Welcome. Any other failure (network error, timeout, 5xx) keeps the session and surfaces the error.
- Logout calls `POST /auth/logout` and then always ends the local session, even if the request fails. If the request never reaches the backend, the refresh token stays valid there until it expires.

### Time zone

The backend uses the account's stored time zone to decide which calendar day a meal belongs to, for `GET /meals?date=` and `GET /nutrition/daily?date=`. Login doesn't send a zone, so the app sends it at registration (M-01) and keeps it in sync afterwards (M-02).

**Which value is sent** (`features/auth/lib/time-zone.ts`, `getDeviceTimeZone()`). The backend accepts a value only if Java knows it and the database check on `users.timezone` allows it: `UTC` or `Region/City`. Offsets such as `GMT+3` or `+03:00` pass Java but fail the database check, so the backend answers 500 (BE-02). The helper picks the first option that works:

1. The device's zone name from `Intl.DateTimeFormat().resolvedOptions().timeZone`, if it is `UTC` or `Region/City`. `Etc/Unknown` counts as no name.
2. Otherwise a name built from the current offset, if it is a whole hour: UTC+3 becomes `Etc/GMT-3` (the sign is reversed on purpose in these names).
3. Otherwise `UTC`, marked as a fallback (`isFallback: true`).

**Registration** (`hooks/use-auth-mutations.ts`) reads the zone once, sends it, and passes it to `signIn(token, { acceptedTimeZone })` unless it was the fallback, so the sync doesn't send it a second time.

**Sync** (`features/auth/session/time-zone-sync.ts`):

- Runs when the session opens (login, registration, restored session) and when the app returns to the foreground while signed in. `AuthProvider` starts a sync session for each signed-in session and stops it when the session ends. There are no timers.
- Sends `PUT /users/me/timezone` (since M-28), so it needs a backend at `e0ccb33` or newer. There is no fallback to the old path, `PUT /auth/timezone`: each backend version knows only one of the two. On a mismatch the backend answers 404. The app then treats the zone as rejected for that session and shows nothing, so later changes would be lost and meals could land on the wrong day.
- Sends the request only if the device's zone differs from the one accepted in this session. The `UTC` fallback is never sent, so it can't overwrite a correct zone. A device that is really on `UTC` is sent normally.
- One request at a time: calls for the same zone share it, and a call for a newer zone waits for it first.
- Errors: a 4xx other than 401, 408 or 429 marks that zone as rejected for the session, so it isn't sent again until the device reports another zone. Network errors, timeouts, 5xx, 401, 408 and 429 are retried at the next trigger. An expired token goes through the normal refresh in `apiRequest`.
- All state belongs to one object per session, so a late answer from a previous session can't count for the next one. Logout discards it.
- It never blocks the UI: it's fire-and-forget and never rejects. Each cold start sends one request, because the accepted zone is kept only in memory.

**Device checks:** on Android in Expo Go, the zone name and offset updated after changing the device zone while the app was in the background, without a restart. **iOS is pending QA.** It doesn't block other tasks.

### Cookies in React Native

From the Expo 58 and React Native 0.88 sources, not from device tests:

- `credentials: "include"` makes Expo's `fetch` use the native cookie store.
- iOS: the store is the shared `HTTPCookieStorage`.
- Android: OkHttp forwards cookies to the WebView `CookieManager` through React Native's `ForwardingCookieHandler`. Its source warns that cookies "may be lost if the application is terminated before it syncs". With rotation, losing the new cookie means the next refresh fails and the user signs in again.

Device checks (a failure would change the session code, BE-11):

1. **Android: passed** (2026-12-16, real phone, Expo Go, backend `a8f75c5`). The refresh cookie survived killing and restarting the app right after registration, and the rotated cookie survived a second kill right after a refresh. Both refreshes returned 200 and the session stayed open; the database showed each refresh token replaced by the next one, with no new login in between.
2. **iOS: pending QA.** Is the `SameSite=Strict` refresh cookie sent with the app's native requests? No iOS device or tester is available; this doesn't block other tasks.

To test either one, sign in (on Android, then kill and restart the app) and use the session debug panel below: "Expire access token", then "Call protected endpoint". If the refresh works, the request gets a 200 or a 404 and the status stays `signedIn`. If the cookie is missing, the panel shows a 401 and the status changes to `signedOut`.

If either check fails, the fallback is to keep the refresh token from the response body in SecureStore. The backend returns it already, but `/auth/refresh` and `/auth/logout` would also have to accept it from the request, not only from the cookie.

### Development tools

`src/features/auth/dev/session-debug-panel.tsx` ("Expire access token", "Call protected endpoint") is shown in the `/ui-kit` gallery. It is loaded only with a `require` inside `__DEV__`, which Metro removes from production bundles (verified with `expo export`). Never import it statically.

## State management

| State                                        | Tool                             | Why                                                                                                                                       |
| -------------------------------------------- | -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Server data (profile, goals, meals, history) | TanStack Query 5                 | Caching, background refetch, loading and error states, invalidation after mutations, and polling of meal analysis status are all built in |
| Auth session                                 | React context in `features/auth` | One small value read by the root layout. A store library would add nothing                                                                |
| Screen and form UI state                     | `useState` / React Hook Form     | Local to the screen                                                                                                                       |
| Access token                                 | expo-secure-store, plus memory   | Keychain on iOS, Keystore-backed storage on Android                                                                                       |

QueryClient defaults (`src/shared/api/query-client.ts`):

- Data stays fresh for 30 seconds.
- Queries retry up to twice, and only for network errors, timeouts and 5xx responses.
- Mutations never retry: saving or deleting a meal must not run twice silently.
- A mutation that writes its response to the cache cancels running queries for that key first (`cancelQueries`, then `setQueryData`). Otherwise the late answer of an older GET could replace the saved value. `nutrition-goals` does this for the target, `profile` for the profile and the target.
- Queries refetch when the app returns to the foreground (`AppState` → `focusManager`).

Online detection (`onlineManager`) isn't set up because it needs `expo-network`. Add it if offline behavior becomes a requirement.

### Forms

React Hook Form and Zod 4, connected with `@hookform/resolvers`, handle forms and validation. The auth screens use them now; the profile, goals and meal forms will too. Zod schemas mirror the backend's validation rules, so users see errors before submitting; the backend still validates.

### Libraries I evaluated and didn't install

- **Axios:** not needed (see "API layer").
- **Zustand:** no client state needs it yet. The only shared client state is the session, and context handles that. Add it when several unrelated screens need the same mutable client state, such as a multi-step meal draft, and record why here.

## Theme and design tokens

Source: the Foodlog Figma UI kit. Every token in `tokens.js` is tagged [C] confirmed in Figma, [I] inferred from screenshots or [U] not designed yet, so open values can be corrected in one place.

- **`src/shared/theme/tokens.js`** is the single source: color primitives, semantic color roles (`themes.light`), font families, the type scale, radii and layout sizes. It's CommonJS because `tailwind.config.js` requires it.
- **Semantic colors only.** Components use role names (`bg-background`, `text-content-secondary`, `border-line`, `bg-primary`), never primitives or hex values. Tailwind maps each role to a CSS variable (`rgb(var(--color-background) / <alpha-value>)`). The root layout sets the variables with NativeWind's `vars()` (`themeStyles` in `theme.ts`). JS-only consumers (status bar, icons, spinners, SVG) use `useThemeColors()`.
- **Light theme only for now** (`userInterfaceStyle: "light"`), because Figma has no dark palette. To add dark mode: add `themes.dark` to `tokens.js`, choose the theme in `useThemeName()` from `useColorScheme()`, and switch `app.json` back to `"automatic"`. Components don't change. Don't use `dark:` classes.
- **Colors the kit renders but the "Colors" frame lacks** (2026-12-17, read from the rendered UI kit): selectable card fill #F5F4EB, selected fill #CDD5D5, selected outline #77A6AC, disabled primary button #77A6AC with #CDD5D5 text, page indicator #77A6AC / #CDD5D5, empty and focused input outline #5D6060 (Gray 60). They are `renderedPrimitives` in `tokens.js`, behind the semantic names `card`, `selected`, `selectedLine`, `primaryDisabled`, `onPrimaryDisabled`, `indicatorActive`, `indicatorInactive` and `lineInput`. These shared changes also affect the auth screens' inputs (now 48 tall, gray 60 outline, label in Gray 80) and disabled buttons; the auth screens haven't been compared with Figma again.
- **Pixel scale:** `metro.config.js` sets NativeWind's `inlineRem: 16` (the default is 14), so the Tailwind scale matches Figma pixels: `p-4` = 16, `h-11` = 44. Named sizes: `px-screen` (16), `h-control` / `min-h-control` (44), `min-h-input` (48, text inputs), `size-icon` (24), `rounded-control` (8), `rounded-media` (12).
- **Typography:** Fredoka Bold (H1, logo), Nunito SemiBold (H2–H4) and Plus Jakarta Sans Medium/SemiBold (body, small, tab, button). They're loaded with `useFonts` in the root layout from per-weight `@expo-google-fonts/*` imports (`src/shared/theme/fonts.ts`). This works in Expo Go and bundles only the four weights used. Android ignores `fontWeight` for custom fonts, so each weight is its own family. Use `<AppText variant tone>`; it sets the family, size and line height together. `TextField` is the exception: on iOS its input uses `text-body-input` (body size, no line height), because iOS clips descenders in a `TextInput` whose line height is larger than the font's.
- **Icons:** `src/shared/ui/icon.tsx` maps the Figma kit icon names to Iconoir glyphs (`iconoir-react-native` + `react-native-svg`). `arrow-left`, `edit`, `gym`, `menu`, `stat-down` and `stat-up` were compared with Figma's paths and match; the others aren't compared yet. It's the only file that imports the icon library.
- **Components** in `src/shared/ui`: `AppHeader` (logo + menu button, or back + optional close; the screen handles the safe area), `AppText`, `Button` (primary, secondary, ghost, danger; disabled and loading), `IconButton`, `TextField` (focus, filled, error, disabled, unit suffix, password toggle), `SelectableCard`, `OptionIllustrationSlot` (the picture of an option card), `PageIndicator`, `DrawerItem`, `Divider`, `Logo`, `Icon`, `InfoRow`, `LoadingView`, `EmptyView`, `ErrorView`, `InlineError` (a failed part of a screen). Feature-specific UI (calorie ring, macro bars, meal cards) is built with its screen.
- **UI kit gallery:** in development, sign in, open the drawer menu and tap "Open UI kit (dev)" (route `/ui-kit`) to compare every component and state with the Figma kit on a device.

## Code sharing with the future web app

This decision is deliberately not a monorepo. Sharing between apps that don't exist yet would cost more than it saves. To keep a later extraction cheap:

- Request functions and DTO types in `features/*/api` and `shared/api` must not import React Native. They use only `fetch` and TypeScript, so they can move into a shared package unchanged. The Cloudinary upload (M-16 (a)) will be the exception, because it uses `expo-file-system`.
- Business rules stay on the backend, so the two clients have no logic to keep in sync.
- Design tokens live in one plain JS file that a Tailwind config on the web can also read.
- Query hooks use `@tanstack/react-query`, which also works in Next.js. The auth mutation hooks depend on the mobile session (`useAuth`) too, so they aren't portable as they are.

If both apps reach the point of duplicating more than these files, extract `api` and the types into a package. Until then, copying a typed API file is acceptable.

## Testing strategy

- **Unit:** the API client with its refresh rules, error parsing and query retry rules (`src/shared/api/__tests__`), the auth requests and validation, the device time zone rules (`time-zone-test.ts`) and the time zone sync (`time-zone-sync-test.ts`, including races between sessions). Each feature adds tests for its API functions and non-trivial hooks.
- **Integration:** `auth-provider-test.tsx` runs `AuthProvider` with the real `apiRequest` and refresh handler against a mocked `fetch`, including the time zone sync on sign-in, restore and return to the foreground.
- **Components:** React Native Testing Library for the shared UI, `AuthProvider` and screens with logic, such as form validation and the loading, empty and error states.
- **Navigation:** `expo-router/testing-library` for the protected routes. `src/features/app-shell/__tests__/root-navigator-test.tsx` runs the real `RootNavigator` and auth stack with stub screens and covers a signed-out start, sign-in, sign-out, the session ending on "Log out?" and a signed-out deep link. The drawer navigator isn't tested, because Reanimated doesn't run under Jest here; `DrawerMenu` is tested on its own.
- **Not covered by tests:** native behavior, such as the cookie store and iOS or Android text rendering. Check it on a device.
- **Manual:** run in Expo Go on a physical device before every merge into `develop`.
