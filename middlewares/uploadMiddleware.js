// uploadMiddleware.js
import multer from "multer";
import path from "path";
import fs from "fs";

// Create a dynamic directory if it doesn't exist
const createUploadPath = (folderName) => {
  const uploadPath = path.join("uploads", folderName);
  if (!fs.existsSync(uploadPath)) {
    fs.mkdirSync(uploadPath, { recursive: true });
  }
  return uploadPath;
};

// Multer Storage Configuration
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const folder = req.query.folder || "others"; // ✅
    const uploadPath = createUploadPath(folder);
    cb(null, uploadPath);
  },
  filename: (req, file, cb) => {
    const uniqueName = `${file.fieldname}-${Date.now()}${path.extname(
      file.originalname
    )}`;
    cb(null, uniqueName);
  },
});

// File Type Validation
const fileFilter = (req, file, cb) => {
  const filetypes = /jpeg|jpg|png|mp4|mov|avi|webm|mkv/;
  const extname = filetypes.test(path.extname(file.originalname).toLowerCase());
  const mimetype = filetypes.test(file.mimetype);

  if (extname && mimetype) {
    return cb(null, true);
  } else {
    cb(new Error("Invalid file type. Only image/video files are allowed."));
  }
};

// Multer Upload Config
const upload = multer({
  storage,
  limits: {
    fileSize: 200 * 1024 * 1024, // 200MB max
  },
  fileFilter,
});

// ✅ Export upload instance and helpers
export default upload;
export const uploadSingle = (fieldName) => upload.single(fieldName);
export const uploadMultiple = (fieldName, maxCount = 5) =>
  upload.array(fieldName, maxCount);
export const uploadFields = (fields) => upload.fields(fields);
