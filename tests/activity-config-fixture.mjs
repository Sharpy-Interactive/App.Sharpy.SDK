import { readFileSync } from 'node:fs';
export const manifest = JSON.parse(readFileSync(new URL('../examples/sharpy.activity.json',import.meta.url), 'utf8'));
export function translations(achievements) {
  return Object.fromEntries(['ru','en','uk','be'].map(locale=>[
    locale,{locale,name:manifest.name[locale],description:manifest.description[locale],...(achievements?{achievements}: {})},
  ]));
}
export function activityConfig(overrides={}) {
  return {id:manifest.id,locales:translations(),
    views:[...manifest.views],immersiveViews:[...manifest.immersiveViews],scopes:[...manifest.scopes],
    availability:{kind:'seasonal',startsAt:new Date(manifest.availability.startsAt),endsAt:new Date(manifest.availability.endsAt)},...overrides};
}
