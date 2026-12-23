// Rapport du MDL (Ministere de Louange AD Bethel) : constantes, periode et petites aides d'affichage.
// La liste des champs de couverture et des parties vient du serveur (type_structure) ;
// MDL_COVER_FIELDS ne sert qu'au formulaire de creation, avant que le rapport existe.

import type { PartInfo, PartsStructure } from './api';

export const MDL_TYPE_SLUG = 'rapport-mdl';
export const MDL_TYPE_LABEL = 'Rapport du MDL';

export const MDL_COVER_FIELDS: Array<{ cle: string; libelle: string; defaut?: string }> = [
  { cle: 'section', libelle: 'Section', defaut: 'Porte des Cieux' },
  { cle: 'responsable', libelle: 'Nom du premier Responsable' },
  { cle: 'secretaire', libelle: 'Secrétaire' },
  { cle: 'tresorerie', libelle: 'Trésorerie' },
];

export const MDL_COVER_MAX_LENGTH = 150;

/** Numéro de partie en chiffres romains, comme la table des matières du modèle (I à VII) */
export function romanNumeral(n: number): string {
  if (n <= 0 || n >= 40) return String(n);
  const values: Array<[number, string]> = [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
  let rest = n;
  let out = '';
  for (const [value, digit] of values) {
    while (rest >= value) {
      out += digit;
      rest -= value;
    }
  }
  return out;
}

type Period = { annee: number; trimestre?: number | null; semestre?: number | null };

/** « 4e trimestre 2026 », « 1er semestre 2026 » ou « Année 2026 » (comme les exports du serveur) */
export function mdlPeriodLabel({ annee, trimestre, semestre }: Period): string {
  const t = Number(trimestre) || 0;
  const s = Number(semestre) || 0;
  if (t >= 1 && t <= 4) return `${t === 1 ? '1er' : `${t}e`} trimestre ${annee}`;
  if (s >= 1 && s <= 2) return `${s === 1 ? '1er' : '2e'} semestre ${annee}`;
  return `Année ${annee}`;
}

/** « T4 2026 », « S1 2026 » ou « 2026 », pour la liste des rapports */
export function mdlShortPeriodLabel({ annee, trimestre, semestre }: Period): string {
  const t = Number(trimestre) || 0;
  const s = Number(semestre) || 0;
  if (t >= 1 && t <= 4) return `T${t} ${annee}`;
  if (s >= 1 && s <= 2) return `S${s} ${annee}`;
  return String(annee);
}

export function mdlDefaultTitle(period: Period): string {
  return `Rapport du MDL - ${mdlPeriodLabel(period)}`;
}

/** Structure « parties » du type, ou null si le serveur n'en envoie pas (ou une autre forme) */
export function readPartsStructure(raw: unknown): PartsStructure | null {
  if (!raw || typeof raw !== 'object') return null;
  const s = raw as { mode?: unknown; couverture?: unknown; parties?: unknown };
  if (s.mode !== 'parties') return null;
  const keep = <T extends { cle: string }>(list: unknown): T[] =>
    (Array.isArray(list) ? list : []).filter(
      (e): e is T => !!e && typeof e === 'object' && typeof (e as { cle?: unknown }).cle === 'string' && (e as { cle: string }).cle !== ''
    );
  return {
    mode: 'parties',
    couverture: keep<PartsStructure['couverture'][number]>(s.couverture),
    parties: keep<PartsStructure['parties'][number]>(s.parties),
  };
}

/** Une partie compte comme rédigée si elle contient du texte, pas seulement des balises vides (comme le serveur) */
export function isPartWritten(html?: string | null): boolean {
  if (!html) return false;
  return html.replace(/<[^>]*>/g, '').replace(/&nbsp;|&#160;/g, ' ').trim() !== '';
}

/** « Prénom Nom le 23/12/2026 à 14:05 », ou null si la partie n'a jamais été enregistrée */
export function formatPartEdit(info?: PartInfo | null): string | null {
  if (!info || !info.edited_at) return null;
  const who = [info.editor_name, info.editor_surname].filter(Boolean).join(' ');
  // Le serveur envoie « 2026-12-23 14:05:00 » : le T rend la date lisible par tous les navigateurs.
  const date = new Date(info.edited_at.includes('T') ? info.edited_at : info.edited_at.replace(' ', 'T'));
  const when = Number.isNaN(date.getTime())
    ? info.edited_at
    : `${date.toLocaleDateString('fr-FR')} à ${date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`;
  return who ? `${who} le ${when}` : `le ${when}`;
}
