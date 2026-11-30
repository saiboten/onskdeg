import { FormEvent, Suspense, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link as RouterLink } from "react-router-dom";
import { Check, ListPlus, Plus } from "lucide-react";
import { useBuyLists } from "../../hooks/useBuyLists";
import {
  addToBuyList,
  createBuyList,
  removeFromBuyList,
} from "../../services/buyList";
import { BuyList } from "../../types/types";
import { cn } from "../../util/cn";
import { borderButton, BorderButton, Button, IconButton } from "../common/Button";
import { StyledInput } from "../common/StyledInput";
import Loading from "../common/Loading";

interface Props {
  wishId: string;
  wishOwner: string;
  myUid: string;
  /** "icon" for the compact wish card, "button" for the wish page. */
  variant?: "button" | "icon";
}

const ListToggle = ({ list, wishId, wishOwner }: { list: BuyList; wishId: string; wishOwner: string }) => {
  const [busy, setBusy] = useState(false);
  const inList = list.items.some((item) => item.wishId === wishId);

  async function toggle() {
    setBusy(true);
    try {
      await (inList
        ? removeFromBuyList(list.id, wishId)
        : addToBuyList(list.id, wishId, wishOwner));
    } finally {
      setBusy(false);
    }
  }

  return (
    <li>
      <button
        type="button"
        onClick={toggle}
        disabled={busy}
        aria-pressed={inList}
        className="flex w-full cursor-pointer items-center gap-12 rounded-[10px] border-none bg-transparent px-8 py-10 text-left font-sans text-[1.6rem] text-text transition-colors hover:bg-secondary-dark disabled:opacity-60"
      >
        <span
          className={cn(
            "flex h-24 w-24 shrink-0 items-center justify-center rounded-[6px] border-2 border-solid",
            inList ? "border-secondary bg-secondary text-white" : "border-secondary-dark",
          )}
        >
          {inList && <Check size={16} />}
        </span>
        <span className="min-w-0 flex-1 truncate">
          {list.name}
          {list.members.length > 1 && (
            <span className="ml-8 text-[1.3rem] opacity-60">delt</span>
          )}
        </span>
        <span className="shrink-0 text-[1.3rem] opacity-60">
          {list.items.length} {list.items.length === 1 ? "ønske" : "ønsker"}
        </span>
      </button>
    </li>
  );
};

const Lists = ({ wishId, wishOwner, myUid }: Omit<Props, "variant">) => {
  const { buyLists } = useBuyLists(myUid);
  const [name, setName] = useState("");
  const [creating, setCreating] = useState(false);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setCreating(true);
    try {
      const id = await createBuyList(myUid, name);
      await addToBuyList(id, wishId, wishOwner);
      setName("");
    } finally {
      setCreating(false);
    }
  }

  return (
    <>
      {buyLists.length > 0 ? (
        <ul className="-mx-8 flex max-h-[40vh] list-none flex-col overflow-y-auto">
          {buyLists.map((list) => (
            <ListToggle key={list.id} list={list} wishId={wishId} wishOwner={wishOwner} />
          ))}
        </ul>
      ) : (
        <p className="opacity-70">Du har ingen kjøpslister ennå. Lag en her:</p>
      )}
      <form onSubmit={handleCreate} className="flex gap-8">
        <StyledInput
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={`F.eks. Jul ${new Date().getFullYear()}`}
          maxLength={60}
          aria-label="Navn på ny kjøpsliste"
        />
        <Button type="submit" disabled={creating || !name.trim()} className="h-48">
          <Plus size={18} />
          Ny liste
        </Button>
      </form>
    </>
  );
};

/** Button that opens a dialog for adding a wish to (or removing it from) buy lists. */
export const AddToBuyList = ({ variant = "button", ...props }: Props) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);

  function show(e: React.MouseEvent) {
    e.stopPropagation();
    setOpen(true);
    // Wait for the dialog to render its contents before opening it.
    requestAnimationFrame(() => dialogRef.current?.showModal());
  }

  function close() {
    dialogRef.current?.close();
  }

  return (
    <>
      {variant === "icon" ? (
        <IconButton
          aria-label="Legg i kjøpsliste"
          title="Legg i kjøpsliste"
          className="opacity-70 hover:opacity-100"
          onClick={show}
        >
          <ListPlus size={20} />
        </IconButton>
      ) : (
        <button type="button" onClick={show} className={borderButton}>
          <ListPlus size={18} />
          Legg i kjøpsliste
        </button>
      )}
      {open &&
        createPortal(
          // The portal keeps the dialog out of the card's styles; React
          // events still bubble to the card, so stop them here.
          <dialog
            ref={dialogRef}
            onClick={(e) => {
              e.stopPropagation();
              // A click on the backdrop lands on the dialog itself.
              if (e.target === dialogRef.current) close();
            }}
            onClose={() => setOpen(false)}
            className="m-auto w-[calc(100%-3.2rem)] max-w-460 rounded-[16px] border-none bg-primary-dark p-24 text-text shadow-[0_20px_50px_rgba(0,0,0,0.5)] backdrop:bg-[rgba(0,0,0,0.6)] backdrop:backdrop-blur-[4px]"
          >
            <div className="flex flex-col gap-16 text-left text-[1.6rem]">
              <div>
                <h2 className="text-[2rem] font-semibold">Legg i kjøpsliste</h2>
                <p className="text-[1.4rem] opacity-70">
                  Bare du og de du deler listen med ser den.
                </p>
              </div>
              <Suspense fallback={<Loading />}>
                <Lists {...props} />
              </Suspense>
              <div className="flex items-center justify-between gap-10">
                <RouterLink
                  to="/buylists"
                  className="text-[1.4rem] text-text underline opacity-70 hover:opacity-100"
                >
                  Se kjøpslistene
                </RouterLink>
                <BorderButton type="button" onClick={close}>
                  Ferdig
                </BorderButton>
              </div>
            </div>
          </dialog>,
          document.body,
        )}
    </>
  );
};
