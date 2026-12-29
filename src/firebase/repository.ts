import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type {
  CustomGroceryItem,
  MealSlot,
  Recipe,
} from '../types';
import { makeGroceryCheckDocId } from '../utils/scaling';
import { db, handleFirestoreError, OperationType } from './client';

function sanitizeRecipePayload(recipe: Recipe, ownerId: string) {
  return {
    ownerId,
    title: recipe.title.trim().slice(0, 100),
    category: recipe.category,
    prepMinutes: Math.max(0, Math.min(720, Math.round(recipe.prepMinutes))),
    cookMinutes: Math.max(0, Math.min(720, Math.round(recipe.cookMinutes))),
    baseServings: Math.max(1, Math.min(24, Number(recipe.baseServings))),
    imageUrl: (recipe.imageUrl || '').slice(0, 500),
    favorite: Boolean(recipe.favorite),
    notes: (recipe.notes || '').slice(0, 600),
    ingredients: recipe.ingredients.slice(0, 40).map((ing) => ({
      name: ing.name.trim().slice(0, 80),
      amount: Math.max(0.01, Math.min(10000, Number(ing.amount))),
      unit: (ing.unit || '').trim().slice(0, 24),
      category: ing.category,
    })),
    steps: recipe.steps.slice(0, 20).map((step) => step.trim().slice(0, 500)),
  };
}

export async function fetchUserRecipes(uid: string): Promise<Recipe[]> {
  const path = `users/${uid}/recipes`;
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: data.ownerId,
        title: data.title,
        category: data.category,
        prepMinutes: data.prepMinutes,
        cookMinutes: data.cookMinutes,
        baseServings: data.baseServings,
        imageUrl: data.imageUrl ?? '',
        favorite: Boolean(data.favorite),
        notes: data.notes ?? '',
        ingredients: Array.isArray(data.ingredients) ? data.ingredients : [],
        steps: Array.isArray(data.steps) ? data.steps : [],
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchWeekMealSlots(
  uid: string,
  weekKey: string,
): Promise<MealSlot[]> {
  const path = `users/${uid}/mealSlots`;
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      where('weekKey', '==', weekKey),
      limit(50),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: data.ownerId,
        weekKey: data.weekKey,
        dayIndex: data.dayIndex,
        mealType: data.mealType,
        recipeId: data.recipeId,
        servings: data.servings,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchWeekCustomGrocery(
  uid: string,
  weekKey: string,
): Promise<CustomGroceryItem[]> {
  const path = `users/${uid}/groceryItems`;
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      where('weekKey', '==', weekKey),
      limit(100),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: data.ownerId,
        weekKey: data.weekKey,
        name: data.name,
        amount: data.amount,
        unit: data.unit ?? '',
        category: data.category,
        checked: Boolean(data.checked),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchWeekGroceryChecks(
  uid: string,
  weekKey: string,
): Promise<Record<string, boolean>> {
  const path = `users/${uid}/groceryChecks`;
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      where('weekKey', '==', weekKey),
      limit(200),
    );
    const snap = await getDocs(q);
    const result: Record<string, boolean> = {};
    for (const d of snap.docs) {
      const data = d.data();
      if (data.itemKey && data.checked) {
        result[data.itemKey] = true;
      }
    }
    return result;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveRecipeDoc(
  uid: string,
  recipe: Recipe,
  isNew: boolean,
): Promise<void> {
  const path = `users/${uid}/recipes/${recipe.id}`;
  try {
    const payload = sanitizeRecipePayload(recipe, uid);
    if (isNew) {
      await setDoc(doc(db, path), {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, path), {
        title: payload.title,
        category: payload.category,
        prepMinutes: payload.prepMinutes,
        cookMinutes: payload.cookMinutes,
        baseServings: payload.baseServings,
        imageUrl: payload.imageUrl,
        favorite: payload.favorite,
        notes: payload.notes,
        ingredients: payload.ingredients,
        steps: payload.steps,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function toggleRecipeFavoriteDoc(
  uid: string,
  recipeId: string,
  favorite: boolean,
): Promise<void> {
  const path = `users/${uid}/recipes/${recipeId}`;
  try {
    await updateDoc(doc(db, path), {
      favorite: Boolean(favorite),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteRecipeDoc(uid: string, recipeId: string): Promise<void> {
  const path = `users/${uid}/recipes/${recipeId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertMealSlotDoc(
  uid: string,
  slot: MealSlot,
  isExisting: boolean,
): Promise<void> {
  const path = `users/${uid}/mealSlots/${slot.id}`;
  try {
    if (isExisting) {
      await updateDoc(doc(db, path), {
        weekKey: slot.weekKey,
        dayIndex: Math.round(slot.dayIndex),
        mealType: slot.mealType,
        recipeId: slot.recipeId,
        servings: Math.max(1, Math.min(24, Number(slot.servings))),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, path), {
        ownerId: uid,
        weekKey: slot.weekKey,
        dayIndex: Math.round(slot.dayIndex),
        mealType: slot.mealType,
        recipeId: slot.recipeId,
        servings: Math.max(1, Math.min(24, Number(slot.servings))),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(
      error,
      isExisting ? OperationType.UPDATE : OperationType.CREATE,
      path,
    );
  }
}

export async function updateMealSlotServingsDoc(
  uid: string,
  slotId: string,
  servings: number,
): Promise<void> {
  const path = `users/${uid}/mealSlots/${slotId}`;
  try {
    await updateDoc(doc(db, path), {
      servings: Math.max(1, Math.min(24, Number(servings))),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteMealSlotDoc(uid: string, slotId: string): Promise<void> {
  const path = `users/${uid}/mealSlots/${slotId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveCustomGroceryDoc(
  uid: string,
  item: CustomGroceryItem,
  isNew: boolean,
): Promise<void> {
  const path = `users/${uid}/groceryItems/${item.id}`;
  try {
    if (isNew) {
      await setDoc(doc(db, path), {
        ownerId: uid,
        weekKey: item.weekKey,
        name: item.name.trim().slice(0, 80),
        amount: Math.max(0.01, Math.min(10000, Number(item.amount))),
        unit: (item.unit || '').trim().slice(0, 24),
        category: item.category,
        checked: Boolean(item.checked),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, path), {
        checked: Boolean(item.checked),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteCustomGroceryDoc(
  uid: string,
  itemId: string,
): Promise<void> {
  const path = `users/${uid}/groceryItems/${itemId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function setGroceryCheckDoc(
  uid: string,
  weekKey: string,
  itemKey: string,
  checked: boolean,
): Promise<void> {
  const checkId = makeGroceryCheckDocId(weekKey, itemKey);
  const path = `users/${uid}/groceryChecks/${checkId}`;
  try {
    await setDoc(doc(db, path), {
      ownerId: uid,
      weekKey,
      itemKey: itemKey.slice(0, 140),
      checked: Boolean(checked),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function importWorkspaceToCloud(
  uid: string,
  recipes: Recipe[],
  mealSlots: MealSlot[],
  customItems: CustomGroceryItem[],
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const batch = writeBatch(db);
    for (const r of recipes.slice(0, 10)) {
      const ref = doc(db, `users/${uid}/recipes/${r.id}`);
      batch.set(ref, {
        ...sanitizeRecipePayload(r, uid),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();

    const slotBatch = writeBatch(db);
    const validRecipeIds = new Set(recipes.slice(0, 10).map((r) => r.id));
    for (const s of mealSlots.slice(0, 21)) {
      if (!validRecipeIds.has(s.recipeId)) continue;
      const ref = doc(db, `users/${uid}/mealSlots/${s.id}`);
      slotBatch.set(ref, {
        ownerId: uid,
        weekKey: s.weekKey,
        dayIndex: Math.round(s.dayIndex),
        mealType: s.mealType,
        recipeId: s.recipeId,
        servings: Math.max(1, Math.min(24, Number(s.servings))),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const item of customItems.slice(0, 20)) {
      const ref = doc(db, `users/${uid}/groceryItems/${item.id}`);
      slotBatch.set(ref, {
        ownerId: uid,
        weekKey: item.weekKey,
        name: item.name.trim().slice(0, 80),
        amount: Math.max(0.01, Math.min(10000, Number(item.amount))),
        unit: (item.unit || '').trim().slice(0, 24),
        category: item.category,
        checked: Boolean(item.checked),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await slotBatch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
