'use client';

import { useEffect, useState } from 'react';
import FreeReportEditor from '@/components/FreeReportEditor';
import { saveReportParts, type PartInfo, type PartsStructure } from '@/lib/api';
import { MDL_COVER_MAX_LENGTH, formatPartEdit, isPartWritten, romanNumeral } from '@/lib/mdl';

// Rapport du MDL : champs de la couverture, puis les parties (une par une, chacune son texte).
// Couverture et parties viennent de type_structure, dans cet ordre. Chaque enregistrement
// n'envoie que ses cles : deux personnes peuvent rediger deux parties en meme temps.

interface MdlReportEditorProps {
  reportId: number;
  structure: PartsStructure;
  initialParties: Record<string, string>;
  initialPartiesInfo: Record<string, PartInfo>;
  canEdit: boolean;
  currentUser: { name: string; surname: string };
  onStatutChange: (statut: string) => void;
  onUnsavedChange?: (unsaved: boolean) => void;
}

function editedTime(info?: PartInfo): number {
  if (!info?.edited_at) return 0;
  const t = Date.parse(info.edited_at.includes('T') ? info.edited_at : info.edited_at.replace(' ', 'T'));
  return Number.isNaN(t) ? 0 : t;
}

export default function MdlReportEditor({
  reportId,
  structure,
  initialParties,
  initialPartiesInfo,
  canEdit,
  currentUser,
  onStatutChange,
  onUnsavedChange,
}: MdlReportEditorProps) {
  // Valeurs enregistrees sur le serveur (mises a jour localement apres chaque enregistrement,
  // sans recharger le rapport : les textes en cours dans les autres parties restent en place).
  const [saved, setSaved] = useState<Record<string, string>>(initialParties);
  const [infos, setInfos] = useState<Record<string, PartInfo>>(initialPartiesInfo);

  const [cover, setCover] = useState<Record<string, string>>(() =>
    Object.fromEntries(structure.couverture.map((f) => [f.cle, initialParties[f.cle] ?? '']))
  );
  const [coverSaving, setCoverSaving] = useState(false);
  const [coverMessage, setCoverMessage] = useState<{ ok: boolean; text: string } | null>(null);

  // Une partie ouverte une fois garde son editeur (cache quand on la replie) : rien n'est perdu.
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [mounted, setMounted] = useState<Record<string, boolean>>({});
  const [dirtyParts, setDirtyParts] = useState<Record<string, boolean>>({});

  const coverDirty = structure.couverture.some((f) => (cover[f.cle] ?? '') !== (saved[f.cle] ?? ''));
  const hasUnsaved = coverDirty || Object.values(dirtyParts).some(Boolean);

  // Quitter ou recharger la page avec un texte non enregistre : le navigateur demande confirmation.
  useEffect(() => {
    if (!hasUnsaved) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [hasUnsaved]);

  useEffect(() => {
    onUnsavedChange?.(hasUnsaved);
    return () => onUnsavedChange?.(false);
  }, [hasUnsaved, onUnsavedChange]);

  const markSaved = (values: Record<string, string>, statut: string) => {
    const info: PartInfo = {
      editor_name: currentUser.name,
      editor_surname: currentUser.surname,
      edited_at: new Date().toISOString(),
    };
    setSaved((prev) => ({ ...prev, ...values }));
    setInfos((prev) => ({ ...prev, ...Object.fromEntries(Object.keys(values).map((cle) => [cle, info])) }));
    onStatutChange(statut);
  };

  const handleSaveCover = async () => {
    const values = Object.fromEntries(structure.couverture.map((f) => [f.cle, (cover[f.cle] ?? '').trim()]));
    setCoverSaving(true);
    setCoverMessage(null);
    try {
      const result = await saveReportParts(reportId, values);
      setCover(values);
      markSaved(values, result.statut);
      setCoverMessage({ ok: true, text: `Couverture enregistrée à ${new Date().toLocaleTimeString('fr-FR')}` });
    } catch (err) {
      setCoverMessage({ ok: false, text: err instanceof Error ? err.message : 'Erreur lors de l\'enregistrement' });
    } finally {
      setCoverSaving(false);
    }
  };

  const togglePart = (cle: string) => {
    setExpanded((prev) => ({ ...prev, [cle]: !prev[cle] }));
    setMounted((prev) => (prev[cle] ? prev : { ...prev, [cle]: true }));
  };

  const setPartDirty = (cle: string, dirty: boolean) =>
    setDirtyParts((prev) => (!!prev[cle] === dirty ? prev : { ...prev, [cle]: dirty }));

  const coverInfo = structure.couverture
    .map((f) => infos[f.cle])
    .reduce<PartInfo | undefined>((latest, info) => (editedTime(info) > editedTime(latest) ? info : latest), undefined);
  const coverEdit = formatPartEdit(coverInfo);
  const writtenCount = structure.parties.filter((p) => isPartWritten(saved[p.cle])).length;

  return (
    <div className="space-y-6">
      {/* Couverture */}
      {structure.couverture.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
            <div>
              <h2 className="text-lg font-bold text-gray-900">Page de couverture</h2>
              {coverEdit && <p className="text-xs text-gray-500 mt-0.5">Modifié par {coverEdit}</p>}
            </div>
            {canEdit && (
              <button
                type="button"
                onClick={handleSaveCover}
                disabled={coverSaving || !coverDirty}
                className="inline-flex items-center gap-2 px-4 py-2 bg-pdc-primary text-white text-sm font-semibold rounded-lg hover:bg-pdc-primary-dark disabled:opacity-50 transition-colors"
              >
                {coverSaving ? 'Enregistrement...' : 'Enregistrer la couverture'}
              </button>
            )}
          </div>

          {canEdit ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {structure.couverture.map((f) => (
                <div key={f.cle}>
                  <label htmlFor={`mdl-cover-${f.cle}`} className="block text-sm font-medium text-gray-700 mb-1.5">
                    {f.libelle || f.cle}
                  </label>
                  <input
                    id={`mdl-cover-${f.cle}`}
                    type="text"
                    value={cover[f.cle] ?? ''}
                    onChange={(e) => setCover((prev) => ({ ...prev, [f.cle]: e.target.value }))}
                    maxLength={MDL_COVER_MAX_LENGTH}
                    placeholder={f.defaut || ''}
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-pdc-primary focus:border-pdc-primary outline-none"
                  />
                </div>
              ))}
            </div>
          ) : (
            <dl className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-3">
              {structure.couverture.map((f) => (
                <div key={f.cle}>
                  <dt className="text-xs font-medium text-gray-500">{f.libelle || f.cle}</dt>
                  <dd className="text-sm text-gray-900">{(saved[f.cle] ?? '').trim() || '—'}</dd>
                </div>
              ))}
            </dl>
          )}

          {canEdit && (coverMessage || coverDirty) && (
            <p className={`mt-3 text-xs ${coverMessage && !coverMessage.ok ? 'text-red-600' : coverDirty ? 'text-amber-700' : 'text-gray-500'}`}>
              {coverMessage && !coverMessage.ok
                ? coverMessage.text
                : coverDirty
                  ? 'Modifications non enregistrées'
                  : coverMessage?.text}
            </p>
          )}
        </div>
      )}

      {/* Parties */}
      <div>
        <div className="flex flex-wrap items-end justify-between gap-2 mb-3">
          <div>
            <h2 className="text-lg font-bold text-gray-900">Parties du rapport</h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Les exports PDF et Word ajoutent la couverture et la table des matières avec les numéros de page.
            </p>
          </div>
          <span className="text-sm text-gray-600">
            <span className="font-medium text-gray-900">{writtenCount}/{structure.parties.length}</span> rédigées
          </span>
        </div>

        <div className="space-y-3">
          {structure.parties.map((part, index) => {
            const isOpen = !!expanded[part.cle];
            const written = isPartWritten(saved[part.cle]);
            const edit = formatPartEdit(infos[part.cle]);
            const panelId = `mdl-part-${part.cle}`;
            return (
              <div key={part.cle} className="bg-white rounded-xl border border-gray-200 overflow-hidden">
                <button
                  type="button"
                  onClick={() => togglePart(part.cle)}
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  className="w-full flex items-center gap-3 px-5 py-4 text-left hover:bg-gray-50 transition-colors"
                >
                  <span className="w-7 h-7 rounded-full bg-pdc-cream-dark text-pdc-primary-dark text-xs font-bold flex items-center justify-center flex-shrink-0">
                    {romanNumeral(index + 1)}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold text-gray-900">{part.titre || part.cle}</h3>
                      <span
                        className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${
                          written ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'
                        }`}
                      >
                        {written ? 'Rédigée' : 'À rédiger'}
                      </span>
                      {dirtyParts[part.cle] && (
                        <span className="inline-flex px-2 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-800">
                          Non enregistrée
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-gray-500 mt-0.5">
                      {edit ? `Modifié par ${edit}` : 'Jamais enregistrée'}
                    </p>
                  </div>
                  <svg
                    className={`w-5 h-5 text-gray-400 flex-shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </button>

                {mounted[part.cle] && (
                  <div id={panelId} className={isOpen ? 'border-t border-gray-100 bg-gray-50 p-4' : 'hidden'}>
                    {!canEdit && !written ? (
                      <p className="text-sm text-gray-500 italic px-2 py-4">Cette partie n&apos;a pas encore été rédigée.</p>
                    ) : (
                      <FreeReportEditor
                        initialContent={saved[part.cle] ?? ''}
                        canEdit={canEdit}
                        onDirtyChange={(dirty) => setPartDirty(part.cle, dirty)}
                        onSave={async (html) => {
                          const result = await saveReportParts(reportId, { [part.cle]: html });
                          markSaved({ [part.cle]: html }, result.statut);
                        }}
                      />
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
