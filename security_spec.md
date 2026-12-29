# Security Specification — Mise Meal-Prep & Recipe Planner

## 1. Data Invariants
1. Every document lives under `/users/{userId}/...` and is strictly readable, listable, creatable, updatable, and deletable only by the authenticated owner whose `request.auth.uid == userId` (with `request.auth.token.email_verified == true` for writes).
2. `ownerId` must equal `userId` and `request.auth.uid` on creation and is immutable on update.
3. `createdAt` must equal `request.time` on creation and is immutable on update; `updatedAt` must equal `request.time` on creation and update.
4. Every `MealSlot` must reference a valid existing `Recipe` document under the same owner (`/users/{userId}/recipes/{recipeId}`).
5. All document IDs (`userId`, `recipeId`, `slotId`, `itemId`, `checkId`) and foreign keys (`recipeId`) must match `^[a-zA-Z0-9_\-]+$` and be at most 128 characters.
6. All strings have strict `.size()` bounds matching `firebase-blueprint.json`, and arrays (`ingredients`, `steps`) have bounded `.size()` limits (`<= 40` and `<= 20`) with first-element type validation.
7. Updates use standalone `isValid*` blueprints and allowlist changed keys via `affectedKeys().hasOnly(...)`.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Cross-user read**: User B attempts `get` on `/users/userA/recipes/r1`.
2. **Cross-user list**: User B attempts `list` on `/users/userA/mealSlots`.
3. **Spoofed ownerId on create**: User A creates `/users/userA/recipes/r1` with `ownerId: "userB"`.
4. **Shadow/ghost field on create**: User A creates a recipe with extra field `isAdmin: true`.
5. **Shadow/ghost field on update**: User A updates a recipe with extra field `verified: true`.
6. **Unverified email write**: User A with `email_verified: false` creates a recipe.
7. **Orphaned meal slot**: User A creates a `MealSlot` referencing nonexistent `recipeId: "missing_999"`.
8. **Mutable ownerId / createdAt**: User A updates a `MealSlot` changing `ownerId` or `createdAt`.
9. **Spoofed timestamp**: User A creates a `Recipe` with client-supplied `createdAt` instead of `request.time`.
10. **Oversized ID poisoning**: User A creates a recipe at ID `'a'.repeat(200)`.
11. **Value poisoning on update**: User A updates `favorite` with a string `"yes"` instead of boolean, or `title` with a 500-char string.
12. **Unbounded array / invalid category**: User A creates a `Recipe` with `category: "Midnight"` or 45 ingredients.
