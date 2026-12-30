@AGENTS.md

# FoodLog Mobile

React Native (Expo) app for tracking calories and macronutrients (protein, fat, carbohydrates) with AI food recognition. It talks to the existing FoodLog backend (Spring Boot REST API, sibling repo `foodlog-backend`). A separate Next.js web app will come later.

Details: `docs/ARCHITECTURE.md` (decisions), `docs/DEVELOPMENT.md` (commands), `docs/IMPLEMENTATION-PLAN.md` (roadmap).

## Stack

Expo SDK 58 · React Native 0.88 · React 19 · TypeScript 6 (strict) · Expo Router · NativeWind 4 (Tailwind 3) · TanStack Query 5 · React Hook Form + Zod 4 · expo-secure-store · Jest 30 + jest-expo + React Native Testing Library · ESLint 9 (eslint-config-expo) + Prettier.

Expo SDK 58 is the baseline. Don't upgrade or downgrade it as a side effect of another task.

## Directory structure

```
src/
  app/              Routes only (Expo Router). Thin: compose feature screens, no logic.
  features/<name>/  Built: app-shell (root navigator, route guards, drawer), auth, onboarding,
                    profile (Profile, personal information, data layer, validation), nutrition-goals
                    (data layer, validation, the calories row on Profile), edit-goal (Edit goal
                    screen, uses profile and nutrition-goals), dev (UI kit).
                    Planned: dashboard, meal-analysis, meals, history.
                    Created when the feature is built.
    api/            Request functions + response types for this domain's endpoints
    hooks/          TanStack Query hooks (useXQuery / useXMutation) and other hooks
    components/     UI used only by this feature
    screens/        Screen components rendered by src/app routes
  shared/           Code used by 2+ features. Must not import from features or app (ESLint-enforced).
    api/            HTTP client, ApiError, QueryClient defaults, query keys used by 2+ features
    config/         Public env config (EXPO_PUBLIC_*), support contact
    hooks/          Hooks used by 2+ features
    providers/      App-wide providers
    storage/        Secure token storage
    theme/          Design tokens (tokens.js feeds tailwind.config.js), fonts, theme hooks
    ui/             Reusable presentational components
```

Create a feature folder's subfolders only when they get their first file. No empty barrels. The route tree is in docs/ARCHITECTURE.md, "Routing".

## Engineering principles

Follow current React Native, Expo and TypeScript practice for the installed versions. Choose the simplest solution that fully solves the task.

- **Reuse first.** Search `src/shared` and the related feature before writing a component, hook or helper. Extend with a prop instead of copying. What to reuse for the planned screens is listed in docs/ARCHITECTURE.md, "Reuse in the planned features".
- **Share on the second use, not before.** No wrappers, options or layers for a single caller or a possible future. A little repetition is better than a wrong abstraction.
- **One job per layer.** Routes connect a URL to a screen. Screens compose UI. Hooks hold queries, mutations and screen logic. `api/` sends requests. `lib/` has pure, unit-tested functions.
- **Type safety.** Avoid `any`. Don't use `as` or `!` just to silence an error: narrow the type, or validate the value. An assertion is fine when TypeScript can't know something we do; keep it in one place, with a comment when the reason isn't obvious. Derive types from one source and handle every case of a union.
- **Derive, don't sync.** Compute values from query data while rendering. Don't fetch in `useEffect`; use the query hooks.
- **Failed actions are recoverable.** Block repeated taps while saving, keep the user's input after a failure, show the reason and offer a retry. Repeat a mutation only when the user asks.
- **Optimize for a reason.** Use `FlatList` for lists that can grow. Add `memo`, `useMemo` or `useCallback` when a problem is measured.

A task plan names what it reuses, and gives a reason for each new shared component or dependency.

## Coding conventions

- File names: kebab-case (`meal-card.tsx`). Components and types: PascalCase. Hooks: `useX`.
- Imports: use the `@/` alias for `src/`; relative imports only inside the same folder tree.
- Named exports, except route files (Expo Router needs default exports).
- Style with NativeWind classes and semantic token names only (`bg-background`, `text-content-secondary`, `border-line`, `bg-primary`). No hex values, primitives or `dark:` classes in components. If a color is needed in JS, use `useThemeColors()` from `@/shared/theme/theme`.
- The app is light-only for now (Figma has no dark palette). Dark mode is added later in `src/shared/theme` without changing components; see docs/ARCHITECTURE.md, "Theme and design tokens".
- Text goes through `AppText` (`variant` + `tone`), so every text uses the Figma type scale and fonts. Screens draw their own header with `AppHeader`; navigator headers are off.
- NativeWind runs with `inlineRem: 16`, so Tailwind's scale equals Figma pixels (`p-4` = 16). Prefer the named sizes `px-screen`, `h-control`, `rounded-control`.
- All user-facing text is English.
- Touch targets are at least 44pt (`min-h-control`). Set `accessibilityRole` on headers and buttons.
- Don't add a dependency without checking it works in Expo Go on SDK 58. Install with `npx expo install`.

## API integration

- All requests go through `apiRequest` (`src/shared/api/client.ts`). Never call `fetch` directly. The only exception is the meal photo upload, which goes straight to Cloudinary with `File.upload()`; never send our access token there (docs/ARCHITECTURE.md, "Photo upload").
- Endpoint functions live in `features/<name>/api/`. Type their requests and responses from the real backend DTOs (`foodlog-backend/src/main/java/.../dto`). Never invent endpoints or fields. If the backend lacks something, write that down and ask. A field the backend team has only agreed to isn't available: read the real DTO first.
- Base URL comes from `EXPO_PUBLIC_API_URL` and includes the `/api` context path.
- Every failed request is an `ApiError` (`kind`, `status`, `fieldErrors`). Show text with `getErrorMessage(error)`, and map `fieldErrors` onto form fields.
- The backend is the source of truth for nutrition data and calculations. Display what it returns; don't recompute calories or macros on the client. The only exception is the live total of a custom goal (`getCustomKcal`), which the user needs before saving.
- The access token is stored only through `sessionStore` / `tokenStorage` (SecureStore). Never put tokens in AsyncStorage, logs or query keys.
- The client attaches the token and refreshes it. Don't handle 401s or refreshes in features. Before changing auth, read docs/ARCHITECTURE.md, "Authentication": parallel refreshes revoke every session, and the refresh cookie check on iOS is still open.

## State management

- Server data (profile, goals, meals, dashboard, history) lives in TanStack Query only. Don't copy it into React state or a store.
- Query keys: arrays starting with the domain, e.g. `["meals", "list", date]`. Define them next to the hooks. A key that two features use goes into `src/shared/api/query-keys.ts`.
- After a mutation, invalidate the affected queries (e.g. saving a meal invalidates meals, dashboard and history).
- UI state stays local (`useState`). Shared client state (auth session) uses React context in its feature. Add Zustand only when context becomes a real problem, and document why.
- Forms: React Hook Form + Zod through `zodResolver`. Follow the auth screens (`features/auth/screens`, schemas in `features/auth/lib/validation.ts`).

## Screens and states

Every data-driven screen handles loading, empty, error (with retry) and success states. Use `LoadingView`, `EmptyView` and `ErrorView` from `src/shared/ui`.

## Testing

- Jest with the `jest-expo` preset. Test files go in `__tests__/` folders named `*-test.ts(x)`, never inside `src/app/`.
- Unit-test API functions, error mapping and non-trivial hooks. Mock `fetch`, never the backend logic.
- Component tests: React Native Testing Library. Router tests: `expo-router/testing-library`.
- Before finishing any task: `npm run check` (typecheck, lint, format check, tests) must pass, and the app must start with `npx expo start`.

## MVP boundaries

In scope: email/password auth (JWT), profile and nutrition goals, daily calorie/macro dashboard, photo selection and upload, AI recognition through the backend, editing detected items and weights, saving/editing/deleting meals, meal history.

Out of scope unless asked: social login, offline mode, push notifications, barcode scanning, analytics, i18n, a monorepo or shared packages with the web app, and mock or fake API data in production code.

## Git

Branch from `develop`: `feature/…`, `fix/…`, `refactor/…`, `chore/…`. Never commit to `main` or `develop` directly, never force-push, and never merge without approval.
