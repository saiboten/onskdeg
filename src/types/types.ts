import firebase from "../components/firebase/firebase";

declare global {
  interface Window {
    __REDUX_DEVTOOLS_EXTENSION_COMPOSE__: any;
  }
}

export interface Child extends User {
  parent: string[];
}

export interface User {
  uid: string;
  name?: string;
  childs?: string[];
  groups: string[];
  isChild: boolean;
  email?: string;
}

export interface Wish {
  owner: string;
  id: string;
  name: string;
  image?: string;
  description: string;
  link: string;
  deleted: boolean;
  isSuggestion: boolean;
  suggestedBy?: string;
  /** A suggestion only its suggester can see, e.g. a gift they plan to buy. */
  secret?: boolean;
  price?: number;
  date?: firebase.firestore.Timestamp;
  wishes?: any;
  favorite?: boolean;
  /** Hidden from all lists (replaces deleting). Still shown in purchases. */
  archived?: boolean;
  archivedAt?: firebase.firestore.Timestamp;
  /** The owner got this gift. Received wishes are also archived. */
  received?: boolean;
  receivedAt?: firebase.firestore.Timestamp;
  /** uid of whoever gave it, if known. */
  receivedFrom?: string;
}

export interface Question {
  wishId: string;
  question: string;
  answer?: string;
  questionOwner: string;
  questionId: string;
}

export interface Settings {
  darkMode: boolean;
  hideGifts: boolean;
  festivitasThemesEnabled: boolean;
}

export interface Notification {
  link: string;
  message: string;
  to: string;
  completed: boolean;
  id: string;
}

export interface Purchases {
  [el: string]: Purchase;
}

export interface Purchase {
  checked: boolean;
  checkedBy?: string;
  wishId?: string;
  wishOwner?: string;
  date?: firebase.firestore.Timestamp;
}

export interface FirebaseSnapshot {
  val: Function;
}

export interface NameParam {
  name: "";
}

export interface Match {
  params: NameParam;
}

export interface Invites {
  myInvites: string[];
}

export type NewsEntryType = {
  user: string;
  suggestedBy?: string;
  wish?: string;
  /** Id of the wish this entry is about. Missing on old entries. */
  wishId?: string;
  isSuggestion: boolean;
  date: firebase.firestore.Timestamp;
};

/** A Secret Santa draw in a group (one per group). Holds no pairings. */
export interface SecretSanta {
  groupId: string;
  groupName: string;
  admin: string;
  participants: string[];
  createdAt: firebase.firestore.Timestamp;
  endsAt: firebase.firestore.Timestamp;
}

/** One pairing: `giver` buys a gift for `receiver`. */
export interface SecretSantaAssignment {
  groupId: string;
  groupName: string;
  giver: string;
  receiver: string;
  endsAt: firebase.firestore.Timestamp;
}

export interface Kohort {
  id: string;
  groupName: string;
  admin: string;
  members: string[];
  invites: string[];
  newsFeed?: NewsEntryType[];
  /**
   * Secret Santa: members of the same exclusion group never draw each other
   * (e.g. a couple). Stored as maps since Firestore can't nest arrays.
   */
  secretSantaExclusions?: SecretSantaExclusion[];
  /** Secret Santa: free text on what to spend, e.g. "Rundt 300 kr". */
  secretSantaBudget?: string;
}

export interface SecretSantaExclusion {
  members: string[];
}

/** A wish someone has put on one of their buy lists. */
export interface BuyListItem {
  wishId: string;
  wishOwner: string;
  addedAt: firebase.firestore.Timestamp;
}

/**
 * A private, named list of other people's wishes you plan to buy,
 * e.g. "Jul 2026". Bought state is the shared purchase, not stored here.
 */
export interface BuyList {
  id: string;
  owner: string;
  /** Everyone who can see and use the list, owner included. */
  members: string[];
  /** The people you're buying gifts for (uids), in the order chosen. */
  recipients: string[];
  name: string;
  createdAt: firebase.firestore.Timestamp;
  items: BuyListItem[];
}
