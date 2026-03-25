import mongoose from "mongoose";
import Order, { ORDER_STATUSES, DELIVERY_STATUS_FLOW } from "../model/orderschema.js";
import Product from "../model/productschema.js";

function toPublicOrder(doc) {
  const o = doc.toObject ? doc.toObject() : doc;
  return {
    id: o._id?.toString(),
    userId: o.userId?.toString(),
    items: o.items,
    totalAmount: o.totalAmount,
    deliveryDate: o.deliveryDate,
    deliveryAddress: o.deliveryAddress,
    paymentMethod: o.paymentMethod,
    status: o.status,
    recurring: o.recurring,
    createdAt: o.createdAt,
    updatedAt: o.updatedAt,
  };
}

export const createOrder = async (req, res) => {
  const {
    items,
    deliveryDate,
    deliveryAddress,
    paymentMethod = "cod",
    recurring,
  } = req.body;

  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: "items required" });
  }
  if (!deliveryAddress || !String(deliveryAddress).trim()) {
    return res.status(400).json({ error: "deliveryAddress required" });
  }
  const delDate = deliveryDate ? new Date(deliveryDate) : null;
  if (!delDate || Number.isNaN(delDate.getTime())) {
    return res.status(400).json({ error: "valid deliveryDate required" });
  }

  let total = 0;
  const normalized = [];

  for (const line of items) {
    const pid = line.productId;
    const qty = Number(line.qty);
    const price = Number(line.price);
    if (!mongoose.isValidObjectId(pid) || Number.isNaN(qty) || qty < 1) {
      return res.status(400).json({ error: "Invalid line item" });
    }
    const product = await Product.findById(pid);
    if (!product) {
      return res.status(400).json({ error: `Product not found: ${pid}` });
    }
    if (product.quantity < qty) {
      return res.status(400).json({
        error: `Insufficient stock for ${product.name}. Available: ${product.quantity}`,
      });
    }
    const lineTotal = (Number.isNaN(price) ? product.price : price) * qty;
    total += lineTotal;
    normalized.push({
      productId: pid,
      name: line.name || product.name,
      qty,
      price: Number.isNaN(price) ? product.price : price,
      imageUrl: line.imageUrl || "",
    });
  }

  const decremented = [];
  try {
    for (const line of normalized) {
      const updated = await Product.findOneAndUpdate(
        { _id: line.productId, quantity: { $gte: line.qty } },
        { $inc: { quantity: -line.qty } },
        { new: true }
      );
      if (!updated) {
        for (const d of decremented) {
          await Product.findByIdAndUpdate(d.productId, { $inc: { quantity: d.qty } });
        }
        return res.status(400).json({ error: "Stock update failed (concurrent change?)" });
      }
      decremented.push({ productId: line.productId, qty: line.qty });
    }

    let recurringDoc = { enabled: false };
    if (recurring && recurring.enabled) {
      const intervalDays = Number(recurring.intervalDays) || 7;
      const endDate = recurring.endDate ? new Date(recurring.endDate) : null;
      if (!endDate || Number.isNaN(endDate.getTime()) || endDate < delDate) {
        for (const d of decremented) {
          await Product.findByIdAndUpdate(d.productId, { $inc: { quantity: d.qty } });
        }
        return res.status(400).json({ error: "Valid recurring endDate after delivery required" });
      }
      recurringDoc = {
        enabled: true,
        intervalDays: Math.min(Math.max(intervalDays, 1), 90),
        endDate,
      };
    }

    const order = await Order.create({
      userId: req.user.id,
      items: normalized,
      totalAmount: total,
      deliveryDate: delDate,
      deliveryAddress: String(deliveryAddress).trim(),
      paymentMethod,
      status: "booked",
      recurring: recurringDoc,
    });

    return res.status(201).json({
      message: "Order placed",
      data: toPublicOrder(order),
    });
  } catch (e) {
    for (const d of decremented) {
      try {
        await Product.findByIdAndUpdate(d.productId, { $inc: { quantity: d.qty } });
      } catch {
        /* best-effort */
      }
    }
    return res.status(500).json({ error: e.message });
  }
};

export const listMyOrders = async (req, res) => {
  try {
    const list = await Order.find({ userId: req.user.id }).sort({ createdAt: -1 });
    return res.json({ data: list.map(toPublicOrder) });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
};

export const getOrder = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ error: "Not found" });
    }
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ error: "Not found" });
    const isOwner = order.userId.toString() === req.user.id;
    const isAdmin = req.user.role === "admin";
    if (!isOwner && !isAdmin) {
      return res.status(403).json({ error: "Forbidden" });
    }
    return res.json({ data: toPublicOrder(order) });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
};

export const listAllOrdersAdmin = async (req, res) => {
  try {
    const list = await Order.find().sort({ createdAt: -1 }).limit(200);
    return res.json({ data: list.map(toPublicOrder) });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
};

export const cancelMyOrder = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ error: "Not found" });
    }
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ error: "Not found" });
    if (order.userId.toString() !== req.user.id) {
      return res.status(403).json({ error: "Forbidden" });
    }
    if (order.status === "delivered" || order.status === "cancelled") {
      return res.status(400).json({ error: "Order cannot be cancelled" });
    }
    if (order.status === "out_for_delivery") {
      return res.status(400).json({ error: "Order is out for delivery; contact support to cancel." });
    }

    for (const item of order.items) {
      await Product.findByIdAndUpdate(item.productId, { $inc: { quantity: item.qty } });
    }
    order.status = "cancelled";
    await order.save();
    return res.json({ message: "Order cancelled", data: toPublicOrder(order) });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
};

export const updateOrderStatus = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ error: "Not found" });
    }
    const { status, action } = req.body;
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ error: "Not found" });
    if (order.status === "cancelled") {
      return res.status(400).json({ error: "Cannot update a cancelled order" });
    }

    let next = status;
    if (action === "advance") {
      const idx = DELIVERY_STATUS_FLOW.indexOf(order.status);
      if (idx < 0 || idx >= DELIVERY_STATUS_FLOW.length - 1) {
        return res.status(400).json({ error: "Cannot advance status" });
      }
      next = DELIVERY_STATUS_FLOW[idx + 1];
    }

    if (!next || !ORDER_STATUSES.includes(next)) {
      return res.status(400).json({ error: "Invalid status" });
    }

    order.status = next;
    await order.save();
    return res.json({ message: "Updated", data: toPublicOrder(order) });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
};
