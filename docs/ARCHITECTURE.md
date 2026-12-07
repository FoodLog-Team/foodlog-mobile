# Architecture

This document records how FoodLog Mobile is structured and why. Update it when a decision changes.

## Goals

- Ship the MVP with as little code and as few dependencies as possible.
- Keep UI, data access and business rules apart, so features can be built and tested one at a time.
- Treat the backend as the source of truth. The app shows and edits backend data; it doesn't duplicate backend logic.
- Keep the non-UI code (API types, request functions, error handling) portable to the future Next.js web app.

## Feature-based structure

```
src/
  app/                     Expo Router routes (thin)
  features/
    auth/                  Login, registration, session, token refresh
    profile/               User nutrition profile (age, sex, weight, activity…)
    nutrition-goals/       Daily calorie and macro targets
    dashboard/             Today's totals compared to targets
    meal-analysis/         Photo selection, upload, AI recognition, reviewing detected items
    meals/                 Saving, editing and deleting meals
    history/               Past days and meals
  shared/
    api/                   HTTP client, ApiError, QueryClient
    config/                Public env config
    providers/             App-wide providers
    storage/               Secure token storage
    theme/                 Design tokens
    ui/                    Reusable presentational components
```

Feature folders are created when the feature is implemented, not in advance.

### Feature module responsibilities

| Feature           | Owns                                                                                                          | Depends on             |
| ----------------- | ------------------------------------------------------------------------------------------------------------- | ---------------------- |
| `auth`            | Login/register screens, the session context (is the user signed in?), storing and refreshing tokens, sign-out | shared                 |
| `profile`         | Creating and updating the nutrition profile                                                                   | auth                   |
| `nutrition-goals` | Calculated recommendations, choosing a target mode, custom targets                                            | profile                |
| `dashboard`       | Today's calories and macros against the target                                                                | nutrition-goals, meals |
| `meal-analysis`   | Picking or taking photos, uploading them, tracking analysis status, reviewing detected items and weights      | auth                   |
| `meals`           | Saving, editing and deleting a meal and its items                                                             | meal-analysis          |
| `history`         | Listing past days and their meals                                                                             | meals                  |

Inside a feature:

```
features/meals/
  api/          meals-api.ts: request functions and response types, using apiRequest
  hooks/        use-meals.ts: TanStack Query hooks and query keys
  components/   UI only this feature uses
  screens/      Screen components that routes render
```

### Dependency rules

- `src/app` → `features` → `shared`. Never the other way around.
- `src/shared` must not import from `features` or `app`. ESLint enforces this (`no-restricted-imports` in `eslint.config.js`).
- A feature may use another feature's public hooks, e.g. the dashboard reads meals through `meals/hooks`. It must not reach into another feature's components or API internals.
- Code moves to `shared/` only when a second feature needs it.

## Routing

Expo Router with file-based routes in `src/app/`. Route files only connect a URL to a feature screen:

```tsx
// src/app/(app)/history.tsx
export { HistoryScreen as default } from "@/features/history/screens/history-screen";
```

Planned navigation structure. It follows the Figma design, which uses a **full-screen drawer menu** (logo + close, then Scan food, Food Diary and Profile, then "Need help?"), not tabs:

```
src/app/
  _layout.tsx               Root: fonts, theme variables, providers, error boundary, session gate
  (auth)/                   Signed-out routes: index (Welcome), email, login, create-password
  (onboarding)/             Profile and goals setup after first sign-up
  (app)/                    Signed-in routes
    _layout.tsx             Stack
    (drawer)/_layout.tsx    Drawer: index (Scan food home), diary, profile
    scan/…                  Photo → plate size → result → edit (modal stack, back + close)
    meals/[id]…             Meal details and editing
  (dev)/ui-kit.tsx          Design-system gallery, only in development builds (__DEV__)
```

The drawer uses Expo Router's `Drawer` (`expo-router/drawer`, which needs `@react-navigation/drawer` and `react-native-gesture-handler`), with `drawerStyle.width: "100%"` and custom content built from `DrawerItem`. The shell lives in `src/features/app-shell`: `AppDrawer` (navigator options and the connection to the menu), `DrawerMenu` (presentational, tested) and placeholder screens for destinations not built yet. The root layout wraps the app in `GestureHandlerRootView` for the drawer's gestures. Screens draw their own `AppHeader` (from `src/shared/ui`), so navigator headers are off. Out of MVP scope, even though Figma shows them: Apple/Google sign-in, the Language (EN/UA) switch and guest mode.

Access control uses Expo Router's protected routes (`Stack.Protected`) with the session state from `auth`, instead of redirecting inside each screen. Typed routes (`experiments.typedRoutes`) are enabled, so `href` values are type-checked.

## API layer

`src/shared/api/client.ts` wraps the platform `fetch`. I chose plain `fetch` over Axios because:

- It needs no dependency, and React Native and Next.js both provide it.
- The backend's JSON and multipart (meal photo) requests don't need anything Axios adds.
- Interceptor-like behavior (attaching the token, refreshing it) fits in one small function.

The client:

- builds URLs from `EXPO_PUBLIC_API_URL` (which includes the backend's `/api` context path);
- sends JSON bodies, or `FormData` for photo uploads;
- adds `Authorization: Bearer <token>` from the session handlers that the auth feature registers (`setSessionHandlers`), and on a 401 refreshes the token once and retries once (see "Authentication");
- sends `credentials: "include"`, so the native cookie store handles the refresh cookie;
- applies a timeout (30 seconds by default) and supports cancellation through `AbortSignal`;
- turns every failure into an `ApiError`.

Response bodies aren't validated at runtime. Feature API modules declare TypeScript types that mirror the backend DTOs. If a response turns out to be unreliable, add a Zod schema in that feature's `api/` file.

### Errors

`ApiError.kind` is one of `http`, `network`, `timeout`, `aborted` or `invalid-response`. For `http` errors, `status` holds the status code and `fieldErrors` holds the validation messages.

The parser handles the backend's actual formats, from `GlobalExceptionHandler`:

- `{ status, message, timestamp }`
- `{ status, message, errors: { field: string[] }, timestamp }` for validation errors
- Spring's default `ProblemDetail` (`title`, `detail`) for exceptions without a custom handler
- empty bodies, e.g. a 401 from the security filter

`getErrorMessage(error)` returns user-facing English text. It shows the backend message for 4xx errors, a generic message for 5xx, and fixed messages for network failures and timeouts. The root `ErrorBoundary` catches render errors.

## Authentication

Built in `src/features/auth`, following the Figma email-first flow: Welcome → email → `GET /auth/email-availability` → "Welcome back" (login) for a registered email or "Create a password" (registration) for a new one. Apple/Google sign-in and guest mode ("Skip") are out of the MVP.

### Backend contract (verified against `foodlog-backend` `develop` `b13752b`, 2026-12-02)

- `POST /auth/register` `{ email, password, confirmPassword }` → 201 `{ accessToken }`. `confirmPassword` is required; Figma has one password field, so the app sends the same value in both. 409 when the email is taken.
- `POST /auth/login` `{ email, password }` → 200 `{ accessToken }`, 401 for wrong credentials. The password is also checked against the strength rule, so a weak password gets a 400 (the app shows the same "Incorrect password" text).
- `GET /auth/email-availability?email=` → `{ available }`. It does **not** normalize the email, while the database stores emails trimmed and lower-cased. The app always sends `email.trim().toLowerCase()` (`normalizeEmail`).
- The access token is a JWT valid for 15 minutes.
- The refresh token (30 days) is only an `HttpOnly`, `SameSite=Strict` cookie `refresh_token_cookie` on `Path=/api/auth`. `Secure` is configurable and defaults to on, so local HTTP development needs `REFRESH_TOKEN_COOKIE_SECURE=false` in the backend `.env`. `POST /auth/refresh` reads only the cookie and **rotates** it. Reusing an already rotated token revokes all of the user's sessions. Refresh errors: 401 (missing, expired, revoked) or 404 (unknown).
- `POST /auth/logout` revokes the refresh token and always clears the cookie (204; 401/404 for an invalid token).

### Session

- `sessionStore` keeps the access token in memory and in SecureStore (`tokenStorage`). The refresh token is never visible to JavaScript.
- `AuthProvider` (mounted in the root layout under the QueryClientProvider) restores the session at startup while the splash screen stays up, exposes `{ status, signIn, signOut }` through `useAuth()`, and registers the session handlers with the API client.
- The root `RootNavigator` (`features/app-shell`) guards `(app)` and `(auth)` with `Stack.Protected`. Welcome must stay `(auth)/index`: when the session ends on a signed-in screen, the guard falls back to "/", and only an `index` in the group resolves it (an `initialRouteName` or a top-level route ends on "Unmatched route"; `root-navigator-test.tsx` covers this).

### Refresh rules (`src/shared/api/client.ts`)

- Only a request that carried a token and got a 401 triggers a refresh. Auth endpoints use `authenticated: false`, so a refresh never triggers another refresh.
- One refresh at a time: concurrent 401s share one in-flight refresh. This matters because a second parallel refresh would reuse a rotated token and revoke every session.
- After a successful refresh the request is retried once. A 401 on the retry is returned as is.
- A rejected refresh (401/404) ends the session: token and query cache cleared, back to Welcome. A network error or timeout keeps the session and surfaces the error.
- Logout calls `POST /auth/logout` and then always ends the local session, even if the request fails.

### Cookies in React Native (from the RN 0.88 sources)

- Global `fetch` is `whatwg-fetch` over RN's `XMLHttpRequest`; `credentials: "include"` sets `withCredentials`, which enables the native cookie store.
- iOS: `NSHTTPCookieStorage` stores and sends the cookie and keeps it across restarts.
- Android: OkHttp forwards cookies to the WebView `CookieManager`, which persists them asynchronously. RN's own source warns that cookies "may be lost if the application is terminated before it syncs". With rotation, losing the new cookie means the next refresh fails and the user signs in again.
- Not verified yet, needs the device checks in the PR: Android persistence after killing the app right after login or refresh, and whether iOS honours `SameSite=Strict` for native requests. If either fails, the fallback is a backend change: return the refresh token in the body for mobile clients and keep it in SecureStore.

### Development tools

`src/features/auth/dev/session-debug-panel.tsx` ("Expire access token", "Call protected endpoint") is shown in the `/ui-kit` gallery. It is loaded only with a `require` inside `__DEV__`, which Metro removes from production bundles (verified with `expo export`). Never import it statically.

## State management

| State                                        | Tool                             | Why                                                                                                                                       |
| -------------------------------------------- | -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Server data (profile, goals, meals, history) | TanStack Query 5                 | Caching, background refetch, loading and error states, invalidation after mutations, and polling of meal analysis status are all built in |
| Auth session                                 | React context in `features/auth` | One small value read by the root layout. A store library would add nothing                                                                |
| Screen and form UI state                     | `useState` / React Hook Form     | Local to the screen                                                                                                                       |
| Tokens                                       | expo-secure-store                | Keychain on iOS, Keystore-backed storage on Android                                                                                       |

QueryClient defaults (`src/shared/api/query-client.ts`):

- Data stays fresh for 30 seconds.
- Queries retry up to twice, and only for network errors, timeouts and 5xx responses.
- Mutations never retry: saving or deleting a meal must not run twice silently.
- Queries refetch when the app returns to the foreground (`AppState` → `focusManager`).

Online detection (`onlineManager`) isn't set up because it needs `expo-network`. Add it if offline behavior becomes a requirement.

### Libraries I evaluated and didn't install

- **Axios:** not needed (see "API layer").
- **Zustand:** no client state needs it yet. The only shared client state is the session, and context handles that. Add it when several unrelated screens need the same mutable client state, such as a multi-step meal draft, and record why here.
- **React Hook Form and Zod:** chosen for forms and validation, since the MVP has several forms (auth, profile, goals, meal items). They're installed with the first form (the auth task) so no dependency sits unused. Zod schemas mirror the backend's validation rules, such as the password rules in `UserRegistrationRequestDto`, so users see errors before submitting; the backend still validates.

## Theme and design tokens

Source: the Foodlog Figma UI kit. Every token in `tokens.js` is tagged [C] confirmed in Figma, [I] inferred from screenshots or [U] not designed yet, so open values can be corrected in one place.

- **`src/shared/theme/tokens.js`** is the single source: color primitives, semantic color roles (`themes.light`), font families, the type scale, radii and layout sizes. It's CommonJS because `tailwind.config.js` requires it.
- **Semantic colors only.** Components use role names (`bg-background`, `text-content-secondary`, `border-line`, `bg-primary`), never primitives or hex values. Tailwind maps each role to a CSS variable (`rgb(var(--color-background) / <alpha-value>)`). The root layout sets the variables with NativeWind's `vars()` (`themeStyles` in `theme.ts`). JS-only consumers (status bar, icons, spinners, SVG) use `useThemeColors()`.
- **Light theme only for now** (`userInterfaceStyle: "light"`), because Figma has no dark palette. To add dark mode: add `themes.dark` to `tokens.js`, choose the theme in `useThemeName()` from `useColorScheme()`, and switch `app.json` back to `"automatic"`. Components don't change. Don't use `dark:` classes.
- **Pixel scale:** `metro.config.js` sets NativeWind's `inlineRem: 16` (the default is 14), so the Tailwind scale matches Figma pixels: `p-4` = 16, `h-11` = 44. Named sizes: `px-screen` (16), `h-control` / `min-h-control` (44), `size-icon` (24), `rounded-control` (8), `rounded-media` (12).
- **Typography:** Fredoka Bold (H1, logo), Nunito SemiBold (H2–H4) and Plus Jakarta Sans Medium/SemiBold (body, small, tab, button). They're loaded with `useFonts` in the root layout from per-weight `@expo-google-fonts/*` imports (`src/shared/theme/fonts.ts`). This works in Expo Go and bundles only the four weights used. Android ignores `fontWeight` for custom fonts, so each weight is its own family. Use `<AppText variant tone>`; it sets the family, size and line height together. `TextField` is the exception: on iOS its input uses `text-body-input` (body size, no line height), because iOS clips descenders in a `TextInput` whose line height is larger than the font's.
- **Icons:** `src/shared/ui/icon.tsx` maps the Figma kit icon names to Iconoir glyphs (`iconoir-react-native` + `react-native-svg`). It's the only file that imports the icon library.
- **Components** in `src/shared/ui`: `AppText`, `Button` (primary, secondary, ghost, danger; disabled and loading), `IconButton`, `TextField` (focus, filled, error, disabled, unit suffix, password toggle), `SelectableCard`, `PageIndicator`, `DrawerItem`, `Divider`, `Logo`, `Icon`, `LoadingView`, `EmptyView`, `ErrorView`. Feature-specific UI (calorie ring, macro bars, meal cards) is built with its screen.
- **UI kit gallery:** in a dev build, open `/ui-kit` (linked from the start screen) to compare every component and state with the Figma kit on a device.

## Code sharing with the future web app

This decision is deliberately not a monorepo. Sharing between apps that don't exist yet would cost more than it saves. To keep a later extraction cheap:

- Request functions and DTO types in `features/*/api` and `shared/api` must not import React Native. They use only `fetch`, `FormData` and TypeScript, so they can move into a shared package unchanged.
- Business rules stay on the backend, so the two clients have no logic to keep in sync.
- Design tokens live in one plain JS file that a Tailwind config on the web can also read.
- Query hooks use only `@tanstack/react-query`, which works identically in Next.js.

If both apps reach the point of duplicating more than these files, extract `api` and the types into a package. Until then, copying a typed API file is acceptable.

## Testing strategy

- **Unit:** the API client, error parsing and query retry rules (`src/shared/api/__tests__`). Each feature adds tests for its API functions and non-trivial hooks.
- **Components:** React Native Testing Library for screens with logic, such as form validation and the loading, empty and error states.
- **Navigation:** `expo-router/testing-library` for protected-route behavior once auth exists.
- **Manual:** run in Expo Go on a physical device before every merge into `develop`.
