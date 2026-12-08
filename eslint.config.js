import js from '@eslint/js';
import ts from 'typescript-eslint';
import svelte from 'eslint-plugin-svelte';
import globals from 'globals';
export default ts.config(
 {ignores:['.svelte-kit/**','.vercel/**','node_modules/**','dist/**']},
 js.configs.recommended,...ts.configs.recommended,...svelte.configs['flat/recommended'],
 {languageOptions:{globals:{...globals.browser,...globals.node,...globals.serviceworker}},rules:{'@typescript-eslint/no-unused-vars':['warn',{argsIgnorePattern:'^_'}],'svelte/require-each-key':'off','svelte/prefer-svelte-reactivity':'off'}},
 {files:['**/ui/button/button.svelte'],rules:{'svelte/no-navigation-without-resolve':'off'}},
 {files:['**/*.svelte'],languageOptions:{parserOptions:{parser:ts.parser,extraFileExtensions:['.svelte']}}}
);
