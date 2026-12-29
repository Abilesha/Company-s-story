import hooks from 'eslint-plugin-react-hooks'
import ts from 'typescript-eslint'

export default ts.config(
  { ignores: ['dist', 'dist-preview'] },
  ...ts.configs.recommended,
  { files: ['src/ui/**/*.{ts,tsx}'], ...hooks.configs.flat.recommended },
  {
    // The calculations must never depend on the interface.
    files: ['src/core/**/*.ts'],
    rules: { 'no-restricted-imports': ['error', { patterns: [{ group: ['react', 'react-dom', 'react/*', '**/ui/**', '../ui', '../../ui'], message: 'src/core must not depend on the UI.' }] }] },
  },
  { rules: { '@typescript-eslint/no-non-null-assertion': 'off' } },
)
