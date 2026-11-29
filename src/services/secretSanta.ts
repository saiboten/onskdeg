import firebase from "../components/firebase/firebase";
import { invalidate } from "../queryClient";
import {
  SecretSanta,
  SecretSantaAssignment,
  SecretSantaExclusion,
} from "../types/types";

const db = () => firebase.firestore();
const drawRef = (groupId: string) => db().collection("secretSanta").doc(groupId);
const assignmentRef = (groupId: string, giver: string) =>
  db().collection("secretSantaAssignment").doc(`${groupId}_${giver}`);

/** Thrown when the exclusion groups leave no valid way to draw. */
export class ImpossibleDrawError extends Error {
  constructor() {
    super("No Secret Santa draw satisfies the exclusion groups");
    this.name = "ImpossibleDrawError";
  }
}

function shuffle<T>(items: T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Shuffles the participants into one circle: each gives to the next.
 * Nobody gets themselves, with 3+ people nobody gets each other, and two
 * people in the same exclusion group are never next to each other.
 * Returns a map of giver -> receiver.
 */
export function drawCircle(
  participants: string[],
  exclusions: SecretSantaExclusion[] = [],
): Record<string, string> {
  const people = [...new Set(participants)];
  if (people.length < 2) {
    throw new Error("Secret Santa needs at least 2 participants");
  }

  const blocked = new Map<string, Set<string>>(
    people.map((p) => [p, new Set([p])]),
  );
  exclusions.forEach(({ members }) =>
    members.forEach((a) =>
      members.forEach((b) => blocked.get(a)?.add(b)),
    ),
  );
  const canGive = (giver: string, receiver: string) =>
    !blocked.get(giver)!.has(receiver);

  // In a circle every other seat at most can come from one group, so a group
  // with more than half the participants can never work. Catching it here
  // avoids a long fruitless search.
  const inDraw = new Set(people);
  if (
    exclusions.some(
      ({ members }) =>
        members.filter((m) => inDraw.has(m)).length > people.length / 2,
    )
  ) {
    throw new ImpossibleDrawError();
  }

  // Random search for a circle, visiting candidates in random order.
  // Groups are small, so the step budget is never reached in practice
  // unless the constraints are (nearly) impossible.
  let steps = 0;
  const start = people[Math.floor(Math.random() * people.length)];
  const circle = [start];
  const used = new Set(circle);
  const extend = (): boolean => {
    if (++steps > 200_000) return false;
    const last = circle[circle.length - 1];
    if (circle.length === people.length) return canGive(last, start);
    for (const next of shuffle(people)) {
      if (used.has(next) || !canGive(last, next)) continue;
      circle.push(next);
      used.add(next);
      if (extend()) return true;
      circle.pop();
      used.delete(next);
    }
    return false;
  };
  if (!extend()) throw new ImpossibleDrawError();

  const pairs: Record<string, string> = {};
  circle.forEach((giver, i) => {
    pairs[giver] = circle[(i + 1) % circle.length];
  });
  return pairs;
}

/** Saves the group's expected sum (free text) shown to every Secret Santa. */
export async function saveBudget(groupId: string, budget: string) {
  await db()
    .collection("groups")
    .doc(groupId)
    .update({ secretSantaBudget: budget.trim() });
  await invalidate(["groups", groupId]);
}

/** Saves the group's exclusion groups, dropping ones with under 2 members. */
export async function saveExclusions(
  groupId: string,
  exclusions: SecretSantaExclusion[],
) {
  await db()
    .collection("groups")
    .doc(groupId)
    .update({
      secretSantaExclusions: exclusions.filter((e) => e.members.length >= 2),
    });
  await invalidate(["groups", groupId]);
}

/** End of December 24 (local time) this year, or next year if it has passed. */
export function secretSantaEndDate(now = new Date()): Date {
  const end = new Date(now.getFullYear(), 11, 24, 23, 59, 59, 999);
  if (now > end) end.setFullYear(end.getFullYear() + 1);
  return end;
}

export const isActive = (draw: { endsAt?: firebase.firestore.Timestamp }) =>
  !!draw.endsAt && draw.endsAt.toMillis() >= Date.now();

/**
 * Starts (or redoes) the Secret Santa for a group. Assignments from the
 * previous draw are removed in the same batch.
 */
export async function startSecretSanta(
  group: { id: string; groupName: string; admin: string },
  participants: string[],
  exclusions: SecretSantaExclusion[] = [],
) {
  const pairs = drawCircle(participants, exclusions);
  const previous = (await drawRef(group.id).get()).data() as
    | SecretSanta
    | undefined;

  const endsAt = firebase.firestore.Timestamp.fromDate(secretSantaEndDate());
  const batch = db().batch();
  previous?.participants?.forEach((giver) =>
    batch.delete(assignmentRef(group.id, giver)),
  );

  const draw: SecretSanta = {
    groupId: group.id,
    groupName: group.groupName,
    admin: group.admin,
    participants: Object.keys(pairs),
    createdAt: firebase.firestore.Timestamp.now(),
    endsAt,
  };
  batch.set(drawRef(group.id), draw);
  Object.entries(pairs).forEach(([giver, receiver]) => {
    const assignment: SecretSantaAssignment = {
      groupId: group.id,
      groupName: group.groupName,
      giver,
      receiver,
      endsAt,
    };
    batch.set(assignmentRef(group.id, giver), assignment);
  });

  await batch.commit();
  await invalidate(["secretSanta"]);
}

/** Ends a group's Secret Santa and removes every assignment. */
export async function cancelSecretSanta(groupId: string) {
  const previous = (await drawRef(groupId).get()).data() as
    | SecretSanta
    | undefined;
  const batch = db().batch();
  previous?.participants?.forEach((giver) =>
    batch.delete(assignmentRef(groupId, giver)),
  );
  batch.delete(drawRef(groupId));
  await batch.commit();
  await invalidate(["secretSanta"]);
}
