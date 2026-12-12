// @vitest-environment jsdom
import {afterEach,expect,it} from 'vitest';
import {cleanup,render,screen} from '@testing-library/react';
import {choices2014,sheet2014,VERSION_2014} from './regras-2014';
import {pendencias2014} from './pendencias';
import {DistribuirAtributos} from './DistribuirAtributos';
import {correcaoDePv} from '../pvFicha';
import {aplicarAcao,vitaisDoDraft} from '../vitais/vitais';
import type {CharacterDraft} from '../rules/character-domain';
const exemplo=():CharacterDraft=>({id:'teste-hotfix',name:'Mago de teste',ruleset:'5e-2014',catalogueVersion:VERSION_2014,raceId:'half-elf',classId:'wizard',backgroundId:'hermit',level:4,baseAbilities:{str:8,dex:13,con:14,int:15,wis:12,cha:10},decisions:[{id:'racial-abilities',optionIds:['int','con']},{id:'wizard-asi-4',optionIds:['con-int-plus-one']},{id:'wizard-proficiency-1',optionIds:['arcana','investigation']},{id:'racial-skills',optionIds:['arcana','insight']}],currentHp:30,temporaryHp:7,spentResources:{},inventory:[{id:'adaga-original',itemId:'dagger',quantity:1,equipped:true,origin:'starting'}],play:{condicoes:['Envenenado']}});
afterEach(cleanup);
it('calcula Constituição final e PV antes de limitar: 30 PV legítimos não são reduzidos',()=>{
 const d=exemplo(),s=sheet2014(d);expect(s.abilities.con).toBe(16);expect(s.maxHp).toBe(30);expect(s.currentHp).toBe(30);expect(s.draft).toBe(d);
 const simulacao=sheet2014({...d,decisions:d.decisions.filter(c=>c.id!=='wizard-asi-4')});expect(simulacao.maxHp).toBe(26);expect(simulacao.currentHp).toBe(26);expect(d.currentHp).toBe(30);expect(simulacao.temporaryHp).toBe(7);
});
it('normaliza excesso antigo sem recriar ficha, itens ou temporários; cálculo acompanha nível e Constituição',()=>{
 const d={...exemplo(),currentHp:99},s=sheet2014(d);expect(s.currentHp).toBe(30);expect(s.draft).toMatchObject({id:d.id,currentHp:30,temporaryHp:7,inventory:d.inventory,play:d.play});expect(d.currentHp).toBe(99);
 expect(sheet2014({...d,level:5}).maxHp).toBe(37);expect(sheet2014({...d,baseAbilities:{...d.baseAbilities,con:12}}).maxHp).toBe(26);
});
it('abrir melhoria de atributos com vida cheia não derruba a ficha',()=>{
 const d=exemplo(),choice=choices2014(d).find(c=>c.id==='wizard-asi-4')!;
 render(<DistribuirAtributos draft={d} choice={choice} onChange={()=>{}}/>);expect(screen.getByRole('group',{name:choice.name})).toBeTruthy();expect(screen.getByText(/Pontos disponíveis:/).textContent).toContain('Pontos disponíveis: 0');
});
it('explica a duplicidade real de Arcanismo com a classe, sem acusar Intuição nem apagar escolhas',()=>{
 const d=exemplo(),pendencias=pendencias2014(d,sheet2014(d)),p=pendencias.find(p=>p.chave==='duplicate-skill:racial-skills')!;
 expect(p.texto).toContain('Arcanismo já vem da classe (Mago)');expect(p.texto).not.toContain('Intuição já vem');expect(d.decisions.find(c=>c.id==='racial-skills')?.optionIds).toEqual(['arcana','insight']);
 const semRepetir={...d,decisions:d.decisions.map(c=>c.id==='wizard-proficiency-1'?{...c,optionIds:['history','investigation']}:c)};
 expect(sheet2014(semRepetir).pending).not.toContain('duplicate-skill:racial-skills');
});
it('repara pelo protocolo vital sem cura, perda de temporários ou condições; respeita exaustão',()=>{
 const d=exemplo();expect(correcaoDePv(d,30)).toBeUndefined();expect(correcaoDePv({...d,currentHp:0},30)).toBeUndefined();
 const acao=correcaoDePv({...d,currentHp:35},30)!;expect(acao).toEqual({tipo:'ajustar',valor:0,maximo:30});expect(aplicarAcao(vitaisDoDraft({...d,currentHp:35}),acao)).toMatchObject({pv:30,temp:7,condicoes:['Envenenado']});
 expect(correcaoDePv({...d,play:{exaustao:4}},30)).toEqual({tipo:'ajustar',valor:0,maximo:15});
});
