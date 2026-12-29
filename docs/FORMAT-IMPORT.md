# Le format d'échange avec Claude (`tere-voyage/1`)

On construit le voyage en discutant avec Claude, il donne un bloc JSON, on le colle dans **Idées › Importer**.
Dans l'autre sens, **Copier pour Claude** produit le même format.

## Exemple complet

Cet exemple est fictif. Il est relu et importé à chaque vérification automatique du dépôt
(`src/domain/exemple-import.json`).

```json
{
  "format": "tere-voyage/1",
  "etapes": [
    { "ref": "moorea-1", "ile": "moorea", "lieu": "Baie de Cook", "lat": -17.49, "lng": -149.82, "arrivee": "2028-05-04", "depart": "2028-05-08", "notes": "Exemple fictif" },
    { "ref": "fakarava-1", "ile": "Fakarava", "lieu": "Rotoava", "lat": null, "lng": null, "arrivee": "2028-05-08", "depart": "2028-05-12", "notes": null }
  ],
  "elements": [
    {
      "ref": "moorea-pension", "etape": "moorea-1", "type": "hebergement", "titre": "Pension d'exemple", "debut": "2028-05-04", "fin": "2028-05-08", "fuseau": "Pacific/Tahiti", "statut": "choisi",
      "lieu": "Baie de Cook", "prix": { "montant": 15000, "monnaie": "XPF", "base": "par_nuit" }, "annulation_avant": "2028-04-20",
      "details": { "repas_inclus": "petit déjeuner" }
    },
    {
      "ref": "moorea-exemple", "etape": "moorea-1", "type": "activite", "titre": "Exemple d'activité", "debut": "2028-05-05T08:00", "fin": "2028-05-05T12:00", "fuseau": "Pacific/Tahiti", "statut": "idee",
      "lieu": "Exemple", "lat": null, "lng": null, "telephone": null, "url": null,
      "prix": { "montant": 12000, "monnaie": "XPF", "base": "par_personne" }, "annulation_avant": null,
      "pourquoi": "Exemple", "aime": ["Exemple"], "critique": ["Exemple"],
      "avis": [{ "site": "Exemple", "note": 4.5, "sur": 5, "nombre": 100, "url": "https://example.com" }],
      "sources": [{ "titre": "Exemple", "url": "https://example.com" }], "verifie_le": "2027-12-27", "details": {}
    },
    {
      "ref": "vol-moorea-fakarava", "etape": "fakarava-1", "type": "transport", "titre": "Vol d'exemple Moorea, Fakarava", "debut": "2028-05-08T10:15", "fin": "2028-05-08T12:05", "fuseau": "Pacific/Tahiti", "statut": "choisi",
      "prix": { "montant": 84.2, "monnaie": "EUR", "base": "par_personne" },
      "details": { "mode": "avion", "de": "Moorea", "vers": "Fakarava", "compagnie": "Exemple", "numero": "XX 123", "bagages": "23 kg" }
    },
    { "ref": "table-exemple", "etape": "fakarava-1", "type": "repas", "titre": "Table d'exemple" }
  ],
  "taches": [
    { "ref": "tache-exemple", "theme": "papiers", "titre": "Exemple", "jours_avant_depart": 90, "qui": "les_deux", "url": null, "sources": [], "verifie_le": "2027-12-27" }
  ]
}
```

## Règles

| Objet | Obligatoire | Valeurs possibles |
| --- | --- | --- |
| Voyage | `format` | `tere-voyage/1` |
| `etapes[]` | `ref`, `ile`, `arrivee`, `depart` | dates `AAAA-MM-JJ` |
| `elements[]` | `ref`, `type`, `titre` | `type` : `hebergement`, `transport`, `activite`, `repas`, `note` |
| `taches[]` | `ref`, `theme`, `titre` | `theme` : `papiers`, `documents`, `douane`, `assurance`, `argent`, `travail`, `vols`, `vols_iles`, `bateau`, `logement`, `vehicule`, `transfert`, `activites`, `restos`, `reservations`, `sante`, `achats`, `valise`, `telephone`, `photo`, `maison`, `animaux`, `cadeaux`, `divers` |

- **`ref`** est l'identité de la ligne. La garder d'une version à l'autre met la ligne à jour ; en changer crée une nouvelle ligne.
  Le même `ref` importé sur les deux téléphones ne crée pas de doublon.
- **`debut` absent** : l'élément va dans Idées. `debut` et `fin` acceptent `AAAA-MM-JJ` ou `AAAA-MM-JJTHH:MM`,
  toujours en **heure locale du lieu**, telle qu'imprimée sur le billet.
- **`fuseau`** : nom IANA (`Pacific/Tahiti` par défaut, `Pacific/Marquesas`, `Europe/Paris`, `America/Los_Angeles`).
  Pour un vol qui change de fuseau, le fuseau d'arrivée va dans `details.fuseau_arrivee`.
- **`statut`** : `idee` (par défaut), `choisi`, `reserve`, `paye`.
- **`prix`** : `montant` en unité courante (`12000` XPF, `84.20` EUR), `monnaie` `XPF`, `EUR` ou `USD`,
  `base` `total`, `par_personne` ou `par_nuit`.
- **`qui`** : `moi` (la personne qui importe), `partenaire`, `les_deux`.
- **`details`** : libre. L'app affiche `mode` (`avion`, `ferry`, `voiture`, `navette`), `de`, `vers`, `compagnie`, `numero`,
  `bagages`, `repas_inclus`, `contact`, `acces`, `duree`, `prestataire`, `niveau`, `a_apporter`, `cuisine`, `reservation`, `specialite`, et `ile` pour une idée sans étape.
- **`sources`** et **`verifie_le`** : sans source, la fiche porte l'étiquette « à vérifier » ; un prix vérifié il y a plus de 90 jours est signalé.

## Ce que fait l'import

- Rien n'est écrit avant l'aperçu, qui montre chaque ligne : nouvelle, modifiée ou inchangée, avec une case.
- **Rien n'est jamais supprimé** : une ligne absente du bloc reste dans l'app.
- `null` ou un champ absent veut dire « pas d'information » : cela n'efface jamais ce qui est déjà saisi.
- Une ligne modifiée à la main depuis le dernier import, créée à la main ou supprimée dans l'app est **décochée** par défaut.
- Un champ inconnu ou une valeur illisible est ignoré avec un avertissement. Seuls un JSON incomplet et un autre `format` bloquent.

« Copier pour Claude » n'inclut ni documents, ni références de réservation, ni dépenses.
