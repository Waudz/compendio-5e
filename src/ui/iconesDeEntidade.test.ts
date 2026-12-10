import { expect, it } from 'vitest';
import { Backpack, BowArrow, FlaskConical, Shield, Shirt, Skull, Sword, Heart, PawPrint } from 'lucide-react';
import { iconeDeCriatura, iconeDeItem, iconeDeMagia } from './iconesDeEntidade';

it('escolhe o ícone pela categoria sem confundir nomes parecidos', () => {
  expect(iconeDeItem('Poção de Cura')).toBe(FlaskConical);
  expect(iconeDeItem('Adaga', 'Arma')).toBe(Sword);
  expect(iconeDeItem('Besta leve', 'Arma')).toBe(BowArrow);
  expect(iconeDeItem('Escudo', 'Armadura')).toBe(Shield);
  expect(iconeDeItem('Acolchoada', 'Armadura')).toBe(Shirt);
  expect(iconeDeItem('Ábaco', 'Equipamento de aventura')).toBe(Backpack);
  expect(iconeDeMagia('2º círculo · Encantamento · Concentração')).toBe(Heart);
  expect(iconeDeCriatura('Fera grande · ND 1')).toBe(PawPrint);
  expect(iconeDeCriatura('')).toBe(Skull);
});
