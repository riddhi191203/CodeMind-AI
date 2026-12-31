import mongoose from "mongoose";

// Delivery ids already handled, so a repeated or replayed one does nothing.
const deliverySchema = new mongoose.Schema({
  deliveryId: { type: String, required: true, unique: true },
  receivedAt: { type: Date, default: Date.now, expires: 3 * 24 * 60 * 60 },
});

export default mongoose.model("WebhookDelivery", deliverySchema);
