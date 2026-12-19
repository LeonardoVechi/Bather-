export const skins = [
  ["#ffbf8c", "#de805f"],
  ["#ffe1c8", "#eda991"],
  ["#e6a572", "#b96a49"],
  ["#bc784e", "#925038"],
  ["#92503c", "#683632"],
  ["#683b32", "#48282a"],
];
export const dyes = [
  ["#563348", "#92545b"],
  ["#30283b", "#55465c"],
  ["#a84d31", "#e78949"],
  ["#d39444", "#ffe39a"],
  ["#9194b0", "#e2e4fa"],
  ["#7043ac", "#b185fc"],
];
export const styles = ["Curto", "Cacheado", "Longo", "Coque"];
export const outfits = ["Jaqueta", "Camiseta", "Listrada"];
export const eyewear = ["Sem óculos", "De grau", "De sol"];
export const hats = ["Sem chapéu", "Boné", "Gorro"];
// One palette or style index per field, in the order above.
export const defaultLook = "000000";
const choices = [skins, dyes, styles, outfits, eyewear, hats];
export function validLook(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length === choices.length &&
    /^\d+$/.test(value) &&
    choices.every((items, i) => Number(value[i]) < items.length)
  );
}
