import { FormEvent, Suspense, useState } from "react";
import Loading from "../common/Loading";
import { PeoplePicker } from "./PeoplePicker";
import { useNavigate } from "react-router-dom";
import { useSuspenseQueries } from "@tanstack/react-query";
import { ListChecks, Plus, Users } from "lucide-react";
import {
  useBuyLists,
  visibleItems,
  visibleRecipients,
} from "../../hooks/useBuyLists";
import { userQuery } from "../../hooks/useUser";
import { purchaseQuery } from "../../hooks/usePurchase";
import { createBuyList } from "../../services/buyList";
import { BuyList } from "../../types/types";
import { Container } from "../common/Container";
import { Button } from "../common/Button";
import { StyledInput } from "../common/StyledInput";
import {
  Divided,
  EmptyState,
  LinkRow,
  PageHeader,
  Panel,
  Section,
} from "../common/Page";

export const BuyListRow = ({
  list,
  myUid,
}: {
  list: BuyList;
  myUid: string;
}) => {
  const items = visibleItems(list, myUid);
  const purchases = useSuspenseQueries({
    queries: items.map((item) => purchaseQuery(item.wishId)),
  });
  const bought = purchases.filter((p) => p.data.checked).length;
  const byOthers = purchases.filter(
    (p) => p.data.checked && !list.members.includes(p.data.checkedBy ?? ""),
  ).length;
  const total = items.length;
  const people = useSuspenseQueries({
    queries: visibleRecipients(list, myUid).map(userQuery),
  }).map((p) => p.data.name ?? "Ukjent");
  const status = [
    people.length > 0 && `Til ${people.join(", ")}`,
    total === 0
      ? "Ingen ønsker ennå"
      : bought === total
        ? `Alt kjøpt (${total})`
        : `${bought} av ${total} kjøpt`,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <LinkRow
      to={`/buylists/${list.id}`}
      icon={
        list.members.length > 1 ? <Users size={18} /> : <ListChecks size={18} />
      }
      label={
        <>
          {list.name}
          {list.members.length > 1 && (
            <span className="ml-8 text-[1.3rem] font-normal opacity-60">
              Delt med {list.members.length - 1}{" "}
              {list.members.length === 2 ? "person" : "personer"}
            </span>
          )}
        </>
      }
      description={
        byOthers > 0 ? (
          <>
            {status} ·{" "}
            <span className="font-semibold text-negative">
              {byOthers} kjøpt av andre
            </span>
          </>
        ) : (
          status
        )
      }
    />
  );
};

/** Your newest buy list, for the top of "Mine ønsker". Nothing if none. */
export const CurrentBuyList = ({ uid }: { uid: string }) => {
  const { buyLists } = useBuyLists(uid);
  const current = buyLists[0];
  if (!current) return null;
  return (
    <Panel className="mb-24 p-8 sm:p-8">
      <BuyListRow list={current} myUid={uid} />
    </Panel>
  );
};

export const BuyLists = ({ uid }: { uid: string }) => {
  const { buyLists } = useBuyLists(uid);
  const [name, setName] = useState("");
  const [recipients, setRecipients] = useState<string[]>([]);
  const [creating, setCreating] = useState(false);
  const navigate = useNavigate();

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setCreating(true);
    try {
      const id = await createBuyList(uid, name, recipients);
      navigate(`/buylists/${id}`);
    } finally {
      setCreating(false);
    }
  }

  return (
    <Container>
      <PageHeader
        back={{ to: "/profile", label: "Profil" }}
        title="Kjøpslister"
        subtitle="Samle ønsker du har tenkt å kjøpe, og kryss av etter hvert. Bare du og de du deler med ser listene."
      />

      <Section title="Ny kjøpsliste">
        <Panel>
          <form onSubmit={handleCreate} className="flex flex-col gap-16">
            <StyledInput
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={`F.eks. Jul ${new Date().getFullYear()}`}
              maxLength={60}
              aria-label="Navn på kjøpslisten"
            />
            <div>
              <p className="mb-8 text-[1.4rem] font-semibold">
                Hvem skal du kjøpe til?
              </p>
              <Suspense fallback={<Loading />}>
                <PeoplePicker
                  myUid={uid}
                  selected={recipients}
                  onChange={setRecipients}
                  disabled={creating}
                />
              </Suspense>
            </div>
            <Button
              type="submit"
              disabled={creating || !name.trim()}
              className="self-start"
            >
              <Plus size={18} />
              Opprett liste
            </Button>
          </form>
        </Panel>
      </Section>

      <Section title="Dine lister">
        {buyLists.length === 0 ? (
          <EmptyState
            icon={<ListChecks size={32} />}
            title="Ingen kjøpslister ennå"
          >
            Opprett en liste over, og trykk «Legg i kjøpsliste» på ønskene til
            andre.
          </EmptyState>
        ) : (
          <Panel className="p-8 sm:p-8">
            <Divided>
              {buyLists.map((list) => (
                <BuyListRow key={list.id} list={list} myUid={uid} />
              ))}
            </Divided>
          </Panel>
        )}
      </Section>
    </Container>
  );
};
