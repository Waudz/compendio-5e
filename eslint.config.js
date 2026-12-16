import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';

// Lint mínimo: só regras que pegam bugs reais. Sem estilo (não há Prettier).
export default tseslint.config(
  {ignores: ['dist/**', 'node_modules/**', 'public/**', 'pwa/**', 'scripts/**', 'e2e/**', 'playwright*.ts', '.claude/**', '.impeccable/**']},
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: {globals: {...globals.browser}},
    plugins: {'react-hooks': reactHooks},
    rules: {
      'react-hooks/rules-of-hooks': 'warn',
      'react-hooks/exhaustive-deps': 'warn',
      '@typescript-eslint/no-unused-vars': ['warn', {argsIgnorePattern: '^_', varsIgnorePattern: '^_'}],
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-unused-expressions': 'off',
      'no-empty': ['warn', {allowEmptyCatch: true}],
      'no-useless-escape': 'off',
      'no-control-regex': 'off',
      'no-prototype-builtins': 'off',
      'prefer-const': 'warn',
      'no-unexpected-multiline': 'warn',
    },
  },
);
