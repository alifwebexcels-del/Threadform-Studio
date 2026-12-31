export type GalleryTemplate = {
  id: string; sku: string; name: string; silhouette: string; fabric: string | null; gsm: number;
  moq: number; price: number; leadTimeDays: number | null; methods: { code: string; name: string }[];
};
export type GalleryFilters = {
  search: string; silhouette: string; fabric: string; minGsm: string; maxGsm: string; method: string; moq: string; lead: string;
};
export const emptyFilters: GalleryFilters = {
  search: '', silhouette: '', fabric: '', minGsm: '', maxGsm: '', method: '', moq: '', lead: '',
};
export function invalidGsmRange(f: GalleryFilters) {
  return !!f.minGsm && !!f.maxGsm && Number(f.minGsm) > Number(f.maxGsm);
}
export function filterGallery(items: GalleryTemplate[], f: GalleryFilters, sort: string) {
  if (invalidGsmRange(f)) return [];
  const search = f.search.trim().toLowerCase();
  return items.filter(t => (!search || `${t.name} ${t.sku} ${t.silhouette} ${t.fabric ?? ''}`.toLowerCase().includes(search)) &&
    (!f.silhouette || t.silhouette === f.silhouette) &&
    (!f.fabric || (f.fabric === '__unknown' ? !t.fabric : t.fabric === f.fabric)) &&
    (!f.minGsm || t.gsm >= Number(f.minGsm)) && (!f.maxGsm || t.gsm <= Number(f.maxGsm)) &&
    (!f.method || t.methods.some(m => m.code === f.method)) &&
    (!f.moq || (f.moq === 'small' ? t.moq < 50 : f.moq === 'medium' ? t.moq >= 50 && t.moq < 200 : t.moq >= 200)) &&
    (!f.lead || (f.lead === 'unknown' ? t.leadTimeDays == null : t.leadTimeDays != null &&
      (f.lead === '7' ? t.leadTimeDays <= 7 : f.lead === '14' ? t.leadTimeDays > 7 && t.leadTimeDays <= 14 :
        f.lead === '30' ? t.leadTimeDays > 14 && t.leadTimeDays <= 30 : t.leadTimeDays > 30))))
    .sort((a, b) => sort === 'price' ? a.price - b.price : sort === 'gsm' ? a.gsm - b.gsm :
      sort === 'moq' ? a.moq - b.moq : sort === 'lead' ? (a.leadTimeDays ?? Infinity) - (b.leadTimeDays ?? Infinity) :
        a.name.localeCompare(b.name));
}
