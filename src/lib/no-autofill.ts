/**
 * Attributs qui font taire les gestionnaires de mots de passe sur un champ.
 *
 * Une fiche de personnage n'a que des champs de texte libre, et aucun n'a de
 * rapport avec une identité réelle. Bitwarden proposait pourtant « Contact Info »
 * au-dessus du formulaire d'ajout d'objet : ses heuristiques repèrent surtout le
 * `name` du champ, et celui-ci s'appelait littéralement `name`. Le premier
 * correctif est donc de nommer les champs pour ce qu'ils sont (`itemName`,
 * `characterName`) ; ces attributs sont la ceinture par-dessus la bretelle.
 *
 * `autoComplete: "off"` seul ne suffit pas : Chrome l'ignore régulièrement sur
 * les champs texte, et les extensions ne le regardent pas du tout. Chaque
 * gestionnaire a son propre opt-out, d'où la liste — ils s'ignorent mutuellement
 * sans conflit.
 */
export const NO_AUTOFILL = {
  autoComplete: "off",
  "data-bwignore": "true", // Bitwarden
  "data-lpignore": "true", // LastPass
  "data-1p-ignore": "true", // 1Password
  "data-protonpass-ignore": "true", // Proton Pass
  "data-form-type": "other", // Dashlane
} as const;
