import { LogoIcon } from "@/components/brand/logo";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";

/** Honest status page for routes that ship in a later phase. */
export function ComingSoon({ title, description }: { title: string; description: string }) {
  return (
    <Container className="flex flex-col items-start gap-6 py-20 sm:py-28">
      <LogoIcon className="h-10 w-auto" title="" />
      <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">{title}</h1>
      <p className="max-w-xl text-lg text-silver">{description}</p>
      <ButtonLink href="/discover" variant="outline">
        Browse events
      </ButtonLink>
    </Container>
  );
}
