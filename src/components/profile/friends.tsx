"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArtistAvatar } from "@/components/artists/artist-avatar";
import { buttonClasses } from "@/components/ui/button";
import { LogoLoader } from "@/components/ui/logo-loader";
import { CheckIcon, CloseIcon, UserPlusIcon } from "@/components/ui/icons";
import { announceFriendsChanged, type Friendship } from "@/lib/friends";
import { getBrowserClient } from "@/lib/supabase/client";

const SEND_RESULT: Record<string, { tone: "error" | "success"; text: string }> = {
  sent: { tone: "success", text: "Verzoek verstuurd. Jullie zijn vrienden zodra het geaccepteerd wordt." },
  already_sent: { tone: "error", text: "Je stuurde deze raver al een verzoek. Even wachten tot het geaccepteerd wordt." },
  incoming: { tone: "error", text: "Deze raver stuurde jou al een verzoek. Accepteer het hierboven." },
  friends: { tone: "error", text: "Jullie zijn al vrienden." },
  self: { tone: "error", text: "Dat is je eigen gebruikersnaam." },
  not_found: { tone: "error", text: "Geen raver gevonden met die gebruikersnaam." },
  limit: { tone: "error", text: "Je hebt al 50 openstaande verzoeken. Wacht tot er enkele geaccepteerd zijn." },
};

/**
 * Account > Vrienden: add a friend by username, accept/decline requests, see friends and sent
 * requests. Two users only become friends once the receiver accepts. Hidden until the SQL has run.
 */
export function Friends() {
  const [list, setList] = useState<Friendship[] | null>(null);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ tone: "error" | "success"; text: string } | null>(null);

  // Bumped after every change to reload the list.
  const [version, setVersion] = useState(0);
  const load = () => setVersion((v) => v + 1);

  useEffect(() => {
    let live = true;
    void getBrowserClient()
      ?.rpc("get_my_friendships")
      .then(({ data, error }) => {
        if (live && !error) setList((data ?? []) as Friendship[]);
      });
    return () => {
      live = false;
    };
  }, [version]);

  if (!list) return null;

  const incoming = list.filter((f) => f.status === "pending" && f.direction === "in");
  const friends = list.filter((f) => f.status === "accepted");
  const outgoing = list.filter((f) => f.status === "pending" && f.direction === "out");

  async function send(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const username = draft.trim().replace(/^@/, "").toLowerCase();
    if (!username) return;
    const client = getBrowserClient();
    if (!client) return;
    setSending(true);
    setMsg(null);
    const { data, error } = await client.rpc("send_friend_request", { p_username: username });
    setSending(false);
    if (error) return setMsg({ tone: "error", text: "Versturen lukte niet. Probeer het opnieuw." });
    setMsg(SEND_RESULT[data as string] ?? null);
    if (data === "sent") {
      setDraft("");
      load();
    }
  }

  async function act(id: string, call: () => PromiseLike<{ error: unknown }>, errorText: string) {
    setBusy(id);
    setMsg(null);
    const { error } = await call();
    setBusy(null);
    if (error) return setMsg({ tone: "error", text: errorText });
    load();
    announceFriendsChanged();
  }

  const client = getBrowserClient()!;
  const respond = (id: string, accept: boolean) =>
    act(id, () => client.rpc("respond_friend_request", { p_id: id, p_accept: accept }), "Dat lukte niet. Probeer het opnieuw.");
  const remove = (f: Friendship) => {
    const name = f.display_name || `@${f.username}`;
    if (f.status === "accepted" && !window.confirm(`${name} verwijderen uit je vrienden?`)) return;
    void act(f.id, () => client.rpc("remove_friendship", { p_id: f.id }), "Verwijderen lukte niet. Probeer het opnieuw.");
  };

  return (
    <section className="rounded-lg border border-line bg-surface p-6">
      <h2 className="text-xl font-semibold tracking-tight">Vrienden</h2>
      <p className="mt-1 text-sm text-silver">Stuur een verzoek met iemands gebruikersnaam. Jullie zijn pas vrienden als het verzoek geaccepteerd is.</p>

      <form onSubmit={send} className="mt-4 flex flex-wrap items-center gap-2">
        <label htmlFor="friend-username" className="sr-only">
          Gebruikersnaam van je vriend
        </label>
        <input
          id="friend-username"
          value={draft}
          onChange={(e) => setDraft(e.target.value.toLowerCase().replace(/[^a-z0-9@-]/g, "").slice(0, 25))}
          placeholder="gebruikersnaam"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          className="h-11 min-w-0 flex-1 rounded-md border border-line-strong bg-midnight px-3 text-white placeholder:text-silver/70 focus:border-lime focus:outline-none sm:max-w-xs"
        />
        <button type="submit" disabled={sending || !draft.trim()} aria-busy={sending} className={buttonClasses()}>
          {sending ? <LogoLoader size={16} label="" tone="current" /> : <UserPlusIcon />} Verzoek sturen
        </button>
      </form>
      {msg && (
        <p role={msg.tone === "error" ? "alert" : "status"} className={msg.tone === "error" ? "mt-3 text-sm text-danger" : "mt-3 text-sm text-lime"}>
          {msg.text}
        </p>
      )}

      {incoming.length > 0 && (
        <FriendGroup title={incoming.length === 1 ? "1 vriendschapsverzoek" : `${incoming.length} vriendschapsverzoeken`}>
          {incoming.map((f) => (
            <FriendRow key={f.id} f={f}>
              <button type="button" disabled={busy === f.id} onClick={() => void respond(f.id, true)} className={buttonClasses({ size: "sm" })}>
                {busy === f.id ? <LogoLoader size={14} label="" tone="current" /> : <CheckIcon />} Accepteren
              </button>
              <button type="button" disabled={busy === f.id} onClick={() => void respond(f.id, false)} className={buttonClasses({ variant: "outline", size: "sm" })}>
                Weigeren
              </button>
            </FriendRow>
          ))}
        </FriendGroup>
      )}

      <FriendGroup title={friends.length === 1 ? "1 vriend" : `${friends.length} vrienden`}>
        {friends.length ? (
          friends.map((f) => (
            <FriendRow key={f.id} f={f}>
              <IconButton label="Verwijderen uit vrienden" disabled={busy === f.id} onClick={() => remove(f)} />
            </FriendRow>
          ))
        ) : (
          <li className="text-sm text-silver">Nog geen vrienden.</li>
        )}
      </FriendGroup>

      {outgoing.length > 0 && (
        <FriendGroup title="Verstuurd, wacht op antwoord">
          {outgoing.map((f) => (
            <FriendRow key={f.id} f={f}>
              <button type="button" disabled={busy === f.id} onClick={() => remove(f)} className={buttonClasses({ variant: "ghost", size: "sm" })}>
                Annuleren
              </button>
            </FriendRow>
          ))}
        </FriendGroup>
      )}
    </section>
  );
}

function FriendGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mt-6">
      <h3 className="mb-2 text-sm font-semibold text-silver">{title}</h3>
      <ul className="flex flex-col gap-2">{children}</ul>
    </div>
  );
}

function FriendRow({ f, children }: { f: Friendship; children: React.ReactNode }) {
  const name = f.display_name || `@${f.username}`;
  const person = (
    <>
      <ArtistAvatar name={name} photoUrl={f.avatar_url ?? undefined} className="size-11 text-sm" />
      <span className="min-w-0">
        <span className="block truncate font-semibold">{name}</span>
        <span className="block truncate text-sm text-silver">@{f.username}</span>
      </span>
    </>
  );
  return (
    <li className="flex flex-wrap items-center gap-3 rounded-lg border border-line bg-midnight p-3">
      {f.is_public ? (
        <Link href={`/profiel/${f.username}`} className="flex min-w-0 flex-1 items-center gap-3 hover:text-lime">
          {person}
        </Link>
      ) : (
        <span className="flex min-w-0 flex-1 items-center gap-3">{person}</span>
      )}
      <span className="flex shrink-0 items-center gap-2">{children}</span>
    </li>
  );
}

function IconButton({ label, onClick, disabled }: { label: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className="grid size-9 place-items-center rounded-full text-silver hover:bg-line hover:text-white disabled:opacity-40"
    >
      <CloseIcon className="size-4" />
    </button>
  );
}
