// Modified by LumaTrail. See public/NOTICE.txt.
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { defineConfig } from 'wxt';
import react from '@vitejs/plugin-react-swc';
import tailwindcss from 'tailwindcss';
import autoprefixer from 'autoprefixer';
import { permissionLists } from './src/ui/manifest-permissions';

// The autorun build (fixtures/autorun.mjs) keeps the optional permissions required, unless it is asked to build with the
// product's lists (WXT_PRODUCT_PERMISSIONS), to check the features without them.
const reader = process.env.WXT_LUMATRAIL_READER === '1';
const autorun = !!process.env.WXT_AUTORUN_URL;
const productPermissions = !autorun || !!process.env.WXT_PRODUCT_PERMISSIONS;

export default defineConfig({
  imports: false,
  // Unattended development builds (fixtures/autorun.mjs) go elsewhere, so dist/ stays a normal build.
  outDir: reader
    ? '.output/reader'
    : !autorun
      ? 'dist'
      : productPermissions
        ? '.output/autorun-product'
        : '.output/autorun',
  outDirTemplate: '',
  alias: {
    '@src': 'src',
  },
  manifest: {
    // The name, description and the strings Chrome shows itself follow Chrome's language (public/_locales).
    name: '__MSG_extName__',
    description: '__MSG_extDescription__',
    default_locale: 'en',
    minimum_chrome_version: '125',
    host_permissions: ['<all_urls>'],
    ...permissionLists(productPermissions ? 'product' : 'autorun'),
    action: { default_icon: 'icon-32.png', default_title: '__MSG_actionTitle__' },
    icons: { 128: 'icon-128.png' },
    commands: {
      'open-panel': { suggested_key: { default: 'Alt+Shift+N' }, description: '__MSG_commandOpenPanel__' },
      ...(autorun ? { 'open-test-panel': { description: 'Open the browser control test panel (developers)' } } : {}),
    },
  },
  // `pnpm zip` packs dist/ into dist-zip/, outside the folder Chrome loads.
  zip: {
    artifactTemplate: '../dist-zip/{{name}}-{{version}}.zip',
    exclude: ['**/*.map'],
  },
  hooks: {
    'build:publicAssets': (_wxt, files) => {
      const retained = files.filter(({ relativeDest: path }) => {
        if (reader)
          return ['PRIVACY.txt', 'LICENSE.txt', 'NOTICE.txt', 'icon-32.png', 'icon-128.png', 'lumatrail.svg'].includes(
            path,
          );
        return path !== 'brand/logo-horizontal.png';
      });
      files.splice(0, files.length, ...retained);
    },
    'entrypoints:found': (_wxt, entries) => {
      if (reader) {
        if (autorun) throw Error('Reader builds cannot use autorun');
        const popup = entries.find(e => e.name === 'reader');
        if (!popup) throw Error('Missing reader entry point');
        entries.splice(0, entries.length, popup);
        return;
      }
      if (autorun) return;
      const test = entries.findIndex(e => e.name === 'testpanel');
      if (test >= 0) entries.splice(test, 1);
      const bg = entries.find(e => e.name === 'background');
      if (bg) bg.inputPath = resolve(import.meta.dirname, 'src/extension/production.ts');
    },
    'zip:extension:start': () => mkdir('dist-zip', { recursive: true }).then(() => {}),
    'config:resolved': wxt => {
      // WXT 0.21.4 still installs Unimport's Vite plugin with imports: false; clear its presets.
      wxt.config.imports.presets = [];
      wxt.config.imports.imports = [];
    },
    'build:manifestGenerated': (_wxt, manifest) => {
      const google = process.env.LUMATRAIL_GOOGLE_CLIENT_ID;
      if (!reader && google) {
        if (!/^\d+-[a-z0-9-]+\.apps\.googleusercontent\.com$/.test(google))
          throw Error('Invalid Google extension client ID');
        manifest.permissions = [...(manifest.permissions ?? []), 'identity'];
        manifest.oauth2 = { client_id: google, scopes: [] };
      }
      if (reader) {
        delete manifest.default_locale;
        delete manifest.commands;
        delete manifest.optional_permissions;
        delete manifest.host_permissions;
        manifest.name = 'LumaTrail Reader';
        manifest.description = 'Search page passages and filter table rows locally. No model or account required.';
        manifest.permissions = ['activeTab', 'scripting'];
        manifest.action = {
          default_popup: 'reader.html',
          default_title: 'LumaTrail Reader',
          default_icon: 'icon-32.png',
        };
        manifest.content_security_policy = {
          extension_pages: "script-src 'self'; object-src 'none'; connect-src 'none'; frame-src 'none'",
        };
      }
      if (manifest.background) (manifest.background as { type?: string }).type = 'module';
      // No panel by default: the worker enables it per tab with a path.
      delete (manifest as { side_panel?: unknown }).side_panel;
    },
  },
  vite: env => ({
    plugins: [react()],
    resolve: {
      alias: {
        // puppeteer-core 25 imports @puppeteer/browsers for the `channel` option, which is never used here.
        '@puppeteer/browsers': resolve(import.meta.dirname, 'src/browser-control/host/puppeteer-browsers-stub.ts'),
      },
      conditions: ['browser', 'module', 'import', 'default'],
      mainFields: ['browser', 'module', 'main'],
    },
    css: {
      postcss: {
        plugins: [tailwindcss({ config: resolve(import.meta.dirname, 'tailwind.config.ts') }), autoprefixer()],
      },
    },
    build: {
      sourcemap: env.mode === 'development',
      minify: env.mode === 'production',
    },
  }),
});
