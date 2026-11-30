import { FormEvent, Suspense, useState } from "react";
import { Link as RouterLink, useNavigate, useParams } from "react-router-dom";
import { useSuspenseQueries } from "@tanstack/react-query";
import {
  ArrowRight,
  Check,
  ChevronRight,
  ExternalLink,
  ListChecks,
  LogOut,
  Pencil,
  ShoppingCart,
  Trash2,
  Users,
  X,
} from "lucide-react";
import {
  useBuyList,
  visibleItems,
  visibleRecipients,
} from "../../hooks/useBuyLists";
import { purchaseQuery } from "../../hooks/usePurchase";
import { wishesQuery } from "../../hooks/useWishes";
import { userQuery, useUser } from "../../hooks/useUser";
import {
  deleteBuyList,
  removeFromBuyList,
  renameBuyList,
  setRecipients,
  unshareBuyList,
} from "../../services/buyList";
import { ShareBuyList } from "./ShareBuyList";
import { PeoplePicker } from "./PeoplePicker";
import Loading from "../common/Loading";
import { BuyList, BuyListItem, Purchase, User, Wish } from "../../types/types";
import { cn } from "../../util/cn";
import { displayWishName, formatPrice } from "../../util/format";
import { togglePurchase } from "../others/OtherWish";
import { BorderButton, Button, DangerButton, IconButton } from "../common/Button";
import { Container } from "../common/Container";
import { StyledInput } from "../common/StyledInput";
import { Avatar, EmptyState, PageHeader, Panel, WishThumb } from "../common/Page";

interface Row {
  item: BuyListItem;
  /** Missing when the wish has been deleted or removed from the wish list. */
  wish?: Wish;
  owner?: User;
  purchase: Purchase;
}

/** Joins each item with its wish, the wish's owner and the purchase state. */
function useRows(list: BuyList, myUid: string): Row[] {
  const items = visibleItems(list, myUid);
  const owners = [...new Set(items.map((item) => item.wishOwner))];
  const purchases = useSuspenseQueries({
    queries: items.map((item) => purchaseQuery(item.wishId)),
  });
  const wishes = useSuspenseQueries({ queries: owners.map(wishesQuery) });
  const users = useSuspenseQueries({ queries: owners.map(userQuery) });

  return items.map((item, i) => {
    const o = owners.indexOf(item.wishOwner);
    const wish = wishes[o].data.find((w) => w.id === item.wishId);
    return {
      item,
      // Same rule as "Mine kjøp": received wishes stay, removed ones are gone.
      wish: wish && !(wish.archived && !wish.received) ? wish : undefined,
      owner: users[o].data,
      purchase: purchases[i].data,
    };
  });
}

const ItemRow = ({ row, list, myUid }: { row: Row; list: BuyList; myUid: string }) => {
  const { item, wish, owner, purchase } = row;
  const [busy, setBusy] = useState(false);
  const bought = purchase.checked;
  // Bought by someone outside the list: you need another gift.
  const boughtByOther = bought && !list.members.includes(purchase.checkedBy ?? "");
  // Bought by someone else on this shared list: fine, just say who.
  const boughtByMember = bought && !boughtByOther && purchase.checkedBy !== myUid;
  const { user: buyer } = useUser(boughtByMember ? (purchase.checkedBy ?? "") : "");

  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    try {
      await action();
    } finally {
      setBusy(false);
    }
  }

  const remove = (
    <IconButton
      aria-label="Fjern fra listen"
      title="Fjern fra listen"
      className="opacity-60 hover:opacity-100"
      disabled={busy}
      onClick={() => run(() => removeFromBuyList(list.id, item.wishId))}
    >
      <X size={20} />
    </IconButton>
  );

  if (!wish) {
    return (
      <li className="flex items-center gap-12 rounded-[12px] bg-primary p-8 opacity-60">
        <WishThumb />
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">Ønsket er fjernet</span>
        </span>
        {remove}
      </li>
    );
  }

  return (
    <li
      className={cn(
        "flex flex-wrap items-center gap-8 rounded-[12px] bg-primary p-8",
        bought && !boughtByOther && "opacity-70",
        boughtByOther && "shadow-[inset_0_0_0_2px_var(--color-negative)]",
      )}
    >
      <RouterLink
        className="flex min-w-0 flex-1 basis-200 items-center gap-12 text-text no-underline hover:opacity-80"
        to={`/other/${item.wishOwner}/${item.wishId}`}
      >
        <WishThumb src={wish.image} />
        <span className="flex min-w-0 flex-col">
          <span
            className={cn(
              "line-clamp-2 font-semibold wrap-break-word",
              bought && "line-through",
            )}
          >
            {displayWishName(wish.name)}
          </span>
          {(!!wish.price || boughtByMember) && (
            <span className="truncate text-[1.3rem] opacity-70">
              {[
                formatPrice(wish.price),
                boughtByMember && `Kjøpt av ${buyer?.name ?? "ukjent"}`,
              ]
                .filter(Boolean)
                .join(" · ")}
            </span>
          )}
        </span>
      </RouterLink>
      <div className="ml-auto flex items-center gap-4">
        {wish.link && (
          <a
            className="flex h-36 w-36 shrink-0 items-center justify-center text-text opacity-60 hover:opacity-100"
            target="_blank"
            rel="noreferrer"
            href={wish.link}
            aria-label="Åpne i nettbutikk"
            title="Åpne i nettbutikk"
          >
            <ExternalLink size={20} />
          </a>
        )}
        {remove}
        {boughtByOther ? (
          <span className="inline-flex h-36 items-center gap-6 rounded-full bg-negative px-14 text-[1.4rem] font-semibold text-white">
            <Check size={16} />
            Kjøpt av en annen
          </span>
        ) : (
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              run(() => togglePurchase(item.wishId, item.wishOwner, myUid))
            }
            title={bought ? "Angre kjøp" : "Marker som kjøpt"}
            className={cn(
              "inline-flex h-36 cursor-pointer items-center gap-6 rounded-full border-2 border-solid px-14 font-sans text-[1.4rem] font-semibold transition-colors disabled:opacity-60",
              bought
                ? "border-transparent bg-negative text-white"
                : "border-secondary bg-transparent text-text hover:bg-secondary",
            )}
          >
            {bought ? <Check size={16} /> : <ShoppingCart size={16} />}
            {bought ? "Kjøpt" : "Kjøp"}
          </button>
        )}
      </div>
      {boughtByOther && (
        <div className="flex w-full flex-wrap items-center justify-between gap-8 border-t border-solid border-secondary-dark px-4 pt-8 text-[1.4rem]">
          <span>
            Noen andre har kjøpt denne. Du trenger kanskje noe annet til{" "}
            {owner?.name ?? "denne personen"}.
          </span>
          <RouterLink
            to={`/other/${item.wishOwner}`}
            className="inline-flex items-center gap-4 font-semibold text-text"
          >
            Finn noe annet
            <ArrowRight size={16} />
          </RouterLink>
        </div>
      )}
    </li>
  );
};

const Header = ({ list, myUid }: { list: BuyList; myUid: string }) => {
  const navigate = useNavigate();
  const isOwner = list.owner === myUid;
  const { user: owner } = useUser(list.owner);
  const [mode, setMode] = useState<"view" | "rename" | "delete">("view");
  const [name, setName] = useState(list.name);

  async function handleRename(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    await renameBuyList(list, name);
    setMode("view");
  }

  async function handleDelete() {
    await deleteBuyList(list);
    navigate("/buylists");
  }

  const back = { to: "/buylists", label: "Kjøpslister" };

  if (mode === "rename") {
    return (
      <PageHeader
        back={back}
        title={
          <form onSubmit={handleRename} className="flex flex-wrap gap-8">
            <StyledInput
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={60}
              aria-label="Nytt navn"
            />
            <Button type="submit" className="h-48" disabled={!name.trim()}>
              Lagre
            </Button>
            <BorderButton type="button" className="h-48" onClick={() => setMode("view")}>
              Avbryt
            </BorderButton>
          </form>
        }
      />
    );
  }

  async function handleLeave() {
    await unshareBuyList(list, myUid);
    navigate("/buylists");
  }

  const subtitle = isOwner ? undefined : (
    <>Delt av {owner?.name ?? "ukjent"}</>
  );

  return (
    <PageHeader
      back={back}
      title={list.name}
      subtitle={subtitle}
      actions={
        mode === "delete" ? (
          <>
            <span className="text-[1.4rem]">
              {isOwner ? "Slette listen?" : "Forlate listen?"}
            </span>
            <BorderButton onClick={() => setMode("view")}>Avbryt</BorderButton>
            <DangerButton onClick={isOwner ? handleDelete : handleLeave}>
              {isOwner ? "Slett" : "Forlat"}
            </DangerButton>
          </>
        ) : !isOwner ? (
          <IconButton
            aria-label="Forlat listen"
            title="Forlat listen"
            className="opacity-70 hover:opacity-100"
            onClick={() => setMode("delete")}
          >
            <LogOut size={20} />
          </IconButton>
        ) : (
          <>
            <IconButton
              aria-label="Gi nytt navn"
              title="Gi nytt navn"
              className="opacity-70 hover:opacity-100"
              onClick={() => setMode("rename")}
            >
              <Pencil size={20} />
            </IconButton>
            <IconButton
              aria-label="Slett listen"
              title="Slett listen"
              className="opacity-70 hover:opacity-100"
              onClick={() => setMode("delete")}
            >
              <Trash2 size={20} />
            </IconButton>
          </>
        )
      }
    />
  );
};

/** One person's wishes on the list, headed by a link to their wish list. */
const PersonGroup = ({
  ownerUid,
  rows,
  list,
  myUid,
}: {
  ownerUid: string;
  rows: Row[];
  list: BuyList;
  myUid: string;
}) => {
  const { user: owner } = useUser(ownerUid);
  const active = rows.filter((r) => r.wish);
  const missing = active.filter((r) => !r.purchase.checked).length;
  const shared = list.members.length > 1;
  const mine = active.filter(
    (r) =>
      r.purchase.checked &&
      list.members.includes(r.purchase.checkedBy ?? ""),
  ).length;
  // Everything here is gone (bought by others or removed): you need a new idea.
  const needsGift = missing === 0 && mine === 0;
  const status =
    missing > 0
      ? `${missing} igjen å kjøpe`
      : mine > 0
        ? `${shared ? "Dere" : "Du"} har kjøpt ${mine}`
        : rows.length === 0
          ? "Ingen ønsker valgt ennå – finn noe"
          : `${shared ? "Dere" : "Du"} har ingen gave ennå – finn noe annet`;

  // Unbought first; otherwise keep the order they were added in.
  const sorted = [...rows].sort(
    (a, b) => Number(a.purchase.checked) - Number(b.purchase.checked),
  );

  return (
    <section>
      <RouterLink
        to={`/other/${ownerUid}`}
        className="mb-8 flex items-center gap-12 rounded-[10px] px-4 py-6 text-text no-underline transition-colors hover:bg-secondary-dark"
      >
        <Avatar name={owner?.name} className="h-32 w-32 text-[1.2rem]" />
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{owner?.name ?? "Ukjent"}</span>
          <span
            className={cn(
              "block text-[1.3rem]",
              needsGift ? "font-semibold text-negative" : "opacity-70",
            )}
          >
            {status}
          </span>
        </span>
        <span className="shrink-0 text-[1.3rem] opacity-70 max-[450px]:hidden">
          Se ønskelisten
        </span>
        <ChevronRight size={18} className="shrink-0 opacity-50" />
      </RouterLink>
      {sorted.length > 0 && (
        <ul className="flex list-none flex-col gap-8">
          {sorted.map((row) => (
            <ItemRow key={row.item.wishId} row={row} list={list} myUid={myUid} />
          ))}
        </ul>
      )}
    </section>
  );
};

/** Choose who the list is for. */
const EditPeople = ({ list, myUid }: { list: BuyList; myUid: string }) => {
  const [editing, setEditing] = useState(false);
  // Keep yourself (hidden from you) if someone else on a shared list added you.
  const [selected, setSelected] = useState(
    list.recipients.filter((r) => r !== myUid),
  );
  const [saving, setSaving] = useState(false);

  if (!editing) {
    return (
      <BorderButton type="button" onClick={() => setEditing(true)}>
        <Users size={18} />
        Velg personer
      </BorderButton>
    );
  }

  async function save() {
    setSaving(true);
    try {
      const hidden = list.recipients.filter((r) => r === myUid);
      await setRecipients(list, [...selected, ...hidden]);
      setEditing(false);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Panel className="flex flex-col gap-16">
      <p className="font-semibold">Hvem skal du kjøpe til?</p>
      <Suspense fallback={<Loading />}>
        <PeoplePicker
          myUid={myUid}
          selected={selected}
          onChange={setSelected}
          disabled={saving}
        />
      </Suspense>
      <p className="text-[1.3rem] opacity-70">
        Personer du har lagt til ønsker for, vises uansett.
      </p>
      <div className="flex gap-8">
        <Button type="button" onClick={save} disabled={saving}>
          Lagre
        </Button>
        <BorderButton type="button" onClick={() => setEditing(false)}>
          Avbryt
        </BorderButton>
      </div>
    </Panel>
  );
};

const Items = ({ list, myUid }: { list: BuyList; myUid: string }) => {
  const rows = useRows(list, myUid);
  const people = visibleRecipients(list, myUid);

  if (people.length === 0) {
    return (
      <>
        <EmptyState icon={<ListChecks size={32} />} title="Listen er tom">
          Velg hvem du skal kjøpe til, eller trykk «Legg i kjøpsliste» på
          ønskene til andre.
        </EmptyState>
        <div className="mt-16">
          <EditPeople list={list} myUid={myUid} />
        </div>
      </>
    );
  }

  const active = rows.filter((r) => r.wish);
  const bought = active.filter((r) => r.purchase.checked);
  const sum = (rs: Row[]) => rs.reduce((s, r) => s + (Number(r.wish?.price) || 0), 0);
  const summary = [
    `${bought.length} av ${active.length} kjøpt`,
    sum(active) > 0 && `Totalt ${formatPrice(sum(active))}`,
    sum(active) - sum(bought) > 0 && `${formatPrice(sum(active) - sum(bought))} igjen`,
  ].filter(Boolean);

  const takenByOthers = active.filter(
    (r) =>
      r.purchase.checked &&
      !list.members.includes(r.purchase.checkedBy ?? ""),
  ).length;

  // One group per person: chosen people first, also those without wishes yet.
  const groups = new Map<string, Row[]>(people.map((p) => [p, []]));
  for (const row of rows) {
    const owner = row.item.wishOwner;
    groups.set(owner, [...(groups.get(owner) ?? []), row]);
  }

  return (
    <>
      {active.length > 0 && (
        <p className="mb-8 text-[1.5rem] opacity-70">{summary.join(" · ")}</p>
      )}
      {takenByOthers > 0 && (
        <p className="text-[1.5rem] font-semibold text-negative">
          {takenByOthers === 1
            ? "1 ønske er kjøpt av noen andre."
            : `${takenByOthers} ønsker er kjøpt av noen andre.`}
        </p>
      )}
      <div className="mt-16 flex flex-col gap-24">
        {[...groups.entries()].map(([ownerUid, group]) => (
          <PersonGroup
            key={ownerUid}
            ownerUid={ownerUid}
            rows={group}
            list={list}
            myUid={myUid}
          />
        ))}
      </div>
      <div className="mt-24">
        <EditPeople list={list} myUid={myUid} />
      </div>
    </>
  );
};

export const BuyListDetail = ({ myUid }: { myUid: string }) => {
  const { id } = useParams<{ id: string }>();
  const { buyList } = useBuyList(id ?? "");

  if (!buyList || !buyList.members.includes(myUid)) {
    return (
      <Container>
        <PageHeader back={{ to: "/buylists", label: "Kjøpslister" }} title="Kjøpsliste" />
        <EmptyState title="Fant ikke kjøpslisten">Den kan ha blitt slettet.</EmptyState>
      </Container>
    );
  }

  return (
    <Container>
      <Header key={buyList.name} list={buyList} myUid={myUid} />
      <Items list={buyList} myUid={myUid} />
      <ShareBuyList list={buyList} myUid={myUid} />
    </Container>
  );
};
