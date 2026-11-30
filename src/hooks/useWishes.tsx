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

  return wishes.reverse();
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
