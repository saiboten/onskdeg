/**
 * Tests for firestore.rules. Run against the emulator:
 *   npm run test:rules
 */
import { readFileSync } from "node:fs";
import { after, before, beforeEach, describe, it } from "node:test";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  RulesTestEnvironment,
} from "@firebase/rules-unit-testing";

let env: RulesTestEnvironment;

const OWNER = "owner";
const BUYER = "buyer";
const OTHER = "other";

const db = (uid?: string) =>
  (uid ? env.authenticatedContext(uid) : env.unauthenticatedContext()).firestore();

/** Writes test data with rules turned off. */
const seed = (fn: (db: any) => Promise<unknown>) =>
  env.withSecurityRulesDisabled((ctx) => fn(ctx.firestore()));

before(async () => {
  env = await initializeTestEnvironment({
    projectId: "demo-onskdeg-rules",
    firestore: {
      rules: readFileSync("firestore.rules", "utf8"),
      host: "127.0.0.1",
      port: 8081,
    },
  });
});

beforeEach(async () => {
  await env.clearFirestore();
  await seed(async (d) => {
    await d.collection("wish").doc("w1").set({ owner: OWNER, name: "Sykkel" });
    await d.collection("wish").doc("w2").set({ owner: OWNER, name: "Bok" });
    await d.collection("purchase").doc("w1").set({
      checked: true,
      checkedBy: BUYER,
      wishId: "w1",
      wishOwner: OWNER,
    });
  });
});

after(async () => {
  await env?.cleanup();
});

describe("login", () => {
  it("denies everything when signed out", async () => {
    await assertFails(db().collection("wish").doc("w1").get());
    await assertFails(db().collection("user").doc(OWNER).get());
    await assertFails(db().collection("purchase").doc("w1").get());
  });

  it("allows ordinary collections when signed in", async () => {
    await assertSucceeds(db(OTHER).collection("wish").doc("w1").get());
    await assertSucceeds(db(OTHER).collection("user").doc(OWNER).get());
  });
});

describe("purchase", () => {
  it("hides purchases of your own wish, whether bought or not", async () => {
    await assertFails(db(OWNER).collection("purchase").doc("w1").get());
    // Not bought: must look the same, or the error would give it away.
    await assertFails(db(OWNER).collection("purchase").doc("w2").get());
  });

  it("shows them once you've marked the wish as received", async () => {
    await seed((d) => d.collection("wish").doc("w1").update({ received: true }));
    await assertSucceeds(db(OWNER).collection("purchase").doc("w1").get());
  });

  it("lets everyone else read them", async () => {
    await assertSucceeds(db(OTHER).collection("purchase").doc("w1").get());
    await assertSucceeds(db(BUYER).collection("purchase").doc("w1").get());
  });

  it("allows the 'Mine kjøp' query but no unfiltered listing", async () => {
    await assertSucceeds(
      db(BUYER)
        .collection("purchase")
        .where("checkedBy", "==", BUYER)
        .where("checked", "==", true)
        .get(),
    );
    await assertFails(db(OWNER).collection("purchase").get());
    await assertFails(
      db(OWNER).collection("purchase").where("wishOwner", "==", OWNER).get(),
    );
  });

  it("doesn't leak through writes to your own wish's purchase", async () => {
    const own = db(OWNER).collection("purchase");
    // Same answer whether or not a purchase exists (w1 does, w2 doesn't).
    await assertFails(own.doc("w1").update({ checked: false }));
    await assertFails(own.doc("w2").update({ checked: false }));
    await assertFails(own.doc("w1").set({ checked: false }));
    await assertFails(own.doc("w2").set({ checked: false }));
    await assertFails(own.doc("w1").delete());
  });

  it("lets you delete your own wish together with its purchase", async () => {
    const d = db(OWNER);
    const batch = d.batch();
    batch.delete(d.collection("wish").doc("w1"));
    batch.delete(d.collection("purchase").doc("w1"));
    await assertSucceeds(batch.commit());
  });

  it("still lets you mark something as bought", async () => {
    await assertSucceeds(
      db(OTHER).collection("purchase").doc("w2").set({
        checked: true,
        checkedBy: OTHER,
        wishId: "w2",
        wishOwner: OWNER,
      }),
    );
  });
});

describe("secretSantaAssignment", () => {
  beforeEach(() =>
    seed((d) =>
      d
        .collection("secretSantaAssignment")
        .doc("g1_" + BUYER)
        .set({ groupId: "g1", giver: BUYER, receiver: OWNER }),
    ),
  );

  it("lets only the giver read who they drew", async () => {
    await assertSucceeds(
      db(BUYER)
        .collection("secretSantaAssignment")
        .where("giver", "==", BUYER)
        .get(),
    );
    await assertFails(
      db(OWNER).collection("secretSantaAssignment").doc("g1_" + BUYER).get(),
    );
    await assertFails(
      db(OWNER)
        .collection("secretSantaAssignment")
        .where("receiver", "==", OWNER)
        .get(),
    );
  });
});

describe("buyList", () => {
  beforeEach(() =>
    seed(async (d) => {
      await d
        .collection("buyList")
        .doc("shared")
        .set({ owner: BUYER, members: [BUYER, OTHER], name: "Jul", items: [] });
      // From before sharing existed: no members field.
      await d
        .collection("buyList")
        .doc("legacy")
        .set({ owner: BUYER, name: "Gammel", items: [] });
    }),
  );

  it("is readable by members only", async () => {
    await assertSucceeds(db(BUYER).collection("buyList").doc("shared").get());
    await assertSucceeds(db(OTHER).collection("buyList").doc("shared").get());
    await assertFails(db(OWNER).collection("buyList").doc("shared").get());
    await assertSucceeds(db(BUYER).collection("buyList").doc("legacy").get());
  });

  it("supports the app's list queries", async () => {
    await assertSucceeds(
      db(OTHER).collection("buyList").where("members", "array-contains", OTHER).get(),
    );
    await assertSucceeds(
      db(BUYER).collection("buyList").where("owner", "==", BUYER).get(),
    );
    await assertFails(db(OWNER).collection("buyList").get());
  });

  it("lets members edit, but only the owner delete", async () => {
    await assertSucceeds(
      db(OTHER).collection("buyList").doc("shared").update({ name: "Jul 2026" }),
    );
    await assertFails(db(OTHER).collection("buyList").doc("shared").delete());
    await assertSucceeds(db(BUYER).collection("buyList").doc("shared").delete());
  });

  it("only lets you create lists you own", async () => {
    await assertSucceeds(
      db(OTHER)
        .collection("buyList")
        .doc("new")
        .set({ owner: OTHER, members: [OTHER], name: "Ny", items: [] }),
    );
    await assertFails(
      db(OTHER)
        .collection("buyList")
        .doc("fake")
        .set({ owner: BUYER, members: [BUYER], name: "Ny", items: [] }),
    );
  });
});
