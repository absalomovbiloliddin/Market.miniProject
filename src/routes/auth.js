import express from "express";
import { body, validationResult } from "express-validator";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { db } from "../db.js";

const router = express.Router();

const jwtSecret = process.env.JWT_SECRET || "change_this_secret";
const jwtExpiresIn = process.env.JWT_EXPIRES_IN || "30m";

function generateToken(user) {
  return jwt.sign({ id: user.id, email: user.email, is_admin: user.is_admin }, jwtSecret, {
    expiresIn: jwtExpiresIn,
  });
}

router.post(
  "/register",
  body("name").trim().notEmpty().withMessage("Name is required"),
  body("email").isEmail().withMessage("Valid email is required"),
  body("password").isLength({ min: 6 }).withMessage("Password must be at least 6 characters"),
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { name, email, password } = req.body;

      const existing = await db("users").where({ email }).first();
      if (existing) {
        return res.status(409).json({ message: "Email already registered" });
      }

      const hashed = await bcrypt.hash(password, 10);
      const [id] = await db("users").insert({ name, email, password: hashed });
      const user = await db("users").where({ id }).first();

      const token = generateToken(user);
      res.json({ user: { id: user.id, name: user.name, email: user.email, is_admin: user.is_admin }, token });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Server xatosi", error: err.message });
    }
  }
);

router.post(
  "/login",
  body("email").isEmail().withMessage("Valid email is required"),
  body("password").notEmpty().withMessage("Password is required"),
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { email, password } = req.body;
      const user = await db("users").where({ email }).first();
      if (!user) {
        return res.status(401).json({ message: "Invalid credentials" });
      }

      const isMatch = await bcrypt.compare(password, user.password);
      if (!isMatch) {
        return res.status(401).json({ message: "Invalid credentials" });
      }

      const token = generateToken(user);
      res.json({ user: { id: user.id, name: user.name, email: user.email, is_admin: user.is_admin }, token });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Server xatosi", error: err.message });
    }
  }
);

export default router;
