import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// The GitHub workflow sets these from the repository's own Pages address.
const site = process.env.SITE || 'http://localhost:4321';
const base = process.env.BASE_PATH || '/';

export default defineConfig({
  site,
  base,
  trailingSlash: 'always',
  integrations: [sitemap({ i18n: { defaultLocale: 'es', locales: { es: 'es', en: 'en', cs: 'cs' } } })],
});
