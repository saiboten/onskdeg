import firebase from "../components/firebase/firebase";
import { invalidate } from "../queryClient";
import { BuyList, BuyListItem, Notification } from "../types/types";

const collection = () => firebase.firestore().collection("buyList");

// Lists are cached per member, so refresh them all after a change.
const refresh = () => invalidate(["buyList"]);

/** Creates an empty buy list and resolves to its id. */
export async function createBuyList(owner: string, name: string) {
  const ref = collection().doc();
  const list: BuyList = {
    id: ref.id,
    owner,
    members: [owner],
    name: name.trim(),
    createdAt: firebase.firestore.Timestamp.now(),
    items: [],
  };
  await ref.set(list);
  refresh();
  return ref.id;
}

export async function renameBuyList(list: BuyList, name: string) {
  await collection().doc(list.id).update({ name: name.trim() });
  refresh();
}

export async function deleteBuyList(list: BuyList) {
  await collection().doc(list.id).delete();
  refresh();
}

/** Gives `uid` access to the list and lets them know. */
export async function shareBuyList(list: BuyList, uid: string, sharedByName: string) {
  await collection()
    .doc(list.id)
    .update({
      // Lists from before sharing have no members field yet.
      members: firebase.firestore.FieldValue.arrayUnion(list.owner, uid),
    });

  const notification: Notification = {
    id: "",
    message: `${sharedByName || "Noen"} har delt kjøpslisten «${list.name}» med deg.`,
    link: `/buylists/${list.id}`,
    to: uid,
    completed: false,
  };
  const ref = await firebase.firestore().collection("notifications").add(notification);
  await ref.update({ id: ref.id });
  refresh();
}

/** Removes someone from the list (or yourself, to leave it). */
export async function unshareBuyList(list: BuyList, uid: string) {
  await collection()
    .doc(list.id)
    .update({ members: firebase.firestore.FieldValue.arrayRemove(uid) });
  refresh();
}

/** Reads the list's items, lets `change` edit them and writes them back. */
async function updateItems(
  listId: string,
  change: (items: BuyListItem[]) => BuyListItem[],
) {
  const ref = collection().doc(listId);
  await firebase.firestore().runTransaction(async (tx) => {
    const doc = await tx.get(ref);
    const list = doc.data() as BuyList | undefined;
    if (!list) throw new Error(`Buy list ${listId} not found`);
    tx.update(ref, { items: change(list.items ?? []) });
  });
  refresh();
}

export function addToBuyList(listId: string, wishId: string, wishOwner: string) {
  return updateItems(listId, (items) =>
    items.some((item) => item.wishId === wishId)
      ? items
      : [
          ...items,
          { wishId, wishOwner, addedAt: firebase.firestore.Timestamp.now() },
        ],
  );
}

export function removeFromBuyList(listId: string, wishId: string) {
  return updateItems(listId, (items) =>
    items.filter((item) => item.wishId !== wishId),
  );
}
