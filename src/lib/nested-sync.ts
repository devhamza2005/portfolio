/**
 * ═══════════════════════════════════════════════════════════════════════════
 *  SYNCHRONISATION DES COLLECTIONS ENFANTS — plan pur, testable
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * ── Le bug corrigé ────────────────────────────────────────────────────────
 *
 * Les collections enfants (fonctionnalités, défis, métriques et images d'un
 * projet, missions d'une expérience, étapes de roadmap) étaient SUPPRIMÉES
 * puis RECRÉÉES à chaque enregistrement. Chaque ligne recevait donc un nouvel
 * identifiant, et ses traductions EN/AR — rattachées à l'ancien
 * (`translations.entityId`) — devenaient orphelines : le site affichait de
 * nouveau le français.
 *
 * ── Le principe ───────────────────────────────────────────────────────────
 *
 * L'identifiant d'une ligne existante fait l'aller-retour par le formulaire.
 * À l'enregistrement :
 *   • ligne portant l'id d'un enfant DE CE PARENT → mise à jour (id conservé) ;
 *   • ligne sans id, ou avec un id inconnu / d'un autre parent → création ;
 *   • enfant existant absent de la saisie → suppression.
 *
 * Un id étranger n'est JAMAIS mis à jour : on ne peut pas, en forgeant un
 * identifiant, modifier la ligne d'un autre projet.
 */

export type NestedRow = Record<string, unknown> & { id?: unknown };

export type NestedPlan = {
  updates: { id: string; data: Record<string, unknown> }[];
  creates: Record<string, unknown>[];
  deleteIds: string[];
};

/**
 * @param existingIds identifiants des enfants actuellement rattachés au parent
 * @param rows        lignes saisies, dans l'ordre voulu (l'ordre devient `order`)
 */
export function planNestedSync(existingIds: readonly string[], rows: readonly NestedRow[]): NestedPlan {
  const owned = new Set(existingIds);
  const kept = new Set<string>();
  const plan: NestedPlan = { updates: [], creates: [], deleteIds: [] };

  rows.forEach((row, order) => {
    const { id, ...rest } = row;
    const data = { ...rest, order };

    // Un même id envoyé deux fois : seule la première occurrence le garde.
    if (typeof id === "string" && owned.has(id) && !kept.has(id)) {
      kept.add(id);
      plan.updates.push({ id, data });
    } else {
      plan.creates.push(data);
    }
  });

  plan.deleteIds = existingIds.filter((id) => !kept.has(id));
  return plan;
}
