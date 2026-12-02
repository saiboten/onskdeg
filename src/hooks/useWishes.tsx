import { useSuspenseQuery } from "@tanstack/react-query";
import firebase from "../components/firebase/firebase";
import { Wish } from "../types/types";

async function fetchWishes(userId: string): Promise<Wish[]> {
  if (userId === "") {
    return [];
  }

  const query = await firebase
    .firestore()
    .collection("wish")
    .where("owner", "==", userId)
    .orderBy("date", "asc")
    .get();

  const wishes: Wish[] = query.docs.map((doc) => ({
    owner: "",
    deleted: false,
    description: "",
    id: "",
    isSuggestion: false,
    link: "",
    name: "",
    ...doc.data(),
  }));

  const me = firebase.auth().currentUser?.uid;
  const hiddenSecrets = wishes.some(
    (wish) => wish.secret && wish.suggestedBy !== me,
  );
  // A child's parents share secret suggestions they make for the child.
  const parents: string[] = hiddenSecrets ? await fetchParents(userId) : [];

  return wishes.filter((wish) => canSee(wish, me, parents)).reverse();
}

async function fetchParents(userId: string): Promise<string[]> {
  const doc = await firebase.firestore().collection("user").doc(userId).get();
  return doc.data()?.parent ?? [];
}

/**
 * Secret suggestions are only for the person who made them, and, on a
 * child's list, for the child's other parents when a parent made them.
 */
function canSee(wish: Wish, me: string | undefined, parents: string[]) {
  if (!wish.secret || wish.suggestedBy === me) return true;
  return (
    !!me && parents.includes(me) && parents.includes(wish.suggestedBy ?? "")
  );
}

export const wishesQuery = (user: string) => ({
  queryKey: ["wish", user],
  queryFn: () => fetchWishes(user),
});

export function useWishes(user: string) {
  const { data, error } = useSuspenseQuery(wishesQuery(user));

  return {
    /** Active wishes; archived and received ones are left out. */
    wishes: data.filter((wish) => !wish.archived),
    /** Every wish, including archived ones. */
    allWishes: data,
    isLoading: false,
    isError: error,
  };
}
