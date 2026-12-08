import fs from "node:fs";
import path from "node:path";
import type { Address } from "@/lib/types";

export type PlaceKind = "province" | "city" | "barangay";

export interface PlaceHit {
  label: string;
  province: string;
  city: string;
  barangay: string;
}

interface CityRecord {
  name: string;
  province: number;
  keys: string[];
}

interface BarangayRecord {
  name: string;
  city: number;
  key: string;
}

interface Directory {
  provinces: string[];
  provinceKeys: string[];
  cities: CityRecord[];
  barangays: BarangayRecord[];
  barangaysByKey: Map<string, number[]>;
}

let directory: Directory | null = null;

export function placeKey(value: string) {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLocaleUpperCase("en-PH")
    .replace(/\([^)]*\)/g, " ")
    .replace(/[.'’`,/-]/g, " ")
    .replace(/\b(BARANGAY|BRGY|BGY|CITY OF|MUNICIPALITY OF|PROVINCE OF)\b/g, " ")
    .replace(/[^A-Z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function loadDirectory(): Directory {
  if (directory) return directory;
  const file = JSON.parse(fs.readFileSync(path.join(process.cwd(), "data", "addresses.json"), "utf8")) as {
    provinces: string[];
    cities: [string, number][];
    barangays: [string, number][];
  };
  const provinceKeys = file.provinces.map(placeKey);
  const provinceKeySet = new Set(provinceKeys);
  const cities = file.cities.map(([name, province]) => {
    const full = placeKey(name);
    const short = full.replace(/ CITY$/, "");
    const keys = short && short !== full && !provinceKeySet.has(short) ? [full, short] : [full];
    return { name, province, keys };
  });
  const barangays = file.barangays.map(([name, city]) => ({ name, city, key: placeKey(name) }));
  const barangaysByKey = new Map<string, number[]>();
  barangays.forEach((barangay, index) => {
    const list = barangaysByKey.get(barangay.key);
    if (list) list.push(index);
    else barangaysByKey.set(barangay.key, [index]);
  });
  directory = { provinces: file.provinces, provinceKeys, cities, barangays, barangaysByKey };
  return directory;
}

function cityMatches(city: CityRecord, query: string) {
  return city.keys.some((key) => key === query || key.startsWith(query) || key.includes(query));
}

function hit(data: Directory, barangay = "", cityIndex = -1, provinceIndex = -1): PlaceHit {
  const city = cityIndex >= 0 ? data.cities[cityIndex] : undefined;
  const province = data.provinces[provinceIndex >= 0 ? provinceIndex : city?.province ?? -1] || "";
  const cityName = city?.name || "";
  const label = [barangay, cityName, province].filter(Boolean).join(", ");
  return { label, province, city: cityName, barangay };
}

export function searchPlaces(input: { q?: string; kind?: PlaceKind; province?: string; city?: string }) {
  const data = loadDirectory();
  const kind = input.kind || "barangay";
  const query = placeKey(input.q || "");
  const provinceIndex = data.provinceKeys.findIndex((key) => key === placeKey(input.province || ""));
  const cityQuery = placeKey(input.city || "");
  const cityIndexes = cityQuery
    ? data.cities.flatMap((city, index) => (city.keys.some((key) => key === cityQuery) && (provinceIndex < 0 || city.province === provinceIndex) ? [index] : []))
    : [];
  const ranked: { hit: PlaceHit; rank: number }[] = [];
  const keep = (item: PlaceHit, key: string) => {
    if (query && !key.includes(query)) return;
    const rank = !query || key === query ? 0 : key.startsWith(query) ? 1 : 2;
    if (ranked.length < 80 || (query && rank === 0)) ranked.push({ hit: item, rank });
  };

  if (kind === "province") {
    data.provinces.forEach((name, index) => keep(hit(data, "", -1, index), data.provinceKeys[index]));
  } else if (kind === "city") {
    data.cities.forEach((city, index) => {
      if (provinceIndex >= 0 && city.province !== provinceIndex) return;
      if (query && !cityMatches(city, query)) return;
      keep(hit(data, "", index), city.keys[0]);
    });
  } else if (query.length >= 2 || cityIndexes.length > 0 || provinceIndex >= 0) {
    data.barangays.forEach((barangay) => {
      if (cityIndexes.length && !cityIndexes.includes(barangay.city)) return;
      if (!cityIndexes.length && provinceIndex >= 0 && data.cities[barangay.city]?.province !== provinceIndex) return;
      keep(hit(data, barangay.name, barangay.city), barangay.key);
    });
  }

  const limit = kind === "province" ? 90 : kind === "city" ? 40 : 20;
  return ranked
    .sort((a, b) => a.rank - b.rank || a.hit.label.localeCompare(b.hit.label))
    .slice(0, limit)
    .map((item) => item.hit);
}

function tokens(value: string) {
  return value
    .split(/[,;/]/)
    .map(placeKey)
    .filter((item) => item && item !== "N/A" && item !== "NA");
}

function findProvince(data: Directory, parts: string[]) {
  return data.provinceKeys.findIndex((key) => parts.includes(key));
}

function findCity(data: Directory, parts: string[], provinceIndex: number) {
  const matches = data.cities.flatMap((city, index) => {
    if (provinceIndex >= 0 && city.province !== provinceIndex) return [];
    return city.keys.some((key) => parts.includes(key)) ? [index] : [];
  });
  if (matches.length === 1) return matches[0];
  if (matches.length > 1) {
    const ranked = matches
      .map((index) => ({
        index,
        score: Math.max(...data.cities[index].keys.filter((key) => parts.includes(key)).map((key) => key.length)),
      }))
      .sort((a, b) => b.score - a.score);
    if (ranked[0].score > ranked[1].score) return ranked[0].index;
  }
  return -1;
}

function findBarangay(data: Directory, parts: string[], cityIndex: number, provinceIndex: number) {
  const matches = parts.flatMap((part) => data.barangaysByKey.get(part) || []);
  const scoped = matches.filter((index) => {
    const barangay = data.barangays[index];
    if (cityIndex >= 0) return barangay.city === cityIndex;
    if (provinceIndex >= 0) return data.cities[barangay.city]?.province === provinceIndex;
    return true;
  });
  const uniqueCities = new Set(scoped.map((index) => data.barangays[index].city));
  if (scoped.length === 1 || uniqueCities.size === 1) return scoped[0];
  return -1;
}

export function resolveAddress(address: Address): Address {
  const data = loadDirectory();
  const barangayTokens = tokens(address.barangay);
  const cityTokens = tokens(address.city);
  const provinceTokens = tokens(address.province);
  const provinceIndex = findProvince(data, provinceTokens.length ? provinceTokens : [...cityTokens, ...barangayTokens]);
  const provinceKey = provinceIndex >= 0 ? data.provinceKeys[provinceIndex] : "";
  const withoutProvince = (items: string[]) => items.filter((item) => item !== provinceKey);
  let cityIndex = findCity(data, withoutProvince(cityTokens), provinceIndex);
  if (cityIndex < 0) cityIndex = findCity(data, withoutProvince(barangayTokens), provinceIndex);
  if (cityIndex < 0 && provinceIndex < 0) cityIndex = findCity(data, cityTokens, -1);
  const scopeProvince = provinceIndex >= 0 ? provinceIndex : cityIndex >= 0 ? data.cities[cityIndex].province : -1;
  let barangayIndex = findBarangay(data, barangayTokens, cityIndex, scopeProvince);
  if (barangayIndex < 0) barangayIndex = findBarangay(data, withoutProvince(cityTokens), cityIndex, scopeProvince);
  if (barangayIndex >= 0) {
    const barangay = data.barangays[barangayIndex];
    const city = data.cities[barangay.city];
    return { ...address, barangay: barangay.name, city: city.name, province: data.provinces[city.province] };
  }
  if (cityIndex >= 0) {
    const city = data.cities[cityIndex];
    return { ...address, city: city.name, province: data.provinces[city.province] };
  }
  if (provinceIndex >= 0) return { ...address, province: data.provinces[provinceIndex] };
  return address;
}
