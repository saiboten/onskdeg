import { FormEvent, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useSuspenseQueries } from "@tanstack/react-query";
import { ListChecks, Plus, Users } from "lucide-react";
import { useBuyLists, visibleItems } from "../../hooks/useBuyLists";
import { purchaseQuery } from "../../hooks/usePurchase";
import { createBuyList } from "../../services/buyList";
import { BuyList } from "../../types/types";
import { Container } from "../common/Container";
import { Button } from "../common/Button";
import { StyledInput } from "../common/StyledInput";
import { Divided, EmptyState, LinkRow, PageHeader, Panel, Section } from "../common/Page";

const BuyListRow = ({ list, myUid }: { list: BuyList; myUid: string }) => {
  const items = visibleItems(list, myUid);
  const purchases = useSuspenseQueries({
    queries: items.map((item) => purchaseQuery(item.wishId)),
  });
  const bought = purchases.filter((p) => p.data.checked).length;
  const byOthers = purchases.filter(
    (p) => p.data.checked && !list.members.includes(p.data.checkedBy ?? ""),
  ).length;
  const total = items.length;
  const status =
    total === 0
      ? "Tom"
      : bought === total
        ? `Alt kjøpt (${total})`
        : `${bought} av ${total} kjøpt`;

  return (
    <LinkRow
      to={`/buylists/${list.id}`}
      icon={list.members.length > 1 ? <Users size={18} /> : <ListChecks size={18} />}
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

export const BuyLists = ({ uid }: { uid: string }) => {
  const { buyLists } = useBuyLists(uid);
  const [name, setName] = useState("");
  const [creating, setCreating] = useState(false);
  const navigate = useNavigate();

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setCreating(true);
    try {
      const id = await createBuyList(uid, name);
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
        <form onSubmit={handleCreate} className="flex gap-8">
          <StyledInput
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={`F.eks. Jul ${new Date().getFullYear()}`}
            maxLength={60}
            aria-label="Navn på kjøpslisten"
          />
          <Button type="submit" disabled={creating || !name.trim()} className="h-48">
            <Plus size={18} />
            Opprett
          </Button>
        </form>
      </Section>

      <Section title="Dine lister">
        {buyLists.length === 0 ? (
          <EmptyState icon={<ListChecks size={32} />} title="Ingen kjøpslister ennå">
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
