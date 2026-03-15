import express from "express";
import { db } from "../db.js";
import { authenticateToken, requireAdmin } from "../middleware/auth.js";

const router = express.Router();

router.use(authenticateToken);
router.use(requireAdmin);

router.get("/users", async (req, res) => {
  const users = await db("users").select("id", "name", "email", "is_admin", "created_at");
  res.json(users);
});

router.get("/stats", async (req, res) => {
  try {
    const stats = {};

    // Total
    const totals = await db("orders").select(
      db.raw("SUM(total_price) as total_revenue"),
      db.raw("COUNT(*) as total_orders")
    ).first();
    stats.totalRevenue = parseFloat(totals.total_revenue || 0);
    stats.totalOrders = parseInt(totals.total_orders || 0);

    // Daily revenue last 7 days
    stats.dailyRevenue = await db("orders")
      .select(
        db.raw("DATE(created_at) as date"),
        db.raw("SUM(total_price) as revenue")
      )
      .whereRaw("DATE(created_at) >= DATE('now', '-7 days')")
      .groupBy("date")
      .orderBy("date")
      .orderBy("revenue", "desc");

    // Top 5 products
    stats.topProducts = await db("order_items")
      .leftJoin("products", "order_items.product_id", "products.id")
      .groupBy("products.id", "products.name")
      .select(
        "products.id",
        "products.name",
        db.raw("SUM(order_items.quantity * order_items.price) as revenue")
      )
      .orderBy("revenue", "desc")
      .limit(5);

    res.json(stats);
  } catch (err) {
    res.status(500).json({ message: "Stats error", error: err.message });
  }
});

export default router;

