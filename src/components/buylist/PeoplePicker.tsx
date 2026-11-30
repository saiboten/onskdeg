import { useSuspenseQueries } from "@tanstack/react-query";
import { Check } from "lucide-react";
import { kohortQuery } from "../../hooks/useKohort";
import { userQuery, useUser } from "../../hooks/useUser";
import { cn } from "../../util/cn";
import { Avatar } from "../common/Page";

/** Everyone you can buy for: people in your groups and your extra users. */
function usePeople(myUid: string, selected: string[]) {
  const { user: me } = useUser(myUid);
  const groups = useSuspenseQueries({
    queries: (me?.groups ?? []).map(kohortQuery),
  });
  const uids = [
    ...new Set([
      ...groups.flatMap((g) => g.data.members),
      ...(me?.childs ?? []),
      // Keep people already chosen, even if they've left your groups.
      ...selected,
    ]),
  ].filter((uid) => uid && uid !== myUid);

  return useSuspenseQueries({ queries: uids.map(userQuery) })
    .map((r) => r.data)
    .filter((u) => u.uid)
    .sort((a, b) => (a.name ?? "").localeCompare(b.name ?? "", "nb"));
}

/** Toggle chips for choosing who a buy list is for. */
export const PeoplePicker = ({
  myUid,
  selected,
  onChange,
  disabled,
}: {
  myUid: string;
  selected: string[];
  onChange: (selected: string[]) => void;
  disabled?: boolean;
}) => {
  const people = usePeople(myUid, selected);

  if (!people.length) {
    return (
      <p className="text-[1.4rem] opacity-70">
        Ingen å velge ennå. Bli med i en gruppe først.
      </p>
    );
  }

  const toggle = (uid: string) =>
    onChange(
      selected.includes(uid)
        ? selected.filter((s) => s !== uid)
        : [...selected, uid],
    );

  return (
    <ul className="flex list-none flex-wrap gap-8">
      {people.map((person) => {
        const on = selected.includes(person.uid);
        return (
          <li key={person.uid}>
            <button
              type="button"
              aria-pressed={on}
              disabled={disabled}
              onClick={() => toggle(person.uid)}
              className={cn(
                "inline-flex h-40 cursor-pointer items-center gap-8 rounded-full border-2 border-solid py-0 pr-14 pl-4 font-sans text-[1.4rem] text-text transition-colors disabled:opacity-60",
                on
                  ? "border-secondary bg-secondary font-semibold"
                  : "border-secondary-dark bg-transparent hover:border-secondary",
              )}
            >
              <Avatar name={person.name} className="h-28 w-28 text-[1.1rem]" />
              {person.name ?? "Ukjent"}
              {on && <Check size={16} />}
            </button>
          </li>
        );
      })}
    </ul>
  );
};
