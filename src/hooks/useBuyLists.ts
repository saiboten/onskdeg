import { useSuspenseQuery } from "@tanstack/react-query";
import firebase from "../components/firebase/firebase";
import { BuyList, BuyListItem } from "../types/types";

const withDefaults = (data: firebase.firestore.DocumentData): BuyList => {
  const list = { items: [], recipients: [], ...data } as unknown as BuyList;
  // Lists from before sharing have no members field.
  return { ...list, members: list.members ?? [list.owner] };
};

/**
 * The people `uid` sees on the list: chosen recipients first, then anyone
 * else whose wishes were added. Never `uid` themselves (no spoilers).
 */
export const visibleRecipients = (list: BuyList, uid: string): string[] =>
  [
    ...new Set([
      ...list.recipients,
      ...list.items.map((item) => item.wishOwner),
    ]),
  ].filter((r) => r !== uid);

async function fetchBuyLists(uid: string): Promise<BuyList[]> {
  if (!uid) return [];
  const collection = firebase.firestore().collection("buyList");
  const [shared, owned] = await Promise.all([
    collection.where("members", "array-contains", uid).get(),
    // Also by owner, for lists made before sharing existed.
    collection.where("owner", "==", uid).get(),
  ]);
  const byId = new Map<string, BuyList>();
  for (const doc of [...shared.docs, ...owned.docs]) {
    byId.set(doc.id, withDefaults(doc.data()));
  }
  return [...byId.values()].sort(
    (a, b) => b.createdAt.toMillis() - a.createdAt.toMillis(),
  );
}

async function fetchBuyList(id: string): Promise<BuyList | null> {
  if (!id) return null;
  const doc = await firebase.firestore().collection("buyList").doc(id).get();
  const data = doc.data();
  return data ? withDefaults(data) : null;
}

/** Buy lists the user owns or that are shared with them, newest first. */
export function useBuyLists(uid: string) {
  const { data } = useSuspenseQuery({
    queryKey: ["buyList", "member", uid],
    queryFn: () => fetchBuyLists(uid),
  });
  return { buyLists: data };
}

export function useBuyList(id: string) {
  const { data } = useSuspenseQuery({
    queryKey: ["buyList", "id", id],
    queryFn: () => fetchBuyList(id),
  });
  return { buyList: data ?? undefined };
}

/**
 * The items `uid` may see: gifts meant for them are hidden so a shared
 * list doesn't spoil the surprise.
 */
export const visibleItems = (list: BuyList, uid: string): BuyListItem[] =>
  list.items.filter((item) => item.wishOwner !== uid);
