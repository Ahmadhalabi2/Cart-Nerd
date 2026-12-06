import js from '@eslint/js'
import tseslint from 'typescript-eslint'
import reactHooks from 'eslint-plugin-react-hooks'
import jsxA11y from 'eslint-plugin-jsx-a11y'

export default tseslint.config(
  { ignores: ['dist', 'node_modules'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  jsxA11y.flatConfigs.recommended,
  {
    files: ['src/**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks },
    rules: {
      ...reactHooks.configs.recommended.rules,
      '@typescript-eslint/no-explicit-any': 'warn',
      '@typescript-eslint/no-unused-expressions': ['error', { allowShortCircuit: true, allowTernary: true }],
      'jsx-a11y/no-noninteractive-element-interactions': 'warn',
      'jsx-a11y/click-events-have-key-events': 'warn',
      'jsx-a11y/no-static-element-interactions': 'warn',
      'jsx-a11y/no-autofocus': 'warn',
      'jsx-a11y/interactive-supports-focus': 'warn',
      '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
    },
  },
  /* مراجعة يدوية: كبسات ماوس مكمّلة لتنقّل الكيبورد (أسهم/Escape/Tab) الموجود فعلاً بنفس المكوّن:
     خلفيات النوافذ (إغلاق بالنقر خارجها)، بطاقات الكاروسيل الجانبية (aria-hidden)، خيارات القوائم المخصصة،
     وحقل autoFocus المقصود بنوافذ الإدخال وكود التأكيد. */
  {
    files: [
      'src/components/Assistant/*.tsx', 'src/components/AddToCartPopup/*.tsx', 'src/components/AuthModal/*.tsx', 'src/components/CustomSelect/*.tsx',
      'src/components/*Carousel/*.tsx', 'src/components/StepsJourney/*.tsx', 'src/components/UndoSend/*.tsx',
      'src/context/ConfirmContext.tsx', 'src/pages/Account/AccountBookings.tsx', 'src/pages/Admin/AdminSubscriptionWeeks.tsx',
      'src/pages/Admin/AdminCafeEdit.tsx', 'src/pages/Quiz/Quiz.tsx', 'src/pages/Subscriptions/*.tsx', 'src/pages/Auth/VerifyOtp.tsx',
    ],
    rules: {
      'jsx-a11y/click-events-have-key-events': 'off',
      'jsx-a11y/no-noninteractive-element-interactions': 'off',
      'jsx-a11y/no-static-element-interactions': 'off',
      'jsx-a11y/interactive-supports-focus': 'off',
      'jsx-a11y/no-autofocus': 'off',
    },
  },
)
