"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { sanitizeNextPath } from "@/lib/safe-next-path";
import styles from "@/components/FirstVisitExperience.module.css";

const AGE_VERIFIED_EVENT = "lcb:age-verified";

type AgeGatePageClientProps = {
  nextPathParam: string | null;
};

export function AgeGatePageClient({ nextPathParam }: AgeGatePageClientProps) {
  const [denied, setDenied] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const refusalHeading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (denied) refusalHeading.current?.focus();
  }, [denied]);

  const confirmMajority = async () => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/age-gate/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmed: true }),
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as { error?: string } | null;
        setError(data?.error ?? "Verification impossible.");
        return;
      }

      window.dispatchEvent(new Event(AGE_VERIFIED_EVENT));
      const destination = sanitizeNextPath(nextPathParam);
      // Browsers inherit the original fragment across the HTTP redirect to the gate.
      // It is never sent to the middleware that builds the next parameter.
      const fragment = window.location.hash;
      const keepFragment = destination.startsWith("/boutique") && !destination.includes("#") &&
        (fragment === "#avis-degustation" || /^#shop-card-[\w-]+$/.test(fragment));
      window.location.assign(keepFragment ? destination + fragment : destination);
    } catch {
      setError("Verification impossible.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="min-h-dvh bg-[#254f40] px-4 pb-10 pt-28 md:pt-36">
      <div className={`${styles.dialog} mx-auto`} data-ui-shape="panel" data-ui-layer="after">
        <div className={styles.hero} data-ui-shape="panel">
          <div className={styles.heroCopy}>
            <p className={styles.eyebrow}>Bienvenue chez nous</p>
            <h1 className={styles.title}>Avant d&apos;entrer, une seule question.</h1>
          </div>
          <Image className={styles.heroVisual} src="/mascots/home-welcome.png" alt="" width={150} height={150} priority />
        </div>
        <div className={styles.content}>

          {!denied ? (
            <>
              <p className={styles.intro}>
                Nos produits sont réservés aux adultes. Confirmez simplement que vous avez 18 ans ou plus.
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <button
                  type="button"
                  className={styles.primary}
                  data-ui-shape="control"
                  onClick={confirmMajority}
                  disabled={loading}
                >
                  {loading ? "Verification..." : "Oui, j'ai 18 ans ou plus"}
                </button>
                <button
                  type="button"
                  className={styles.secondary}
                  data-ui-shape="control"
                  onClick={() => setDenied(true)}
                  disabled={loading}
                >
                  Non
                </button>
              </div>
            </>
          ) : (
            <div className={`${styles.notice} mt-6`} data-ui-shape="panel">
              <h2 ref={refusalHeading} tabIndex={-1} className="font-semibold text-ink focus-visible:outline-2 focus-visible:outline-offset-4">
                Ce site est réservé aux personnes majeures.
              </h2>
              <p className="mt-2 text-sm text-charcoal">
                Vous ne pouvez pas accéder au contenu CBD tant que vous n&apos;avez pas l&apos;âge légal.
              </p>
            </div>
          )}

          {error ? <p className="mt-4 text-sm font-semibold text-red-700">{error}</p> : null}
        </div>
      </div>
    </section>
  );
}
