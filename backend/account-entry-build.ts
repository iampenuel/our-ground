import type { Plugin } from 'vite';
import { accountEntry } from '../shared/account-entry.ts';
import { homepagePreviewStyle } from '../shared/homepage-preview.ts';

const documents = {'/account':'account/entry.html','/auth/callback':'auth/entry.html'} as const;
type Route = keyof typeof documents;
const isEntry = (path:string): path is Route => path === '/account' || path === '/auth/callback';

function documentFor(html:string, path:Route, css:string[]) {
  const links = css.map(href => `<link rel="stylesheet" crossorigin href="${href}">`).join('\n');
  return html.replace('<head>', `<head><meta name="referrer" content="no-referrer">${links}`)
    .replace(/<title>.*?<\/title>/, '<title>My Account — Our Ground</title>')
    .replace('<div id="app"></div>', accountEntry(path === '/auth/callback') + '<div id="app" hidden></div>');
}

// Build from the same index and hashed route stylesheet that Vite serves to the app.
// Middleware still decides age, host and feature eligibility before the rewrite.
export function accountEntryDocuments():Plugin {
  return {
    name:'our-ground-entry-documents', enforce:'post',
    configureServer(server) {
      server.middlewares.use((req,res,next) => {
        if (req.url !== '/__entry-preview.css') return next();
        res.setHeader('Content-Type','text/css');
        res.end(homepagePreviewStyle);
      });
    },
    transformIndexHtml(html,context) {
      const path = context.originalUrl?.split('?')[0] ?? '';
      if (context.server && isEntry(path)) return documentFor(html,path,['/src/design-tokens.css','/__entry-preview.css','/src/focused-dialog.css']);
    },
    generateBundle(_options,bundle) {
      const index = bundle['index.html'];
      if (index?.type !== 'asset') return;
      const account = Object.values(bundle).find(chunk => chunk.type === 'chunk' && chunk.facadeModuleId?.endsWith('/src/account.ts'));
      if (account?.type !== 'chunk' || !account.viteMetadata?.importedCss.size) this.error('Missing account entry stylesheet');
      const css = Array.from(account.viteMetadata!.importedCss, file => '/' + file);
      for (const path of Object.keys(documents) as Route[]) {
        this.emitFile({type:'asset', fileName:documents[path], source:documentFor(String(index.source),path,css)});
      }
    },
    configurePreviewServer(server) {
      server.middlewares.use((req,_res,next) => {
        const path = req.url?.split('?')[0] ?? '';
        if (isEntry(path)) req.url = '/' + documents[path];
        next();
      });
    },
  };
}
