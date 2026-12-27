import file from "../../../data/country-plugs.json";

export type CountryPlugs = { types: string[]; voltage: number[]; frequency: number[] };

const plugs = (file as { plugs: Record<string, CountryPlugs> }).plugs;

/** Socket types (IEC letters A–O), household voltage and frequency of a country. */
export function countryPlugs(code: string): CountryPlugs | null {
  return plugs[code.toUpperCase()] ?? null;
}

/** Sockets an Israeli two-round-pin charger (Europlug, type C) goes into without an adapter. */
const TAKES_EUROPLUG = new Set(["C", "E", "F", "H", "J", "K", "L", "N"]);

/**
 * Will an ordinary Israeli charger fit? "all": every socket type there takes it; "some": only
 * part of them do (say Thailand: A, B, C, O); "adapter": none do (UK, US, Australia).
 */
export function israeliPlugFit(types: string[]): "all" | "some" | "adapter" {
  const fits = types.filter((t) => TAKES_EUROPLUG.has(t)).length;
  if (fits === 0) return "adapter";
  return fits === types.length ? "all" : "some";
}

/** Lower voltage than at home (Israel: 230 V): a 100–240 V charger is fine, a hair dryer is not. */
export function lowVoltage(voltage: number[]): boolean {
  return voltage.some((v) => v < 200);
}
