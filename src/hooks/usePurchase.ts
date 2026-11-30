import { useSuspenseQuery } from "@tanstack/react-query";
import firebase from "../components/firebase/firebase";
import { Purchase } from "../types/types";

async function fetchPurchase(purchaseId: string): Promise<Purchase> {
  let doc;
  try {
    doc = await firebase.firestore().collection("purchase").doc(purchaseId).get();
  } catch (e) {
    // The rules hide purchases of your own wishes: treat as not bought.
    if ((e as { code?: string }).code === "permission-denied") {
      return { checked: false };
    }
    throw e;
  }

  if (doc.exists) {
    return {
      checked: false,
      checkedBy: undefined,
      ...doc.data(),
    };
  }
  return {
    checked: false,
  };
}

export const purchaseQuery = (purchaseId: string) => ({
  queryKey: ["purchase", purchaseId],
  queryFn: () => fetchPurchase(purchaseId),
});

export function usePurchase(purchaseId: string) {
  const { data, error } = useSuspenseQuery(purchaseQuery(purchaseId));
  return {
    purchase: data,
    isLoading: false,
    isError: error,
  };
}
