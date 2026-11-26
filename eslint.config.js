import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import globals from 'globals';
import prettier from 'eslint-config-prettier';

export default tseslint.config(
  { ignores: ['dist', 'coverage', 'node_modules'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  prettier,
  {
    languageOptions: { globals: { ...globals.browser } },
    rules: {
      'no-irregular-whitespace': 'error',
    },
  },
  {
    // Логика боя должна быть детерминированной (задел под онлайн).
    files: ['src/game/**/*.ts'],
    rules: {
      'no-restricted-properties': [
        'error',
        { object: 'Math', property: 'random', message: 'Используйте seeded RNG.' },
        { object: 'Date', property: 'now', message: 'Логика боя не зависит от реального времени.' },
      ],
    },
  },
);
