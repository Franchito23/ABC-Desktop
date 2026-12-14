import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';

export default defineConfig(
  { ignores: ['dist', 'src-tauri', 'diseno'] },
  js.configs.recommended,
  tseslint.configs.recommended,
  { rules: { eqeqeq: 'error', curly: 'error' } },
);
