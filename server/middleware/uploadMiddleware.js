import multer from "multer";

const storage = multer.memoryStorage();

const upload = multer({
  storage,
  limits: {
    fileSize: 1024 * 1024,
    files: 1,
    fields: 10,
  },
  fileFilter: (req, file, cb) => {
    const allowedExtensions = /\.(js|jsx|ts|tsx|py|java|cpp|c|go|rs|php|txt)$/i;

    if (!allowedExtensions.test(file.originalname)) {
      return cb(Object.assign(new Error("Unsupported file type"), { status: 400 }));
    }

    cb(null, true);
  },
});

export default upload;
