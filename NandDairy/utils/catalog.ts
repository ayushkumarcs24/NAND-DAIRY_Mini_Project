export type Product = {
  id: number; name: string; price: string; mrp: string | null; unit: string; category: string | null;
  image_url: string | null; image_back_url: string | null; description: string | null; is_available: boolean;
};

export const categoriesOf = (list: Product[]) =>
  [{ value: 'All', label: 'All' }, ...[...new Set(list.map(p => p.category || 'Other'))].map(c => ({ value: c, label: c }))];

export const matches = (p: Product, category: string, query: string) =>
  (category === 'All' || (p.category || 'Other') === category) &&
  p.name.toLowerCase().includes(query.trim().toLowerCase());
