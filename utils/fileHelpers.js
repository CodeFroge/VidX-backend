import fs from 'fs';
import path from 'path';

export const deleteFileFromDisk = (filePath) => {
  const fullPath = path.join(path.resolve(), filePath);
  if (fs.existsSync(fullPath)) {
    fs.unlinkSync(fullPath);
  }
};
