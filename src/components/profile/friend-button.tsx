"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { buttonClasses } from "@/components/ui/button";
import { LogoLoader } from "@/components/ui/logo-loader";
import { CheckIcon, UserPlusIcon } from "@/components/ui/icons";
import { announceFriendsChanged } from "@/lib/friends";
import { getBrowserClient } from "@/lib/supabase/client";

type Status = { status: "none" | "self" } | { id: string; status: "sent" | "incoming" | "friends" };

/** "Vriend toevoegen" on a public profile. Friends only after the other person accepts. */
export function FriendButton({ username }: { username: string }) {
  const auth = useAuth();
  const [s, setS] = useState<Status | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  const loggedIn = auth.status === "in";

  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!loggedIn) return;
    let live = true;
    void getBrowserClient()
      ?.rpc("get_friend_status", { p_username: username })
      .then(({ data, error: e }) => {
        if (live && !e && data) setS(data as Status);
      });
    return () => {
      live = false;
    };
  }, [loggedIn, username, version]);

  if (auth.status === "out")
    return (
      <Link href={`/inloggen?volgende=/profiel/${username}`} className={buttonClasses({ variant: "outline" })}>
        <UserPlusIcon /> Vriend toevoegen
      </Link>
    );
  if (!s || s.status === "self") return null;

  async function run(call: () => PromiseLike<{ error: unknown }>) {
    setPending(true);
    setError(false);
    const { error: e } = await call();
    setPending(false);
    if (e) return setError(true);
    setVersion((v) => v + 1);
    announceFriendsChanged();
  }
  const client = getBrowserClient()!;
  const spinner = <LogoLoader size={16} label="" tone="current" />;

  return (
    <div className="flex flex-col items-start gap-2">
      <div className="flex flex-wrap gap-2">
        {s.status === "none" && (
          <button type="button" disabled={pending} onClick={() => void run(() => client.rpc("send_friend_request", { p_username: username }))} className={buttonClasses()}>
            {pending ? spinner : <UserPlusIcon />} Vriend toevoegen
          </button>
        )}
        {s.status === "sent" && (
          <button type="button" disabled={pending} onClick={() => void run(() => client.rpc("remove_friendship", { p_id: s.id }))} className={buttonClasses({ variant: "outline" })}>
            {pending ? spinner : <CheckIcon />} Verzoek verstuurd · Annuleren
          </button>
        )}
        {s.status === "incoming" && (
          <>
            <button type="button" disabled={pending} onClick={() => void run(() => client.rpc("respond_friend_request", { p_id: s.id, p_accept: true }))} className={buttonClasses()}>
              {pending ? spinner : <CheckIcon />} Verzoek accepteren
            </button>
            <button type="button" disabled={pending} onClick={() => void run(() => client.rpc("respond_friend_request", { p_id: s.id, p_accept: false }))} className={buttonClasses({ variant: "outline" })}>
              Weigeren
            </button>
          </>
        )}
        {s.status === "friends" && (
          <span className={buttonClasses({ variant: "secondary", className: "pointer-events-none" })}>
            <CheckIcon className="text-lime" /> Vrienden
          </span>
        )}
      </div>
      {error && (
        <p role="alert" className="text-sm text-danger">
          Dat lukte niet. Probeer het opnieuw.
        </p>
      )}
    </div>
  );
}
