import type { Book, Category, City, District, User } from "@prisma/client";

type Named = { nameUz: string; nameRu: string; nameEn: string };
export const names = (n: Named) => ({ uz: n.nameUz, ru: n.nameRu, en: n.nameEn });

export function publicUser(u: User & { city?: City | null }) {
  return {
    id: u.id,
    name: u.name,
    bio: u.bio,
    avatarUrl: u.avatarUrl,
    city: u.city ? { id: u.city.id, name: names(u.city) } : null,
    joinedAt: u.createdAt,
  };
}

export function bookOut(
  b: Book & {
    owner?: User & { city?: City | null };
    category?: Category;
    city?: City;
    district?: District | null;
  },
  extra: { isFavourite?: boolean } = {}
) {
  return {
    id: b.id,
    title: b.title,
    author: b.author,
    language: b.language,
    condition: b.condition,
    description: b.description,
    images: JSON.parse(b.images) as string[],
    mode: b.mode,
    marketPrice: b.marketPrice,
    depositAmount: b.depositAmount,
    loanDays: b.loanDays,
    status: b.status,
    createdAt: b.createdAt,
    category: b.category ? { id: b.category.id, slug: b.category.slug, name: names(b.category) } : undefined,
    city: b.city ? { id: b.city.id, name: names(b.city) } : undefined,
    district: b.district ? { id: b.district.id, name: names(b.district) } : null,
    owner: b.owner ? publicUser(b.owner) : undefined,
    isFavourite: extra.isFavourite ?? false,
  };
}
