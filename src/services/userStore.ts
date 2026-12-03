import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { type User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  computeBoxTotalMinor,
  sanitizeBoxLabel,
  sanitizeCartBoxes,
  sanitizeCartSingleItems,
  type CartBoxItem,
  type CartSingleItem,
} from '../utils/storefrontMath';
import { DEFAULT_PRODUCT_INDEX, PRODUCT_COUNT, getProductByIndex } from '../data/qwillCatalog';

export interface UserStoreDoc {
  uid: string;
  displayName: string;
  email: string;
  selectedProductIndex: number;
  cartSingleItems: CartSingleItem[];
  cartBoxes: CartBoxItem[];
}

export interface SavedBoxDoc {
  id: string;
  ownerId: string;
  label: string;
  productIndices: [number, number, number];
  variantIds: [number, number, number];
  totalMinor: number;
}

export async function ensureUserAccountDoc(
  user: User,
  localState: {
    selectedProductIndex: number;
    cartSingleItems: CartSingleItem[];
    cartBoxes: CartBoxItem[];
  }
): Promise<void> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const safeIdx =
        Number.isInteger(localState.selectedProductIndex) &&
        localState.selectedProductIndex >= 0 &&
        localState.selectedProductIndex < PRODUCT_COUNT
          ? localState.selectedProductIndex
          : DEFAULT_PRODUCT_INDEX;

      await setDoc(ref, {
        uid: user.uid,
        displayName: (user.displayName || 'Qwill Member').slice(0, 100),
        email: (user.email || '').slice(0, 160),
        selectedProductIndex: safeIdx,
        cartSingleItems: sanitizeCartSingleItems(localState.cartSingleItems),
        cartBoxes: sanitizeCartBoxes(localState.cartBoxes),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeUserAccount(
  uid: string,
  onData: (data: UserStoreDoc) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) return;
      const d = snap.data();
      onData({
        uid: String(d.uid || uid),
        displayName: String(d.displayName || ''),
        email: String(d.email || ''),
        selectedProductIndex: Number.isInteger(d.selectedProductIndex)
          ? Math.max(0, Math.min(PRODUCT_COUNT - 1, d.selectedProductIndex))
          : DEFAULT_PRODUCT_INDEX,
        cartSingleItems: sanitizeCartSingleItems(d.cartSingleItems),
        cartBoxes: sanitizeCartBoxes(d.cartBoxes),
      });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    }
  );
}

export async function syncUserStoreState(
  uid: string,
  state: {
    selectedProductIndex: number;
    cartSingleItems: CartSingleItem[];
    cartBoxes: CartBoxItem[];
  }
): Promise<void> {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  const safeIdx =
    Number.isInteger(state.selectedProductIndex) &&
    state.selectedProductIndex >= 0 &&
    state.selectedProductIndex < PRODUCT_COUNT
      ? state.selectedProductIndex
      : DEFAULT_PRODUCT_INDEX;
  try {
    await updateDoc(ref, {
      selectedProductIndex: safeIdx,
      cartSingleItems: sanitizeCartSingleItems(state.cartSingleItems),
      cartBoxes: sanitizeCartBoxes(state.cartBoxes),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeSavedBoxes(
  uid: string,
  onData: (boxes: SavedBoxDoc[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = `users/${uid}/savedBoxes`;
  const q = query(
    collection(db, 'users', uid, 'savedBoxes'),
    where('ownerId', '==', uid)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list: SavedBoxDoc[] = [];
      snapshot.forEach((docSnap) => {
        const d = docSnap.data();
        const pIdx = Array.isArray(d.productIndices) ? d.productIndices.map(Number) : [];
        const vIds = Array.isArray(d.variantIds) ? d.variantIds.map(Number) : [];
        if (pIdx.length === 3 && vIds.length === 3) {
          list.push({
            id: String(d.id || docSnap.id),
            ownerId: String(d.ownerId || uid),
            label: String(d.label || 'Custom 3-Pack Box'),
            productIndices: [pIdx[0], pIdx[1], pIdx[2]],
            variantIds: [vIds[0], vIds[1], vIds[2]],
            totalMinor: Number(d.totalMinor || 0),
          });
        }
      });
      list.sort((a, b) => b.id.localeCompare(a.id));
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    }
  );
}

export async function saveCustomBoxToFirestore(
  user: User,
  label: string,
  productIndices: [number, number, number]
): Promise<void> {
  const safeLabel = sanitizeBoxLabel(label) || 'My Qwill 3-Pack Box';
  const boxId = `box_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const path = `users/${user.uid}/savedBoxes/${boxId}`;
  const variantIds: [number, number, number] = [
    getProductByIndex(productIndices[0]).variants[0].id,
    getProductByIndex(productIndices[1]).variants[0].id,
    getProductByIndex(productIndices[2]).variants[0].id,
  ];
  const totalMinor = computeBoxTotalMinor(productIndices);

  try {
    await ensureUserAccountDoc(user, {
      selectedProductIndex: productIndices[0],
      cartSingleItems: [],
      cartBoxes: [],
    });
    await setDoc(doc(db, 'users', user.uid, 'savedBoxes', boxId), {
      id: boxId,
      ownerId: user.uid,
      label: safeLabel,
      productIndices,
      variantIds,
      totalMinor,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteSavedBoxFromFirestore(uid: string, boxId: string): Promise<void> {
  const path = `users/${uid}/savedBoxes/${boxId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'savedBoxes', boxId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
