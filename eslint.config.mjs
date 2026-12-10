import expoConfig from 'eslint-config-expo/flat.js';

const features = ['account', 'notifications', 'orders', 'requests', 'returns', 'shop', 'wallet'];
const apiTypesMessage = 'API types live in src/features/<domain>/types.ts and src/lib/api/types.ts, written from the backend contract. Never import them from the web.';
const bannedTypeSources = { group: ['@/contracts', '@/contracts/*', '@web/*', '**/jadeway-web/**'], message: apiTypesMessage };

// A feature may import another feature only through its types.ts (import type); never its api, logic or screens.
const featureRule = (feature) => ({
  files: [`src/features/${feature}/**`],
  rules: {
    'no-restricted-imports': ['error', {
      patterns: [
        bannedTypeSources,
        {
          group: ['@/features/*/*', `!@/features/${feature}/*`, '!@/features/*/types'],
          message: "A feature may import another feature's types.ts only (import type). Move shared code to src/lib or src/ui.",
        },
        { group: ['**/features/*/*', '!**/features/*/types'], message: 'Use the @/features/<domain>/types alias.' },
      ],
    }],
  },
});

export default [
  ...expoConfig,
  {
    files: ['**/*.{js,jsx,ts,tsx}'],
    rules: { 'no-restricted-imports': ['error', { patterns: [bannedTypeSources] }] },
  },
  ...features.map(featureRule),
  {
    files: ['src/ui/**', 'src/theme/**', 'src/config/**'],
    rules: {
      'no-restricted-imports': ['error', {
        patterns: [
          bannedTypeSources,
          { group: ['@/features/*', '@/features/**'], message: 'src/ui, src/theme and src/config must not import features.' },
        ],
      }],
    },
  },
  {
    // src/ui is left out: its barrel (index.tsx <-> brand, surfaces, campaign-strip) already cycles and is a separate cleanup.
    files: ['src/features/**/*.{ts,tsx}', 'src/lib/**/*.{ts,tsx}', 'app/**/*.{ts,tsx}'],
    rules: { 'import/no-cycle': ['error', { ignoreExternal: true }] },
  },
];
