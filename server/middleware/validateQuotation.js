import { body, validationResult } from "express-validator";
import { unlink } from "node:fs/promises";

const clothingMaterialsByType = {
  "T-Shirt": ["Microfiber", "Cotton"],
  "Polo Shirt": ["Microfiber", "Polo Honeycomb"],
  Hoodie: ["Baby Terry", "Fleece"],
  Sweatshirt: ["Baby Terry", "Fleece"],
  Jacket: ["Tricot", "Lycra"],
  Jersey: ["Eyelet", "Interlock", "Lycra", "RJ", "Diamond", "MF Ultra"],
  Apron: ["Polyester Cotton"],
};
const clothingGsmRanges = {
  "T-Shirt": { min: 155, max: 280 },
  Jersey: { min: 155, max: 280 },
  "Polo Shirt": { min: 155, max: 280 },
  Hoodie: { min: 180, max: 320 },
  Jacket: { min: 180, max: 320 },
  Sweatshirt: { min: 180, max: 320 },
};
const standardClothingAddOnTypes = ["Collar"];
const clothingAddOnTypesByType = {
  "T-Shirt": standardClothingAddOnTypes,
  "Polo Shirt": standardClothingAddOnTypes,
  Jersey: standardClothingAddOnTypes,
  Sweatshirt: standardClothingAddOnTypes,
  Hoodie: standardClothingAddOnTypes,
  Jacket: standardClothingAddOnTypes,
  Apron: [],
};
const clothingExtraSizes = ["3XL", "4XL", "5XL", "6XL", "7XL", "8XL", "9XL", "10XL"];
const clothingSizes = ["XS", "S", "M", "L", "XL", "2XL", ...clothingExtraSizes];
const kidsSizeOptions = [
  "20 (1-2y)",
  "22 (3-4y)",
  "24 (5-6y)",
  "26 (7-8y)",
  "28 (9-10y)",
  "30 (11-12y)",
  "32 (13-14y)",
  "34 (15-16y)",
];

const serviceFields = {
  Clothing: {
    clothingType: ["T-Shirt", "Polo Shirt", "Hoodie", "Sweatshirt", "Jacket", "Jersey", "Apron"],
    cut: ["Standard / Short Sleeve (RM0)", "Long Sleeve (+RM2/pc)", "Muslimah (+RM5/pc)"],
    printingMethod: ["Sublimation", "DTF Heat Press"],
    material: null,
    gsm: null,
    quantity: "number",
  },
  Banner: {
    product: ["Banner", "Bunting", "Backdrop", "Roll-Up Banner"],
    bannerSize: null,
    finishing: ["Eyelets / Hole", "Rope", "Pipe"],
    quantity: "number",
  },
  Sticker: {
    stickerType: ["Transparent", "Waterproof", "Label Sticker", "PVC Outdoor"],
    quantity: "number",
  },
  Booklet: {
    sizing: null,
    numberOfPages: "number",
    coverMaterial: ["Hard Cover", "Soft Cover"],
    contentMaterial: ["Simili", "Art Paper"],
    bindingOption: ["Wire-O-Ring", "Perfect Binding", "Saddle Stitch"],
    quantity: "number",
  },
  "Flyers / Brochures": {
    size: ["A4", "A5", "DL"],
    foldType: ["None", "Bi-Fold", "Tri-Fold", "Z-Fold"],
    paper: ["128 gsm", "157 gsm", "210 gsm"],
    quantity: "number",
  },
  "Gifts & Corporate Items": {
    product: ["Mug", "Keychain", "Lanyard", "Notebook", "Pen", "Tumbler", "USB Drive", "Calendar", "Non-Woven Bag"],
    printingMethod: ["UV Print", "Laser Engraving", "Sublimation", "Silkscreen"],
    quantity: "number",
    packaging: ["Yes", "No"],
  },
  "Name Card": {
    size: ["Standard", "Custom"],
    paper: ["260 gsm", "310 gsm", "Art Card", "Linen", "Kraft"],
    printing: ["Single Sided", "Double Sided"],
    corners: ["Square", "Rounded"],
    quantity: "number",
    lamination: ["Matte", "Gloss", "None"],
  },
};

const customerValidators = [
  body("deliveryMethod")
    .exists({ values: "undefined" })
    .withMessage("Delivery method is required")
    .bail()
    .isString()
    .withMessage("Delivery method must be text")
    .bail()
    .isIn(["Pickup", "Bus", "Courier"])
    .withMessage("Select a valid delivery method"),
  body("deliveryAddress")
    .if(body("deliveryMethod").equals("Courier"))
    .exists({ values: "undefined" })
    .withMessage("Delivery address is required")
    .bail()
    .isString()
    .withMessage("Delivery address must be text")
    .bail()
    .trim()
    .notEmpty()
    .withMessage("Delivery address is required"),
  body("busTerminal")
    .if(body("deliveryMethod").equals("Bus"))
    .exists({ values: "undefined" })
    .withMessage("Bus terminal is required")
    .bail()
    .isString()
    .withMessage("Bus terminal must be text")
    .bail()
    .trim()
    .notEmpty()
    .withMessage("Bus terminal is required"),
  body("name")
    .exists({ values: "undefined" })
    .withMessage("Name is required")
    .bail()
    .isString()
    .withMessage("Name must be text")
    .bail()
    .trim()
    .notEmpty()
    .withMessage("Name is required")
    .bail()
    .matches(/^[\p{L} ]+$/u)
    .withMessage("Name may contain letters and spaces only"),
  body("phoneNumber")
    .exists({ values: "undefined" })
    .withMessage("Phone number is required")
    .bail()
    .isString()
    .withMessage("Phone number must be text")
    .bail()
    .matches(/^\d{10,12}$/)
    .withMessage("Phone number must contain 10 to 12 digits"),
  body("company")
    .optional({ values: "undefined" })
    .isString()
    .withMessage("Company must be text")
    .bail()
    .trim()
    .customSanitizer((value) => value || null),
  body("remark")
    .optional({ values: "undefined" })
    .isString()
    .withMessage("Remark must be text")
    .bail()
    .trim()
    .customSanitizer((value) => value || null),
];

async function removeUploadedFiles(files) {
  for (const file of files) {
    try {
      await unlink(file.path);
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  }
}

export async function validateQuotation(req, res, next) {
  const files = req.files || [];
  let cart;
  const errors = [];

  await Promise.all(customerValidators.map((validator) => validator.run(req)));
  errors.push(
    ...validationResult(req).array().map(({ path, msg }) => ({
      field: path,
      message: msg,
    })),
  );

  try {
    cart = JSON.parse(req.body.cart);
  } catch {
    errors.push({ field: "cart", message: "Must be a valid JSON array" });
  }

  if (!Array.isArray(cart) || cart.length === 0) {
    errors.push({ field: "cart", message: "Add at least one item" });
  } else {
    cart.forEach((item, index) => {
      const serviceType = item?.service_type;
      if (typeof serviceType !== "string" || !Object.hasOwn(serviceFields, serviceType)) {
        errors.push({ field: `cart[${index}].service_type`, message: "Select a valid service type" });
        return;
      }
      const schema = serviceFields[serviceType];

      const details = item.item_details;
      if (!details || typeof details !== "object" || Array.isArray(details)) {
        errors.push({ field: `cart[${index}].item_details`, message: "Must be an object" });
        return;
      }

      for (const [field, rule] of Object.entries(schema)) {
        const value = details[field];
        const fieldName = `cart[${index}].item_details.${field}`;
        if (
          serviceType === "Clothing" &&
          ((details.clothingType === "Apron" && (field === "gsm" || field === "cut")) ||
            (details.clothingType !== "Apron" && field === "quantity"))
        ) {
          continue;
        }
        if (rule === "number") {
          if (!Number.isInteger(Number(value)) || Number(value) < 1) {
            errors.push({ field: fieldName, message: "Must be a whole number greater than 0" });
          }
        } else if (Array.isArray(rule)) {
          if (!rule.includes(value)) {
            errors.push({ field: fieldName, message: "Select a valid option" });
          }
        } else if (
          serviceType === "Clothing" &&
          field === "gsm" &&
          clothingGsmRanges[details.clothingType]
        ) {
          const range = clothingGsmRanges[details.clothingType];
          const gsm = Number(value);
          if (
            value === undefined ||
            value === null ||
            String(value).trim() === "" ||
            !Number.isFinite(gsm) ||
            gsm < range.min ||
            gsm > range.max
          ) {
            errors.push({
              field: fieldName,
              message: `GSM must be a number between ${range.min} and ${range.max}`,
            });
          }
        } else if (typeof value !== "string" || value.trim() === "") {
          errors.push({ field: fieldName, message: "This field is required" });
        }
      }

      if (serviceType === "Clothing") {
        const allowedMaterials = clothingMaterialsByType[details.clothingType];
        let effectiveQuantity = Number(details.quantity);
        if (!allowedMaterials?.includes(details.material)) {
          errors.push({
            field: `cart[${index}].item_details.material`,
            message: "Select a valid material for this clothing type",
          });
        }

        for (const field of ["kidsSize", "collar", "extraSize", "muslimah", "longSleeve"]) {
          if (Object.hasOwn(details, field)) {
            errors.push({
              field: `cart[${index}].item_details.${field}`,
              message: "Use includeKids, hasCollar, or cut instead",
            });
          }
        }

        if (details.clothingType !== "Apron") {
          if (typeof details.includeKids !== "boolean") {
            errors.push({
              field: `cart[${index}].item_details.includeKids`,
              message: "Must be a boolean",
            });
          }
          if (typeof details.hasCollar !== "boolean") {
            errors.push({
              field: `cart[${index}].item_details.hasCollar`,
              message: "Must be a boolean",
            });
          }
          if (
            !details.sizeQuantities ||
            typeof details.sizeQuantities !== "object" ||
            Array.isArray(details.sizeQuantities)
          ) {
            errors.push({
              field: `cart[${index}].item_details.sizeQuantities`,
              message: "Must be an object containing size quantities",
            });
          } else {
            effectiveQuantity = 0;
            for (const size of clothingSizes) {
              const value = details.sizeQuantities[size];
              if (value !== undefined && value !== null && value !== "") {
                const quantity = Number(value);
                if (!Number.isInteger(quantity) || quantity < 0) {
                  errors.push({
                    field: `cart[${index}].item_details.sizeQuantities.${size}`,
                    message: "Must be a whole number of 0 or more",
                  });
                } else {
                  effectiveQuantity += quantity;
                }
              }
            }
            if (details.includeKids === true) {
              if (
                !details.kidsSizeQuantities ||
                typeof details.kidsSizeQuantities !== "object" ||
                Array.isArray(details.kidsSizeQuantities)
              ) {
                errors.push({
                  field: `cart[${index}].item_details.kidsSizeQuantities`,
                  message: "Must be an object containing Kids size quantities",
                });
              } else {
                for (const size of kidsSizeOptions) {
                  const value = details.kidsSizeQuantities[size];
                  if (value !== undefined && value !== null && value !== "") {
                    const quantity = Number(value);
                    if (!Number.isInteger(quantity) || quantity < 0) {
                      errors.push({
                        field: `cart[${index}].item_details.kidsSizeQuantities.${size}`,
                        message: "Must be a whole number of 0 or more",
                      });
                    } else {
                      effectiveQuantity += quantity;
                    }
                  }
                }
              }
            } else if (details.includeKids === false && details.kidsSizeQuantities) {
              for (const value of Object.values(details.kidsSizeQuantities)) {
                if (value !== undefined && value !== null && value !== "" && Number(value) > 0) {
                  errors.push({
                    field: `cart[${index}].item_details.kidsSizeQuantities`,
                    message: "Kids quantities are not allowed when includeKids is false",
                  });
                  break;
                }
              }
            }
            if (effectiveQuantity < 1) {
              errors.push({
                field: `cart[${index}].item_details.sizeQuantities`,
                message: "Enter at least one size quantity",
              });
            }
          }
        }

        if (details.clothingType === "Apron") {
          if (Object.hasOwn(details, "kidsSizeQuantities")) {
            errors.push({
              field: `cart[${index}].item_details.kidsSizeQuantities`,
              message: "Kids size quantities are not available for Apron",
            });
          }
          if (Object.hasOwn(details, "includeKids") || Object.hasOwn(details, "hasCollar") || Object.hasOwn(details, "addOns")) {
            errors.push({
              field: `cart[${index}].item_details`,
              message: "Kids sizes and Collar are not available for Apron",
            });
          }
        } else if (Object.hasOwn(details, "addOns")) {
          errors.push({
            field: `cart[${index}].item_details.addOns`,
            message: "Use includeKids and hasCollar instead of addOns",
          });
        }
      }
    });

    if (files.length !== cart.length) {
      errors.push({ field: "artwork", message: "Upload one artwork file for each item" });
    }
  }

  if (errors.length > 0) {
    try {
      await removeUploadedFiles(files);
    } catch (error) {
      return next(error);
    }
    return res.status(400).json({ message: "Validation failed", errors });
  }

  req.cart = cart;
  return next();
}
