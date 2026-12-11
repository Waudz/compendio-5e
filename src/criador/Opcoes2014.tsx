import './personagens-2014.css';
import { DistribuirAtributos, ehMelhoriaDeAtributo } from './DistribuirAtributos';
import { EscolhaDeSubclasse, ehEscolhaDeSubclasse } from './Beneficios';
import { SecaoRecolhivel } from '../ui/SecaoRecolhivel';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { useId, useState } from 'react';
import type { CharacterDraft } from '../rules/character-domain';
import { rotuloAtributo, rotuloOpcao, rotuloPericia } from './rotulos';
import {
  activate2014,
  classes2014,
  spells2014,
  label2014,
  shortId,
  change2014,
  choices2014,
  magiasSemprePreparadas2014,
  selected2014,
  decide2014,
  featureDescription2014,
  proficiency2014,
  proficiencyLabel2014,
  sheet2014,
  type Choice2014,
} from './regras-2014';

/** Escolhas de uma etapa. Os grupos de magias viram seções que se expandem, uma aberta por vez (começa na primeira incompleta);
 * as demais escolhas continuam como estão. */
export function ListaDeEscolhas({
  draft,
  escolhas,
  onChange,
}: {
  draft: CharacterDraft;
  escolhas: Choice2014[];
  onChange: (d: CharacterDraft) => void;
}) {
  const magias = escolhas.filter((c) => c.kind === 'spell');
  const sempre = magias.length ? magiasSemprePreparadas2014(draft) : [];
  const [aberta, setAberta] = useState(
    () => magias.find((c) => selected2014(draft, c.id).length < c.count)?.id ?? '',
  );
  return (
    <div className="character-2014">
      {escolhas
        .filter((c) => c.kind !== 'spell')
        .map((c) => (
          <BlocoDeEscolha key={c.id} draft={draft} choice={c} onChange={onChange} />
        ))}
      {magias.length > 0 && (
        <div className="grupos-de-magia">
          {sempre.length > 0 && <MagiasSemprePreparadas draft={draft} magias={sempre} />}
          {magias.map((c) => (
            <Choice
              key={c.id}
              draft={draft}
              choice={c}
              onChange={onChange}
              secao={{
                aberta: aberta === c.id,
                alternar: () => setAberta(aberta === c.id ? '' : c.id),
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}

/** Magias de domínio ou juramento: o mesmo bloco das magias preparadas, já marcadas e sem poder desmarcar. */
function MagiasSemprePreparadas({ draft, magias }: { draft: CharacterDraft; magias: ReturnType<typeof magiasSemprePreparadas2014> }) {
  const [aberta, setAberta] = useState(true), [vista, setVista] = useState('');
  const id = useId(), titulo = draft.classId === 'paladin' ? 'Magias de juramento' : draft.classId === 'druid' ? 'Magias do círculo' : 'Magias de domínio';
  const previa = magias.find((m) => m.id === vista);
  return (
    <div className="grupo-magia" role="group" aria-labelledby={id + '-titulo'}>
      <h4>
        <button type="button" className="grupo-magia-titulo" aria-expanded={aberta} onClick={() => setAberta((a) => !a)}>
          {aberta ? <ChevronDown size={16} aria-hidden="true" /> : <ChevronRight size={16} aria-hidden="true" />}
          <span id={id + '-titulo'} className="grupo-magia-rotulo">
            <span>{titulo}</span>{' '}
            <span className="grupo-magia-contador">{magias.length} sempre preparadas</span>
          </span>
        </button>
      </h4>
      {aberta && (
        <div className="grupo-magia-corpo">
          <p className="muted" style={{ fontSize: 12, margin: "6px 0" }}>Você já as tem: não contam no limite de magias preparadas.</p>
          <div className="lista-de-opcoes">
            {magias.map((m) => (
              <div className="character-spell-option" key={m.id}>
                <label className="check">
                  <input type="checkbox" checked disabled readOnly />
                  {m.name}
                </label>
                <button type="button" className="btn-secondary" aria-label={'Ver detalhes de ' + m.name} onClick={() => setVista(m.id)}>
                  Ver detalhes
                </button>
              </div>
            ))}
          </div>
          {previa && (
            <section aria-label="Detalhes de magia">
              <h4>{previa.name}</h4>
              <p>{previa.level}º círculo · {previa.details}</p>
              <p>{previa.description}</p>
              <button type="button" className="btn-secondary" onClick={() => setVista('')}>Fechar detalhes de magia</button>
            </section>
          )}
        </div>
      )}
    </div>
  );
}

/** Uma configuração por bloco: a linha inteira abre; o que já está escolhido começa recolhido, com o resumo. */
function BlocoDeEscolha(p: { draft: CharacterDraft; choice: Choice2014; onChange: (d: CharacterDraft) => void }) {
  const feitas = selected2014(p.draft, p.choice.id);
  const [inicial] = useState(feitas.length < p.choice.count);
  const nomes = feitas.map((id) => nomeDaOpcao(p.choice, id)).join(', ');
  return (
    <div className="escolha-bloco">
      <SecaoRecolhivel titulo={p.choice.name} inicial={inicial}
        resumo={`${nomes ? nomes + ' · ' : ''}${feitas.length}/${p.choice.count}`}>
        <Choice {...p} />
      </SecaoRecolhivel>
    </div>
  );
}
const nomeDaOpcao = (choice: Choice2014, id: string) =>
  choice.id === 'racial-spell-ability'
    ? rotuloAtributo(id)
    :   choice.kind === 'skill' || choice.kind === 'expertise'
    ? id.includes('thieves-tools')
      ? proficiencyLabel2014('tool:thieves-tools')
      : rotuloPericia(id)
    : choice.kind === 'ability'
      ? rotuloAtributo(id)
      : choice.kind === 'feature'
        ? rotuloOpcao(label2014(id))
        : (choice.options.find((o) => o.id === id)?.name ?? id);

export function Choice({
  draft,
  choice,
  onChange,
  secao,
}: {
  draft: CharacterDraft;
  choice: Choice2014;
  onChange: (d: CharacterDraft) => void;
  /** Seção expansível; a pesquisa e os detalhes abertos continuam guardados quando ela é recolhida. */
  secao?: { aberta: boolean; alternar: () => void };
}) {
  const id = useId();
  const [search, setSearch] = useState('');
  const [previewSpell, setPreviewSpell] = useState('');
  const selected = selected2014(draft, choice.id);
  const calculated = sheet2014(draft);
  const taken = new Set(
    calculated.provenance
      .filter(
        (g) =>
          g.source !== choice.id &&
          ((choice.kind === 'skill' && g.type === 'skill') ||
            (choice.kind === 'language' && g.type === 'language')),
      )
      .map((g) =>
        g.type === 'skill' ? g.skill : g.type === 'language' ? g.language : '',
      ),
  );
  const others = choices2014(draft).filter((c) => c.id !== choice.id);
  const unrestrictedSpell =
    choice.id === 'spells-prepared' ||
    choice.id.includes('spell-mastery') ||
    choice.id.includes('signature-spell');
  const unavailable = (id: string) =>
    taken.has(id) ||
    (choice.kind === 'proficiency' &&
      ((id.startsWith('language:') &&
        calculated.provenance.some(
          (g) =>
            g.source !== choice.id &&
            g.type === 'language' &&
            g.language === id.slice(9),
        )) ||
        (!selected.includes(id) &&
          proficiency2014(draft)
            .map((p) => p.replace(': ', ':'))
            .includes(id)))) ||
    (choice.kind === 'expertise' &&
      ((!calculated.skills.includes(id) &&
        !(id.includes('thieves-tools') && draft.classId === 'rogue')) ||
        others.some(
          (c) =>
            c.kind === 'expertise' && selected2014(draft, c.id).includes(id),
        ))) ||
    (choice.kind === 'feature' &&
      id.startsWith('srd51:feature/') &&
      others.some(
        (c) => c.kind === 'feature' && selected2014(draft, c.id).includes(id),
      )) ||
    (choice.kind === 'spell' &&
      !unrestrictedSpell &&
      others.some(
        (c) =>
          c.kind === 'spell' &&
          c.id !== 'spells-prepared' &&
          !c.id.includes('spell-mastery') &&
          !c.id.includes('signature-spell') &&
          selected2014(draft, c.id).includes(id),
      ));
  const name = (id: string) => nomeDaOpcao(choice, id);
  const preview = spells2014.find((s) => s.id === previewSpell);
  const options = choice.options.filter(
    (o) =>
      !search ||
      name(o.id)
        .toLocaleLowerCase('pt-BR')
        .includes(search.toLocaleLowerCase('pt-BR')),
  );
  const set = (ids: string[]) => onChange(decide2014(draft, choice.id, ids));
  const corpo = (
    <>
      {ehEscolhaDeSubclasse(choice) ? (
        <EscolhaDeSubclasse draft={draft} choice={choice} onChange={onChange} />
      ) : ehMelhoriaDeAtributo(choice) ? (
        <DistribuirAtributos draft={draft} choice={choice} onChange={onChange} />
      ) : choice.count === 1 && choice.options.every((o) => o.id.includes('fighting-style')) ? (
        <div className="opcoes-descritas" role="radiogroup" aria-label={choice.name}>
          {choice.options.map((o) => (
            <label key={o.id} className={selected[0] === o.id ? 'marcada' : ''}>
              <input type="radio" name={id} aria-label={name(o.id)} checked={selected[0] === o.id} disabled={unavailable(o.id)} onChange={() => set([o.id])} />
              <span><strong>{name(o.id).replace(/^Estilo de Luta: /, '')}</strong><small>{featureDescription2014(o.id)}</small></span>
            </label>
          ))}
        </div>
      ) : choice.count === 1 && choice.kind !== 'spell' ? (
        <label>
          {choice.name}
          <select
            aria-label={choice.name}
            value={selected[0] ?? ''}
            onChange={(e) => set(e.target.value ? [e.target.value] : [])}
          >
            <option value="">Selecione</option>
            {choice.options.map((o) => (
              <option key={o.id} value={o.id} disabled={unavailable(o.id)}>
                {name(o.id)}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <>
          {choice.kind === 'spell' && (
            <label>
              Filtrar {choice.name}
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
          )}
          {/* sem rolagem própria: as opções se distribuem em colunas e a etapa tem uma única rolagem */}
          {['skill', 'language', 'proficiency'].includes(choice.kind) && options.some((o) => !selected.includes(o.id) && unavailable(o.id)) && <p className="muted">Opções desativadas já vêm de outra fonte e não podem ser repetidas.</p>}
          <div className="lista-de-opcoes">
            {options.map((o) => (
              <div className="character-spell-option" key={o.id}>
                <label className="check" key={o.id}>
                  <input
                    type="checkbox"
                    checked={selected.includes(o.id)}
                    disabled={
                      !selected.includes(o.id) &&
                      (selected.length >= choice.count || unavailable(o.id))
                    }
                    onChange={(e) =>
                      set(
                        e.target.checked
                          ? [...selected, o.id]
                          : selected.filter((id) => id !== o.id),
                      )
                    }
                  />
                  {name(o.id)}
                </label>
                {choice.kind === 'feature' && featureDescription2014(o.id) && <p className="muted opcao-descricao">{featureDescription2014(o.id)}</p>}
                {choice.kind === 'spell' && (
                  <button
                    type="button"
                    className="btn-secondary"
                    aria-label={'Ver detalhes de ' + name(o.id)}
                    onClick={() => setPreviewSpell(o.id)}
                  >
                    Ver detalhes
                  </button>
                )}
              </div>
            ))}
          </div>
        </>
      )}
      {preview && (
        <section aria-label="Detalhes de magia">
          <h4>{preview.name}</h4>
          <p>
            {preview.level === 0 ? 'Truque' : preview.level + 'º círculo'} ·{' '}
            {preview.details}
          </p>
          <p>{preview.description}</p>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => setPreviewSpell('')}
          >
            Fechar detalhes de magia
          </button>
        </section>
      )}
      {!ehEscolhaDeSubclasse(choice) && selected.map((id) =>
        featureDescription2014(id) ? (
          <details key={id} open>
            <summary>{name(id)}</summary>
            <p style={{ whiteSpace: 'pre-wrap' }}>
              {featureDescription2014(id)}
            </p>
          </details>
        ) : null,
      )}
    </>
  );
  if (secao)
    return (
      <div className="grupo-magia" role="group" aria-labelledby={id + '-titulo'}>
        <h4>
          <button
            type="button"
            className="grupo-magia-titulo"
            aria-expanded={secao.aberta}
            aria-controls={secao.aberta ? id + '-corpo' : undefined}
            onClick={secao.alternar}
          >
            {secao.aberta ? (
              <ChevronDown size={16} aria-hidden="true" />
            ) : (
              <ChevronRight size={16} aria-hidden="true" />
            )}
            <span id={id + '-titulo'} className="grupo-magia-rotulo">
              <span>{choice.name}</span>{' '}
              <span className="grupo-magia-contador">
                {selected.length}/{choice.count}
              </span>
            </span>
          </button>
        </h4>
        {secao.aberta && (
          <div id={id + '-corpo'} className="grupo-magia-corpo">
            {corpo}
          </div>
        )}
      </div>
    );
  return (
    <fieldset>
      <legend>
        {choice.name} — escolha {choice.count} ({selected.length}/{choice.count}
        )
      </legend>
      {corpo}
    </fieldset>
  );
}
export function AtivarRegras2014({
  draft,
  onChange,
}: {
  draft: CharacterDraft;
  onChange: (d: CharacterDraft) => void;
}) {
  const [confirm, setConfirm] = useState(false);
  const [pendingClass, setPendingClass] = useState('');
  return (
      <section className="character-2014" aria-label="Opções do personagem">
        <p>
          As escolhas desta ficha estão preservadas. Para configurar classe,
          raça e origem pelas opções atuais, confirme a atualização deste
          rascunho.
        </p>
        <label>
          Classe para configurar
          <select
            value={pendingClass || 'fighter'}
            onChange={(e) => setPendingClass(e.target.value)}
          >
            {classes2014.map((c) => (
              <option key={c.id} value={shortId(c.id)}>
                {label2014(c.id)}
              </option>
            ))}
          </select>
        </label>
        {!confirm ? (
          <button
            type="button"
            className="btn-secondary"
            onClick={() => setConfirm(true)}
          >
            Ativar opções atuais
          </button>
        ) : (
          <div role="region" aria-label="Revisar mudança de regras">
            <p>
              Nome, atributos e inventário serão preservados. As escolhas de
              classe serão reiniciadas; uma cópia privada do rascunho anterior
              será preservada. A ficha salva só muda depois de clicar em Salvar.
            </p>
            <button
              type="button"
              className="btn-primary"
              onClick={() =>
                onChange(
                  change2014(activate2014(draft), {
                    classId: pendingClass || 'fighter',
                    ...(pendingClass && pendingClass !== 'fighter'
                      ? { hpRolls: undefined, decisions: [] }
                      : {}),
                  }),
                )
              }
            >
              Confirmar nova versão de regras
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setConfirm(false)}
            >
              Cancelar mudança de regras
            </button>
          </div>
        )}
      </section>
    );
}
