import express from "express";
import { body, validationResult } from "express-validator";
import { db } from "../db.js";
import { authenticateToken, requireAdmin } from "../middleware/auth.js";

const router = express.Router();

router.get("/", async (req, res) => {
  try {
    let query = db("products")
      .leftJoin("categories", "products.category_id", "categories.id")
      .select(
        "products.*",
        "categories.name as category_name",
        "categories.id as category_id"
      );

    const { q, category_id, min_price, max_price, in_stock, page = 1, limit = 20 } = req.query;

    const offset = (page - 1) * limit;

    if (q) {
      query = query.where("products.name", "like", `%${q}%`);
    }
    if (category_id) {
      query = query.where("categories.id", category_id);
    }
    if (min_price) {
      query = query.where("products.price", ">=", min_price);
    }
    if (max_price) {
      query = query.where("products.price", "<=", max_price);
    }
    if (in_stock === "true") {
      query = query.where("products.quantity", ">", 0);
    }

    const [products, total] = await Promise.all([
      query.offset(offset).limit(limit),
      db("products").count({ count: "*" }).first()
    ]);

    res.json({
      products,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: parseInt(total.count),
        pages: Math.ceil(parseInt(total.count) / parseInt(limit))
      }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server xatosi", error: err.message });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const product = await db("products")
      .where({ "products.id": req.params.id })
      .leftJoin("categories", "products.category_id", "categories.id")
      .select("products.*", "categories.name as category_name")
      .first();

    if (!product) return res.status(404).json({ message: "Product not found" });
    res.json(product);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server xatosi", error: err.message });
  }
});

router.post(
  "/",
  authenticateToken,
  requireAdmin,
  body("name").trim().notEmpty().withMessage("Name required"),
  body("price").isFloat({ gt: 0 }).withMessage("Price must be greater than 0"),
  body("quantity").isInt({ min: 0 }).withMessage("Quantity must be >= 0"),
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

      const { name, price, category_id, description, image_url, quantity } = req.body;
      const [id] = await db("products").insert({
        name,
        price,
        category_id: category_id || null,
        description: description || null,
        image_url: image_url || null,
        quantity,
      });

      const product = await db("products").where({ id }).first();
      res.status(201).json(product);
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Server xatosi", error: err.message });
    }
  }
);

router.put(
  "/:id",
  authenticateToken,
  requireAdmin,
  body("price").optional().isFloat({ gt: 0 }).withMessage("Price must be greater than 0"),
  body("quantity").optional().isInt({ min: 0 }).withMessage("Quantity must be >= 0"),
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

      const exists = await db("products").where({ id: req.params.id }).first();
      if (!exists) return res.status(404).json({ message: "Product not found" });

      await db("products").where({ id: req.params.id }).update(req.body);
      const updated = await db("products").where({ id: req.params.id }).first();
      res.json(updated);
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Server xatosi", error: err.message });
    }
  }
);

router.delete("/:id", authenticateToken, requireAdmin, async (req, res) => {
  try {
    const deleted = await db("products").where({ id: req.params.id }).del();
    if (!deleted) return res.status(404).json({ message: "Product not found" });
    res.json({ message: "Deleted" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server xatosi", error: err.message });
  }
});

export default router;
