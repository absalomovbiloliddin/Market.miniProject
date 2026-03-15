import express from "express";
import { body, validationResult } from "express-validator";
import { db } from "../db.js";
import { authenticateToken, requireAdmin } from "../middleware/auth.js";

const router = express.Router();

router.get("/", async (req, res) => {
  const categories = await db("categories").select();
  res.json(categories);
});

router.post(
  "/",
  authenticateToken,
  requireAdmin,
  body("name").trim().notEmpty().withMessage("Name is required"),
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const { name } = req.body;
    const existing = await db("categories").where({ name }).first();
    if (existing) return res.status(409).json({ message: "Category already exists" });

    const [id] = await db("categories").insert({ name });
    const category = await db("categories").where({ id }).first();
    res.status(201).json(category);
  }
);

router.delete("/:id", authenticateToken, requireAdmin, async (req, res) => {
  const deleted = await db("categories").where({ id: req.params.id }).del();
  if (!deleted) return res.status(404).json({ message: "Category not found" });
  res.json({ message: "Deleted" });
});

export default router;
