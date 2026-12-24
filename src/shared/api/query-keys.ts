/**
 * Query keys that more than one feature uses, so features don't import each other for a key.
 * A key with a single user stays next to that feature's hooks.
 */

/**
 * The user's daily nutrition target. `nutrition-goals` reads and saves it; `profile` invalidates
 * it, because the backend can recalculate the target after a profile update.
 */
export const NUTRITION_TARGET_QUERY_KEY = ["nutrition-target"] as const;
