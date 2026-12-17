/**
 * Fills a fresh database with Uzbekistan's regions, book categories and
 * some sample readers and books, so the site has something to show.
 * Run with `npm run db:setup` (first time) or `npm run db:reset` (start over).
 *
 * On the live server it runs as `seed.ts --places-only`: it adds only the
 * regions, districts and categories, and only into an empty database.
 * It never deletes anything there.
 */
import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/passwords.js";
import { depositFor, type Condition } from "../src/deposit.js";

const prisma = new PrismaClient();

const regions: [string, string, string][] = [
  ["Toshkent shahri", "Ташкент", "Tashkent city"],
  ["Toshkent viloyati", "Ташкентская область", "Tashkent region"],
  ["Andijon viloyati", "Андижанская область", "Andijan region"],
  ["Buxoro viloyati", "Бухарская область", "Bukhara region"],
  ["Farg'ona viloyati", "Ферганская область", "Fergana region"],
  ["Jizzax viloyati", "Джизакская область", "Jizzakh region"],
  ["Xorazm viloyati", "Хорезмская область", "Khorezm region"],
  ["Namangan viloyati", "Наманганская область", "Namangan region"],
  ["Navoiy viloyati", "Навоийская область", "Navoi region"],
  ["Qashqadaryo viloyati", "Кашкадарьинская область", "Kashkadarya region"],
  ["Samarqand viloyati", "Самаркандская область", "Samarkand region"],
  ["Sirdaryo viloyati", "Сырдарьинская область", "Syrdarya region"],
  ["Surxondaryo viloyati", "Сурхандарьинская область", "Surkhandarya region"],
  ["Qoraqalpog'iston Respublikasi", "Республика Каракалпакстан", "Republic of Karakalpakstan"],
];

const districts: Record<string, [string, string, string][]> = {
  "Tashkent city": [
    ["Bektemir", "Бектемир", "Bektemir"],
    ["Chilonzor", "Чиланзар", "Chilanzar"],
    ["Mirobod", "Мирабад", "Mirabad"],
    ["Mirzo Ulug'bek", "Мирзо-Улугбек", "Mirzo Ulugbek"],
    ["Olmazor", "Алмазар", "Almazar"],
    ["Sergeli", "Сергели", "Sergeli"],
    ["Shayxontohur", "Шайхантахур", "Shaykhantakhur"],
    ["Uchtepa", "Учтепа", "Uchtepa"],
    ["Yakkasaroy", "Яккасарай", "Yakkasaray"],
    ["Yangihayot", "Янгихаёт", "Yangihayot"],
    ["Yashnobod", "Яшнабад", "Yashnabad"],
    ["Yunusobod", "Юнусабад", "Yunusabad"],
  ],
  "Kashkadarya region": [
    ["Qarshi shahri", "город Карши", "Karshi city"],
    ["Shahrisabz shahri", "город Шахрисабз", "Shahrisabz city"],
    ["Chiroqchi tumani", "Чиракчинский район", "Chirakchi district"],
    ["Dehqonobod tumani", "Дехканабадский район", "Dehkanabad district"],
    ["G'uzor tumani", "Гузарский район", "Guzar district"],
    ["Kasbi tumani", "Касбийский район", "Kasbi district"],
    ["Kitob tumani", "Китабский район", "Kitab district"],
    ["Koson tumani", "Касанский район", "Kasan district"],
    ["Ko'kdala tumani", "Кукдалинский район", "Kukdala district"],
    ["Mirishkor tumani", "Миришкорский район", "Mirishkor district"],
    ["Muborak tumani", "Мубарекский район", "Mubarek district"],
    ["Nishon tumani", "Нишанский район", "Nishan district"],
    ["Qamashi tumani", "Камашинский район", "Kamashi district"],
    ["Qarshi tumani", "Каршинский район", "Karshi district"],
    ["Shahrisabz tumani", "Шахрисабзский район", "Shahrisabz district"],
    ["Yakkabog' tumani", "Яккабагский район", "Yakkabag district"],
  ],
  "Samarkand region": [
    ["Samarqand shahri", "город Самарканд", "Samarkand city"],
    ["Urgut tumani", "Ургутский район", "Urgut district"],
  ],
};

const categories: [string, string, string, string][] = [
  ["fiction", "Badiiy adabiyot", "Художественная литература", "Fiction"],
  ["uzbek-classics", "O'zbek adabiyoti", "Узбекская литература", "Uzbek literature"],
  ["children", "Bolalar uchun", "Детские книги", "Children's books"],
  ["textbooks", "Darsliklar", "Учебники", "Textbooks"],
  ["mathematics", "Matematika", "Математика", "Mathematics"],
  ["physics", "Fizika", "Физика", "Physics"],
  ["engineering", "Muhandislik va texnika", "Инженерия и техника", "Engineering"],
  ["medicine", "Tibbiyot", "Медицина", "Medicine"],
  ["computer-science", "Dasturlash", "Программирование", "Computer science"],
  ["history", "Tarix", "История", "History"],
  ["languages", "Til o'rganish", "Изучение языков", "Languages"],
  ["science", "Ilmiy-ommabop", "Научно-популярное", "Popular science"],
];

async function main() {
  const placesOnly = process.argv.includes("--places-only");
  if (placesOnly) {
    if ((await prisma.city.count()) > 0) return console.log("Regions and categories are already there.");
  } else {
    if (process.env.NODE_ENV === "production") throw new Error("Refusing to wipe the live database. Use --places-only.");
    await wipe();
  }

  const cityByEn: Record<string, number> = {};
  for (const [nameUz, nameRu, nameEn] of regions) {
    const c = await prisma.city.create({ data: { nameUz, nameRu, nameEn } });
    cityByEn[nameEn] = c.id;
  }
  const districtByEn: Record<string, number> = {};
  for (const [city, list] of Object.entries(districts)) {
    for (const [nameUz, nameRu, nameEn] of list) {
      const d = await prisma.district.create({ data: { cityId: cityByEn[city], nameUz, nameRu, nameEn } });
      districtByEn[nameEn] = d.id;
    }
  }
  const cat: Record<string, number> = {};
  for (const [slug, nameUz, nameRu, nameEn] of categories) {
    const c = await prisma.category.create({ data: { slug, nameUz, nameRu, nameEn } });
    cat[slug] = c.id;
  }

  if (placesOnly) return console.log(`Added ${regions.length} regions and ${categories.length} categories.`);

  // sample readers (made-up people). They all use the password "kitobol123".
  const demoHash = await hashPassword("kitobol123");
  const mk = (name: string, email: string, city: string, bio: string) =>
    prisma.user.create({ data: { name, email, bio, cityId: cityByEn[city], passwordHash: demoHash } });
  const dilnoza = await mk("Dilnoza", "dilnoza@example.com", "Tashkent city", "Medical student. I lend the books I've finished.");
  const jasur = await mk("Jasur", "jasur@example.com", "Kashkadarya region", "Physics teacher in Qarshi.");
  const malika = await mk("Malika", "malika@example.com", "Samarkand region", "Reading Uzbek classics again, one per month.");
  const bekzod = await mk("Bekzod", "bekzod@example.com", "Kashkadarya region", "Preparing for university entrance exams.");
  const nodira = await mk("Nodira", "nodira@example.com", "Tashkent city", "Mother of three. Our shelves are full, so we pass books on.");

  type B = {
    owner: string;
    title: string;
    author: string;
    language: string;
    category: string;
    condition: string;
    mode: "LEND" | "GIVEAWAY";
    deposit?: number;
    days?: number;
    city: string;
    district?: string;
    description: string;
  };
  const books: B[] = [
    { owner: malika.id, title: "O'tkan kunlar", author: "Abdulla Qodiriy", language: "uz", category: "uzbek-classics", condition: "GOOD", mode: "LEND", deposit: 40000, city: "Samarkand region", district: "Samarkand city", description: "The first Uzbek novel. My copy has a few notes in pencil." },
    { owner: malika.id, title: "Kecha va kunduz", author: "Cho'lpon", language: "uz", category: "uzbek-classics", condition: "GOOD", mode: "LEND", deposit: 35000, city: "Samarkand region", district: "Samarkand city", description: "" },
    { owner: malika.id, title: "Asrga tatigulik kun", author: "Chingiz Aytmatov", language: "uz", category: "fiction", condition: "WORN", mode: "LEND", deposit: 30000, city: "Samarkand region", description: "The novel where the legend of the mankurt comes from." },
    { owner: jasur.id, title: "Курс общей физики, том 1", author: "И. В. Савельев", language: "ru", category: "physics", condition: "WORN", mode: "LEND", deposit: 60000, days: 30, city: "Kashkadarya region", district: "Karshi city", description: "Old but complete. Good for olympiad preparation." },
    { owner: jasur.id, title: "The Feynman Lectures on Physics, Vol. 1", author: "Richard Feynman", language: "en", category: "physics", condition: "GOOD", mode: "LEND", deposit: 150000, days: 30, city: "Kashkadarya region", district: "Karshi city", description: "Please don't fold the pages." },
    { owner: jasur.id, title: "Сборник задач по математике для поступающих во втузы", author: "М. И. Сканави", language: "ru", category: "mathematics", condition: "WORN", mode: "GIVEAWAY", city: "Kashkadarya region", district: "Karshi city", description: "I have two copies. Free for a student preparing for exams." },
    { owner: dilnoza.id, title: "Atlas of Human Anatomy", author: "Frank H. Netter", language: "en", category: "medicine", condition: "GOOD", mode: "LEND", deposit: 200000, days: 14, city: "Tashkent city", district: "Yunusabad", description: "Large format. Meet near Yunusobod metro." },
    { owner: dilnoza.id, title: "English Grammar in Use", author: "Raymond Murphy", language: "en", category: "languages", condition: "GOOD", mode: "LEND", deposit: 50000, city: "Tashkent city", district: "Yunusabad", description: "Exercises done in pencil, easy to erase." },
    { owner: dilnoza.id, title: "A Brief History of Time", author: "Stephen Hawking", language: "en", category: "science", condition: "NEW", mode: "LEND", deposit: 60000, city: "Tashkent city", district: "Yunusabad", description: "" },
    { owner: nodira.id, title: "Shum bola", author: "G'afur G'ulom", language: "uz", category: "children", condition: "GOOD", mode: "GIVEAWAY", city: "Tashkent city", district: "Chilanzar", description: "My children have grown out of it. It should go to a new reader." },
    { owner: nodira.id, title: "Sariq devni minib", author: "Xudoyberdi To'xtaboyev", language: "uz", category: "children", condition: "WORN", mode: "GIVEAWAY", city: "Tashkent city", district: "Chilanzar", description: "" },
    { owner: nodira.id, title: "Kichkina shahzoda", author: "Antuan de Sent-Ekzyuperi", language: "uz", category: "children", condition: "GOOD", mode: "LEND", deposit: 20000, city: "Tashkent city", district: "Chilanzar", description: "" },
    { owner: bekzod.id, title: "Boburnoma", author: "Zahiriddin Muhammad Bobur", language: "uz", category: "history", condition: "GOOD", mode: "LEND", deposit: 45000, city: "Kashkadarya region", district: "Kitab district", description: "" },
    { owner: bekzod.id, title: "Introduction to Algorithms", author: "Cormen, Leiserson, Rivest, Stein", language: "en", category: "computer-science", condition: "GOOD", mode: "LEND", deposit: 250000, days: 30, city: "Kashkadarya region", district: "Kitab district", description: "Third edition." },
    { owner: bekzod.id, title: "Ikki eshik orasi", author: "O'tkir Hoshimov", language: "uz", category: "uzbek-classics", condition: "WORN", mode: "GIVEAWAY", city: "Kashkadarya region", district: "Kitab district", description: "" },
  ];

  const created: Awaited<ReturnType<typeof prisma.book.create>>[] = [];
  for (const b of books) {
    created.push(
      await prisma.book.create({
        data: {
          ownerId: b.owner,
          title: b.title,
          author: b.author,
          language: b.language,
          categoryId: cat[b.category],
          condition: b.condition,
          description: b.description,
          mode: b.mode,
          // "deposit" in the list above is the book's market price; the deposit is worked out from it
          marketPrice: b.deposit ?? 0,
          depositAmount: b.mode === "LEND" ? depositFor(b.deposit ?? 30000, b.condition as Condition) : 0,
          loanDays: b.days ?? 21,
          cityId: cityByEn[b.city],
          districtId: b.district ? districtByEn[b.district] : null,
        },
      })
    );
  }

  // a little history so trust scores are not empty
  const past = async (bookIdx: number, borrowerId: string, rating: [number, number], comments: [string, string]) => {
    const book = created[bookIdx];
    const loan = await prisma.loan.create({
      data: {
        bookId: book.id,
        ownerId: book.ownerId,
        borrowerId,
        mode: "LEND",
        status: "COMPLETED",
        depositAmount: book.depositAmount,
        depositStatus: "REFUNDED",
        ownerHandedOver: true,
        borrowerReceived: true,
        loanDays: book.loanDays,
        events: {
          create: [
            { actorId: borrowerId, type: "requested" },
            { actorId: book.ownerId, type: "accepted" },
            { actorId: borrowerId, type: "deposit_paid" },
            { actorId: book.ownerId, type: "handed_over" },
            { actorId: borrowerId, type: "borrower_returned" },
            { actorId: book.ownerId, type: "returned_deposit_refunded" },
          ],
        },
      },
    });
    await prisma.review.create({ data: { loanId: loan.id, authorId: borrowerId, targetId: book.ownerId, rating: rating[0], comment: comments[0] } });
    await prisma.review.create({ data: { loanId: loan.id, authorId: book.ownerId, targetId: borrowerId, rating: rating[1], comment: comments[1] } });
  };
  await past(3, bekzod.id, [5, 5], ["Jasur explained which chapters matter for the exam.", "Returned on time, in the same condition."]);
  await past(0, dilnoza.id, [5, 4], ["Lovely copy, the notes were a bonus.", "Came back a few days late but fine."]);
  await past(7, nodira.id, [4, 5], ["Good book, quick meetup.", "Careful reader, thank you!"]);

  console.log(`Seeded ${regions.length} regions, ${categories.length} categories, 5 readers, ${books.length} books.`);
}

/** Empties every table, children first. Local development only. */
async function wipe() {
  await prisma.image.deleteMany();
  await prisma.review.deleteMany();
  await prisma.loanEvent.deleteMany();
  await prisma.loan.deleteMany();
  await prisma.favourite.deleteMany();
  await prisma.book.deleteMany();
  await prisma.user.deleteMany();
  await prisma.district.deleteMany();
  await prisma.city.deleteMany();
  await prisma.category.deleteMany();
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
