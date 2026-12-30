import countries from "./countries.json";
export type MapActor = { id: string; name: string; country: string | null };
const aliases: Record<string,string> = {"russia":"RU","russian federation":"RU","north korea":"KP","south korea":"KR","iran":"IR","syria":"SY","turkey":"TR","usa":"US","uk":"GB","china":"CN"};
export function actorCountryCode(value: string | null): string | undefined {
 const key=value?.trim().toLowerCase();
 if(!key)return undefined;
 return countries.find(c=>[c.iso2,c.iso3,c.name].some(v=>v.toLowerCase()===key))?.iso2 ?? (Object.prototype.hasOwnProperty.call(aliases,key)?aliases[key]:undefined);
}
export function groupMapActors(rows: MapActor[]): Record<string,MapActor[]> {
 const result: Record<string,MapActor[]> = {};
 for(const row of rows){const code=actorCountryCode(row.country);if(code)(result[code]??=[]).push(row);}
 return result;
}
