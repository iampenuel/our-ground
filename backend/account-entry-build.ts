import type { Plugin } from 'vite';
import { accountEntry } from '../shared/account-entry.ts';
import { homepagePreviewStyle } from '../shared/homepage-preview.ts';
import { phoneHomePhoto } from '../shared/home-photography.ts';
import { phoneQuery } from '../src/phone-layout.ts';

// The first matching theme color is used before the application mounts.
function photographicDocument(html:string) {
  return html.replace('<html lang="en">','<html lang="en" data-photo-page>')
    .replace('<meta name="theme-color"', `<meta name="apple-mobile-web-app-status-bar-style" media="${phoneQuery}" content="black-translucent"><meta name="theme-color" data-photo-theme media="${phoneQuery}" content="#202222"><meta name="theme-color"`);
}

function homeDocument(html:string) {
  return photographicDocument(html).replace('</head>',
    `<link rel="preload" as="image" fetchpriority="high" media="${phoneQuery}" href="${phoneHomePhoto.src}" imagesrcset="${phoneHomePhoto.srcset}" imagesizes="${phoneHomePhoto.sizes}"></head>`);
}

const documents = {'/account':'account/entry.html','/auth/callback':'auth/entry.html'} as const;
type Route = keyof typeof documents;
const isEntry = (path:string): path is Route => path === '/account' || path === '/auth/callback';

function documentFor(html:string, path:Route, css:string[]) {
  const links = css.map(href => `<link rel="stylesheet" crossorigin href="${href}">`).join('\n');
  return photographicDocument(html).replace('<head>', `<head><meta name="referrer" content="no-referrer">${links}`)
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
      if (context.server && path === '/') return homeDocument(html);
      if (context.server && isEntry(path)) return documentFor(html,path,['/src/design-tokens.css','/__entry-preview.css','/src/focused-dialog.css']);
    },
    generateBundle(_options,bundle) {
      const index = bundle['index.html'];
      if (index?.type !== 'asset') return;
      this.emitFile({type:'asset',fileName:'home/entry.html',source:homeDocument(String(index.source))});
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
        if (path === '/') req.url = '/home/entry.html';
        if (isEntry(path)) req.url = '/' + documents[path];
        next();
      });
    },
  };
}
