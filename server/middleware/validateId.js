import mongoose from "mongoose";

const validateId = (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ success: false, message: "Report not found" });
  }

  next();
};

export default validateId;
