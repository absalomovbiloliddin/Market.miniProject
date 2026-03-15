import express from "express";
import { body, validationResult } from "express-validator";
import { db } from "../db.js";
import { authenticateToken, requireAdmin } from "../middleware/auth.js";

const router = express.Router();

router.post(
  "/",
  authenticateToken,
  body("items").isArray({ min: 1 }).withMessage("Items array is required"),
  body("items.*.product_id").isInt({ gt: 0 }).withMessage("product_id must be a positive integer"),
  body("items.*.quantity").isInt({ gt: 0 }).withMessage("quantity must be a positive integer"),
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const userId = req.user.id;
    const items = req.body.items;

    // load products and validate stock
    const productIds = items.map((i) => i.product_id);
    const products = await db("products").whereIn("id", productIds);

    const productMap = new Map(products.map((p) => [p.id, p]));

    let totalPrice = 0;
    for (const item of items) {
      const product = productMap.get(item.product_id);
      if (!product) {
        return res.status(400).json({ message: `Product ${item.product_id} not found` });
      }
      if (product.quantity < item.quantity) {
        return res
          .status(400)
          .json({ message: `Not enough stock for product ${product.name}` });
      }
      totalPrice += parseFloat(product.price) * item.quantity;
    }

    // create order
    const [orderId] = await db("orders").insert({
      user_id: userId,
      total_price: totalPrice,
      status: "pending",
    });

    const orderItems = items.map((item) => {
      const product = productMap.get(item.product_id);
      return {
        order_id: orderId,
        product_id: item.product_id,
        quantity: item.quantity,
        price: product.price,
      };
    });

    await db("order_items").insert(orderItems);

    // decrement stock
    await Promise.all(
      items.map((item) =>
        db("products")
          .where({ id: item.product_id })
          .decrement("quantity", item.quantity)
      )
    );

    const order = await db("orders").where({ id: orderId }).first();
    res.status(201).json(order);
  }
);

router.get("/", authenticateToken, async (req, res) => {
  const query = db("orders")
    .select("orders.*", "users.name as user_name", "users.email as user_email")
    .leftJoin("users", "orders.user_id", "users.id")
    .orderBy("orders.created_at", "desc");

  if (!req.user.is_admin) {
    query.where("orders.user_id", req.user.id);
  }

  const orders = await query;
  res.json(orders);
});

router.get("/:id", authenticateToken, async (req, res) => {
  const order = await db("orders").where({ id: req.params.id }).first();
  if (!order) return res.status(404).json({ message: "Order not found" });

  if (!req.user.is_admin && order.user_id !== req.user.id) {
    return res.status(403).json({ message: "Not allowed" });
  }

  const items = await db("order_items")
    .where({ order_id: order.id })
    .leftJoin("products", "order_items.product_id", "products.id")
    .select(
      "order_items.*",
      "products.name as product_name",
      "products.description as product_description",
      "products.image_url as product_image"
    );

  res.json({ order, items });
});

router.put(
  "/:id/status",
  authenticateToken,
  requireAdmin,
  body("status").isString().notEmpty().withMessage("status is required"),
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const order = await db("orders").where({ id: req.params.id }).first();
    if (!order) return res.status(404).json({ message: "Order not found" });

    await db("orders").where({ id: req.params.id }).update({ status: req.body.status });
    const updated = await db("orders").where({ id: req.params.id }).first();
    res.json(updated);
  }
);

export default router;
