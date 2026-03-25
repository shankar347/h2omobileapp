import mongoose from "mongoose";

export const DELIVERY_STATUS_FLOW = [
  "booked",
  "confirmed",
  "preparing",
  "out_for_delivery",
  "delivered",
];

export const ORDER_STATUSES = [...DELIVERY_STATUS_FLOW, "cancelled"];

const OrderItemSchema = new mongoose.Schema(
  {
    productId: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true },
    name: { type: String, required: true },
    qty: { type: Number, required: true, min: 1 },
    price: { type: Number, required: true, min: 0 },
    imageUrl: { type: String, default: "" },
  },
  { _id: false }
);

const RecurringSchema = new mongoose.Schema(
  {
    enabled: { type: Boolean, default: false },
    intervalDays: { type: Number, min: 1, default: 7 },
    endDate: { type: Date },
  },
  { _id: false }
);

const OrderSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    items: { type: [OrderItemSchema], required: true },
    totalAmount: { type: Number, required: true, min: 0 },
    deliveryDate: { type: Date, required: true },
    deliveryAddress: { type: String, required: true },
    paymentMethod: { type: String, default: "cod" },
    status: {
      type: String,
      enum: ORDER_STATUSES,
      default: "booked",
    },
    recurring: { type: RecurringSchema, default: () => ({}) },
  },
  { timestamps: true }
);

export default mongoose.model("Order", OrderSchema);
