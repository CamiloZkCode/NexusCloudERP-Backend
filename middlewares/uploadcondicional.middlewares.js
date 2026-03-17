const { upload, handleUploadErrors } = require("../config/cloudinary.config");

const conditionalUploadSingle = (fieldName = "archivo") => {
  return (req, res, next) => {
    // Si no hay archivo, continuar sin error
    if (!req.headers['content-type']?.includes('multipart/form-data')) {
      return next();
    }

    upload.single(fieldName)(req, res, (err) => {
      if (err) {
        return handleUploadErrors(err, req, res, next);
      }
      next();
    });
  };
};


const conditionalUploadMultiple = (fieldName = "archivos", maxCount = 20) => {
  return (req, res, next) => {
    if (!req.headers['content-type']?.includes('multipart/form-data')) {
      return next();
    }

    upload.array(fieldName, maxCount)(req, res, (err) => {
      if (err) {
        return handleUploadErrors(err, req, res, next);
      }
      next();
    });
  };
};


const conditionalUploadFields = (fields) => {
  return (req, res, next) => {
    if (!req.headers['content-type']?.includes('multipart/form-data')) {
      return next();
    }

    upload.fields(fields)(req, res, (err) => {
      if (err) {
        return handleUploadErrors(err, req, res, next);
      }
      next();
    });
  };
};

module.exports = {
  conditionalUploadSingle,
  conditionalUploadMultiple,
  conditionalUploadFields
};