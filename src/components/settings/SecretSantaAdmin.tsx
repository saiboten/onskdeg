import { useState } from "react";
import { format } from "date-fns";
import { nb } from "date-fns/locale";
import { Gift, Plus, Trash2 } from "lucide-react";
import { useSecretSanta } from "../../hooks/useSecretSanta";
import { useUser } from "../../hooks/useUser";
import {
  cancelSecretSanta,
  ImpossibleDrawError,
  saveBudget,
  saveExclusions,
  secretSantaEndDate,
  startSecretSanta,
} from "../../services/secretSanta";
import { Kohort, SecretSantaExclusion } from "../../types/types";
import { cn } from "../../util/cn";
import {
  BorderButton,
  Button,
  DangerButton,
  IconButton,
} from "../common/Button";
import { Checkbox } from "../common/Checkbox";
import { Avatar, Divided, Panel, Section } from "../common/Page";
import Spinner from "../common/Spinner";
import { StyledInput } from "../common/StyledInput";

const MemberToggle = ({
  uid,
  checked,
  onChange,
}: {
  uid: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) => {
  const { user } = useUser(uid);
  return (
    <div className="px-8 py-10">
      <Checkbox
        label={
          <span className="flex items-center gap-12">
            <Avatar name={user?.name} className="h-32 w-32 text-[1.2rem]" />
            {user?.name || "Ukjent bruker"}
          </span>
        }
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
    </div>
  );
};

const ParticipantName = ({ uid }: { uid: string }) => {
  const { user } = useUser(uid);
  return (
    <span className="inline-flex items-center gap-6 rounded-full bg-primary-dark px-10 py-4 text-[1.3rem]">
      <Avatar name={user?.name} className="h-20 w-20 text-[0.9rem]" />
      {user?.name || "Ukjent bruker"}
    </span>
  );
};

const formatEnd = (date: Date) => format(date, "d. MMMM yyyy", { locale: nb });

const PersonChip = ({
  uid,
  selected,
  onClick,
}: {
  uid: string;
  selected: boolean;
  onClick: () => void;
}) => {
  const { user } = useUser(uid);
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        "inline-flex cursor-pointer items-center gap-6 rounded-full border-2 px-10 py-4 text-[1.3rem] text-text transition-colors",
        selected
          ? "border-secondary bg-secondary"
          : "border-secondary-dark bg-primary-dark hover:border-secondary",
      )}
    >
      <Avatar name={user?.name} className="h-20 w-20 text-[0.9rem]" />
      {user?.name || "Ukjent bruker"}
    </button>
  );
};

/** Free text on what to spend, shown to every Secret Santa in the group. */
const Budget = ({
  kohortId,
  budget,
}: {
  kohortId: string;
  budget: string;
}) => {
  const [value, setValue] = useState(budget);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const changed = value.trim() !== budget;

  async function save() {
    setSaving(true);
    setError("");
    try {
      await saveBudget(kohortId, value);
      setSaved(true);
    } catch (e) {
      console.error("Saving Secret Santa budget failed", e);
      setError("Kunne ikke lagre. Prøv igjen.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      className="flex flex-col gap-8"
      onSubmit={(e) => {
        e.preventDefault();
        if (changed) save();
      }}
    >
      <label htmlFor="secret-santa-budget" className="font-semibold">
        Forventet sum
      </label>
      <div className="flex flex-wrap gap-10">
        <StyledInput
          id="secret-santa-budget"
          value={value}
          maxLength={200}
          placeholder="F.eks. rundt 300 kr"
          onChange={(e) => {
            setValue(e.target.value);
            setSaved(false);
          }}
        />
        <Button type="submit" disabled={saving || !changed}>
          {saving ? <Spinner /> : "Lagre"}
        </Button>
      </div>
      <p className="text-[1.3rem] opacity-70">
        {saved && !changed
          ? "Lagret. Alle nissene ser dette på forsiden."
          : "Vises for alle nissene sammen med hvem de skal gi til."}
      </p>
      {error && <p className="text-[1.4rem] text-negative">{error}</p>}
    </form>
  );
};

/**
 * Lets the admin mark groups of people (e.g. couples) who must not draw
 * each other. Saved on the group right away, so they're kept for redraws.
 */
const Exclusions = ({
  kohortId,
  members,
  exclusions,
}: {
  kohortId: string;
  members: string[];
  exclusions: SecretSantaExclusion[];
}) => {
  const [adding, setAdding] = useState<Set<string> | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // People who left the group are hidden; groups left with under two
  // members no longer do anything.
  const visible = exclusions
    .map((e, index) => ({
      index,
      members: e.members.filter((m) => members.includes(m)),
    }))
    .filter((e) => e.members.length >= 2);

  async function save(next: SecretSantaExclusion[]) {
    setSaving(true);
    setError("");
    try {
      await saveExclusions(kohortId, next);
      setAdding(null);
    } catch (e) {
      console.error("Saving Secret Santa exclusions failed", e);
      setError("Kunne ikke lagre. Prøv igjen.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-10 border-t border-secondary-dark pt-16">
      <div>
        <p className="font-semibold">Kan ikke trekke hverandre</p>
        <p className="text-[1.3rem] opacity-70">
          F.eks. et par eller søsken. Personer i samme gruppe trekker aldri
          hverandre.
        </p>
      </div>

      {visible.length > 0 && (
        <ul className="flex list-none flex-col gap-8">
          {visible.map(({ index, members: group }) => (
            <li
              key={index}
              className="flex items-center gap-8 rounded-[12px] bg-primary-dark p-8"
            >
              <div className="flex min-w-0 flex-1 flex-wrap gap-6">
                {group.map((uid) => (
                  <ParticipantName key={uid} uid={uid} />
                ))}
              </div>
              <IconButton
                aria-label="Fjern gruppe"
                disabled={saving}
                onClick={() =>
                  save(exclusions.filter((_, i) => i !== index))
                }
              >
                <Trash2 size={18} />
              </IconButton>
            </li>
          ))}
        </ul>
      )}

      {adding ? (
        <div className="flex flex-col gap-10 rounded-[12px] bg-primary-dark p-12">
          <p className="text-[1.4rem]">Velg hvem som hører sammen:</p>
          <div className="flex flex-wrap gap-6">
            {members.map((uid) => (
              <PersonChip
                key={uid}
                uid={uid}
                selected={adding.has(uid)}
                onClick={() => {
                  const next = new Set(adding);
                  if (next.has(uid)) next.delete(uid);
                  else next.add(uid);
                  setAdding(next);
                }}
              />
            ))}
          </div>
          <div className="flex flex-wrap justify-end gap-10">
            <BorderButton onClick={() => setAdding(null)}>Avbryt</BorderButton>
            <Button
              disabled={saving || adding.size < 2}
              onClick={() =>
                save([...exclusions, { members: [...adding] }])
              }
            >
              {saving ? <Spinner /> : "Lagre gruppe"}
            </Button>
          </div>
        </div>
      ) : (
        <div>
          <BorderButton onClick={() => setAdding(new Set())}>
            <Plus size={18} />
            Legg til gruppe
          </BorderButton>
        </div>
      )}
      {error && <p className="text-[1.4rem] text-negative">{error}</p>}
    </div>
  );
};

export const SecretSantaAdmin = ({
  kohort,
  kohortId,
}: {
  kohort: Kohort;
  kohortId: string;
}) => {
  const { draw, unavailable } = useSecretSanta(kohortId);
  // Members still in the group; a redraw starts from the current participants.
  const members = kohort.members;
  const exclusions = kohort.secretSantaExclusions ?? [];
  const [picking, setPicking] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set(members));
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const showPicker = !draw || picking;

  function openPicker() {
    setSelected(
      new Set(members.filter((m) => draw?.participants.includes(m) ?? true)),
    );
    setPicking(true);
  }

  async function run(action: () => Promise<void>) {
    setSaving(true);
    setError("");
    try {
      await action();
      setPicking(false);
      setConfirmCancel(false);
    } catch (e) {
      console.error("Secret Santa failed", e);
      setError(
        e instanceof ImpossibleDrawError
          ? "Det går ikke å trekke med disse gruppene. Fjern en gruppe eller ta med flere deltakere."
          : "Noe gikk galt. Prøv igjen.",
      );
    } finally {
      setSaving(false);
    }
  }

  const selectedMembers = members.filter((m) => selected.has(m));

  if (unavailable) {
    return (
      <Section title="Hemmelig nisse">
        <Panel>
          <p className="text-[1.4rem] opacity-80">
            Hemmelig nisse er ikke tilgjengelig akkurat nå. Prøv igjen senere.
          </p>
        </Panel>
      </Section>
    );
  }

  return (
    <Section
      title="Hemmelig nisse"
      description={
        draw
          ? `Aktiv til ${formatEnd(draw.endsAt.toDate())}. Hver deltaker ser bare hvem de selv skal gi til – heller ikke du ser parene.`
          : `Velg hvem som er med. Alle trekker én annen deltaker å gi en gave til. Gjelder til ${formatEnd(secretSantaEndDate())}.`
      }
    >
      <Panel className="flex flex-col gap-16">
        <Budget kohortId={kohortId} budget={kohort.secretSantaBudget ?? ""} />
        <div className="border-t border-secondary-dark" />
        {showPicker ? (
          <>
            <Divided>
              {members.map((uid) => (
                <MemberToggle
                  key={uid}
                  uid={uid}
                  checked={selected.has(uid)}
                  onChange={(checked) => {
                    const next = new Set(selected);
                    if (checked) next.add(uid);
                    else next.delete(uid);
                    setSelected(next);
                  }}
                />
              ))}
            </Divided>
            <Exclusions
              kohortId={kohortId}
              members={members}
              exclusions={exclusions}
            />
            <div className="flex flex-wrap items-center justify-end gap-10">
              <span className="mr-auto text-[1.4rem] opacity-70">
                {selectedMembers.length < 2
                  ? "Velg minst to deltakere"
                  : `${selectedMembers.length} deltakere`}
              </span>
              {draw && (
                <BorderButton onClick={() => setPicking(false)}>
                  Avbryt
                </BorderButton>
              )}
              <Button
                disabled={saving || selectedMembers.length < 2}
                onClick={() =>
                  run(() =>
                    startSecretSanta(
                      {
                        id: kohortId,
                        groupName: kohort.groupName,
                        admin: kohort.admin,
                      },
                      selectedMembers,
                      exclusions,
                    ),
                  )
                }
              >
                {saving ? <Spinner /> : <Gift size={18} />}
                {draw ? "Trekk på nytt" : "Trekk hemmelige nisser"}
              </Button>
            </div>
          </>
        ) : (
          <>
            <div>
              <p className="mb-8 font-semibold">
                {draw.participants.length} deltakere
              </p>
              <div className="flex flex-wrap gap-6">
                {draw.participants.map((uid) => (
                  <ParticipantName key={uid} uid={uid} />
                ))}
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-10">
              {confirmCancel ? (
                <>
                  <span className="mr-auto text-[1.4rem]">
                    Avslutte hemmelig nisse? Alle trekningene slettes.
                  </span>
                  <BorderButton onClick={() => setConfirmCancel(false)}>
                    Avbryt
                  </BorderButton>
                  <DangerButton
                    disabled={saving}
                    onClick={() => run(() => cancelSecretSanta(kohortId))}
                  >
                    {saving ? <Spinner /> : "Ja, avslutt"}
                  </DangerButton>
                </>
              ) : (
                <>
                  <BorderButton onClick={() => setConfirmCancel(true)}>
                    Avslutt
                  </BorderButton>
                  <Button onClick={openPicker}>
                    <Gift size={18} />
                    Trekk på nytt
                  </Button>
                </>
              )}
            </div>
          </>
        )}
        {error && <p className="text-[1.4rem] text-negative">{error}</p>}
      </Panel>
    </Section>
  );
};
