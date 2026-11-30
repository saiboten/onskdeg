import { Suspense, useState } from "react";
import Loading from "../common/Loading";
import { useSuspenseQueries } from "@tanstack/react-query";
import { Plus, UserPlus, X } from "lucide-react";
import { kohortQuery } from "../../hooks/useKohort";
import { userQuery, useUser } from "../../hooks/useUser";
import { shareBuyList, unshareBuyList } from "../../services/buyList";
import { BuyList } from "../../types/types";
import { BorderButton, IconButton } from "../common/Button";
import { Avatar, Divided, Panel, Section } from "../common/Page";

/** People from your groups the list can be shared with. */
const Candidates = ({ list, myUid }: { list: BuyList; myUid: string }) => {
  const { user: me } = useUser(myUid);
  const groups = useSuspenseQueries({
    queries: (me?.groups ?? []).map(kohortQuery),
  });
  const uids = [
    ...new Set(groups.flatMap((g) => g.data.members)),
  ].filter((uid) => !list.members.includes(uid));
  const users = useSuspenseQueries({ queries: uids.map(userQuery) })
    .map((u) => u.data)
    // Extra users (children etc.) don't log in themselves.
    .filter((u) => u.uid && !u.isChild)
    .sort((a, b) => (a.name ?? "").localeCompare(b.name ?? "", "nb"));
  const [busy, setBusy] = useState<string>();

  if (!users.length) {
    return (
      <p className="px-8 py-10 text-[1.4rem] opacity-70">
        Alle i gruppene dine har allerede tilgang.
      </p>
    );
  }

  async function share(uid: string) {
    setBusy(uid);
    try {
      await shareBuyList(list, uid, me?.name ?? "");
    } finally {
      setBusy(undefined);
    }
  }

  return (
    <Divided>
      {users.map((user) => (
        <div key={user.uid} className="flex items-center gap-12 px-8 py-8">
          <Avatar name={user.name} className="h-32 w-32 text-[1.2rem]" />
          <span className="min-w-0 flex-1 truncate">{user.name ?? "Ukjent"}</span>
          <BorderButton
            type="button"
            className="min-h-32 px-12 text-[1.4rem]"
            disabled={busy === user.uid}
            onClick={() => share(user.uid)}
          >
            <Plus size={16} />
            Del
          </BorderButton>
        </div>
      ))}
    </Divided>
  );
};

const Member = ({
  uid,
  list,
  canRemove,
}: {
  uid: string;
  list: BuyList;
  canRemove: boolean;
}) => {
  const { user } = useUser(uid);
  return (
    <div className="flex items-center gap-12 px-8 py-8">
      <Avatar name={user?.name} className="h-32 w-32 text-[1.2rem]" />
      <span className="min-w-0 flex-1 truncate">
        {user?.name ?? "Ukjent"}
        {uid === list.owner && (
          <span className="ml-8 text-[1.3rem] opacity-60">eier</span>
        )}
      </span>
      {canRemove && (
        <IconButton
          aria-label={`Fjern ${user?.name ?? ""} fra listen`}
          title="Fjern fra listen"
          className="opacity-60 hover:opacity-100"
          onClick={() => unshareBuyList(list, uid)}
        >
          <X size={18} />
        </IconButton>
      )}
    </div>
  );
};

export const ShareBuyList = ({ list, myUid }: { list: BuyList; myUid: string }) => {
  const [adding, setAdding] = useState(false);
  const isOwner = list.owner === myUid;

  return (
    <Section
      className="mt-40"
      title="Delt med"
      description="Alle her kan legge til ønsker og krysse av. Ingen ser gaver som er til dem selv."
    >
      <Panel className="p-8 sm:p-8">
        <Divided>
          {list.members.map((uid) => (
            <Member
              key={uid}
              uid={uid}
              list={list}
              canRemove={isOwner && uid !== list.owner}
            />
          ))}
        </Divided>
      </Panel>
      {isOwner &&
        (adding ? (
          <Panel className="mt-12 p-8 sm:p-8">
            <Suspense fallback={<Loading />}>
              <Candidates list={list} myUid={myUid} />
            </Suspense>
          </Panel>
        ) : (
          <BorderButton type="button" className="mt-12" onClick={() => setAdding(true)}>
            <UserPlus size={18} />
            Del listen
          </BorderButton>
        ))}
    </Section>
  );
};
