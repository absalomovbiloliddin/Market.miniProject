import knex from "knex";
import fs from "fs";
import path from "path";

const DB_FILE = process.env.DATABASE_FILE || "./data/db.sqlite";

export const db = knex({
  client: "sqlite3",
  connection: {
    filename: DB_FILE,
  },
  useNullAsDefault: true,
});

export async function initDb() {
  const dir = path.dirname(DB_FILE);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  // Users
  await db.schema.hasTable("users").then(async (exists) => {
    if (!exists) {
      await db.schema.createTable("users", (table) => {
        table.increments("id").primary();
        table.string("name").notNullable();
        table.string("email").notNullable().unique();
        table.string("password").notNullable();
        table.boolean("is_admin").notNullable().defaultTo(false);
        table.timestamp("created_at").defaultTo(db.fn.now());
      });
    }
  });

  // Categories
  await db.schema.hasTable("categories").then(async (exists) => {
    if (!exists) {
      await db.schema.createTable("categories", (table) => {
        table.increments("id").primary();
        table.string("name").notNullable().unique();
      });
    }
  });

  // Products
  await db.schema.hasTable("products").then(async (exists) => {
    if (!exists) {
      await db.schema.createTable("products", (table) => {
        table.increments("id").primary();
        table.string("name").notNullable();
        table.decimal("price", 12, 2).notNullable().defaultTo(0);
        table.integer("category_id").unsigned().references("id").inTable("categories").onDelete("SET NULL");
        table.text("description");
        table.string("image_url");
        table.integer("quantity").notNullable().defaultTo(0);
        table.timestamp("created_at").defaultTo(db.fn.now());
      });
    }
  });

  // Seed default categories + products if empty
  const categoryCount = await db("categories").count({ count: "id" }).first();
  if (Number(categoryCount.count) === 0) {
    await db("categories").insert([
      { name: "Oziq-ovqat" },
      { name: "Kiyimlar" },
      { name: "Ho‘jalik buyumlari" },
    ]);
  }

  const categories = await db("categories").select();
  const getCategoryId = (name) => categories.find((c) => c.name === name)?.id;

  const productCount = await db("products").count({ count: "id" }).first();
  if (Number(productCount.count) === 0) {
    await db("products").insert([
      {
        name: "Olma",
        price: 2.5,
        category_id: getCategoryId("Oziq-ovqat"),
        description: "Yangi va shirin olma",
        quantity: 50,
        image_url: "/images/olma.jpeg",
      },
      {
        name: "Sport futbolkasi",
        price: 15.0,
        category_id: getCategoryId("Kiyimlar"),
        description: "Kundalik kiyish uchun qulay",
        quantity: 20,
        image_url: "/images/sport-futbolkasi.jpeg",
      },
      {
        name: "Tozalovchi vosita",
        price: 7.99,
        category_id: getCategoryId("Ho‘jalik buyumlari"),
        description: "Uy tozalash uchun mo‘ljallangan",
        quantity: 30,
        image_url: "/images/tozalovchi-vosita.jpeg",
      },
    ]);
  } else {
    // Fix existing products that were inserted without image_url or with invalid category_id
    const fixes = [
      {
        name: "Olma",
        image_url: "/images/olma.jpeg",
        category: "Oziq-ovqat",
      },
      {
        name: "Sport futbolkasi",
        image_url: "/images/sport-futbolkasi.jpeg",
        category: "Kiyimlar",
      },
      {
        name: "Tozalovchi vosita",
        image_url: "/images/tozalovchi-vosita.jpeg",
        category: "Ho‘jalik buyumlari",
      },
    ];

    for (const fix of fixes) {
      const catId = getCategoryId(fix.category);
      await db("products")
        .where({ name: fix.name })
        .update({ image_url: fix.image_url, category_id: catId });
    }
  }

  // Orders
  await db.schema.hasTable("orders").then(async (exists) => {
    if (!exists) {
      await db.schema.createTable("orders", (table) => {
        table.increments("id").primary();
        table.integer("user_id").unsigned().references("id").inTable("users").onDelete("SET NULL");
        table.timestamp("created_at").defaultTo(db.fn.now());
        table.decimal("total_price", 12, 2).notNullable().defaultTo(0);
        table.string("status").notNullable().defaultTo("pending");
      });
    }
  });

  // Order items
  await db.schema.hasTable("order_items").then(async (exists) => {
    if (!exists) {
      await db.schema.createTable("order_items", (table) => {
        table.increments("id").primary();
        table.integer("order_id").unsigned().references("id").inTable("orders").onDelete("CASCADE");
        table.integer("product_id").unsigned().references("id").inTable("products").onDelete("SET NULL");
        table.integer("quantity").notNullable().defaultTo(1);
        table.decimal("price", 12, 2).notNullable().defaultTo(0);
      });
    }
  });

  // Reviews table
  await db.schema.hasTable("reviews").then(async (exists) => {
    if (!exists) {
      await db.schema.createTable("reviews", (table) => {
        table.increments("id").primary();
        table.integer("product_id").unsigned().references("id").inTable("products").onDelete("CASCADE");
        table.integer("user_id").unsigned().references("id").inTable("users").onDelete("SET NULL");
        table.integer("rating").notNullable();
        table.text("comment");
        table.timestamp("created_at").defaultTo(db.fn.now());
      });
    }
  });

  // Ensure there is an admin user
  const adminEmail = process.env.ADMIN_EMAIL || "admin@example.com";
  const adminPassword = process.env.ADMIN_PASSWORD || "admin123";

  const existing = await db("users").where({ email: adminEmail }).first();
  if (!existing) {
    const bcrypt = await import("bcrypt");
    const hashed = await bcrypt.hash(adminPassword, 10);
    await db("users").insert({
      name: "Admin",
      email: adminEmail,
      password: hashed,
      is_admin: true,
    });
    console.log(`Created admin user: ${adminEmail}`);
  }
}
